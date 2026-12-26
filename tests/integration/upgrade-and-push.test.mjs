// The v3 rehearsal uses its own schema. Leave public empty for the fresh HTTP suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import pg from 'pg';
import { migrate, requireMigrations } from '../../services/control-plane/src/migrations.mjs';
import { createControlPlane } from '../../services/control-plane/src/server.mjs';

test('version 3 preserves existing agents and accepts new completion sources after upgrade', async () => {
  const connectionString = process.env.WATCH_AGENTS_T2_DATABASE_URL;
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  assert.equal(connectionString, 'postgres://hub_ci:disposable_ci_only@127.0.0.1:54329/watch_agents_t2');
  const prior = await import('../../prior/services/control-plane/src/migrations.mjs');
  const pool = new pg.Pool({ connectionString, options: '-c search_path=upgrade_fixture' });
  try {
    await pool.query('CREATE SCHEMA upgrade_fixture');
    await prior.migrate(pool);
    await prior.requireMigrations(pool);
    const add = provider => pool.query(`INSERT INTO agents (key,provider,external_id,display_name,follow_up_template)
      VALUES ($1,$1,'fixture','Test agent','Test template')`, [provider]);
    await add('hermes');
    await assert.rejects(add('codex'), { code: '23514' });
    await assert.rejects(requireMigrations(pool), /versions\/hashes/);
    await migrate(pool);
    await migrate(pool);
    await requireMigrations(pool);
    await add('codex');
    await add('claude');
    await assert.rejects(add('unknown'), { code: '23514' });
    const agents = await pool.query('SELECT provider FROM agents ORDER BY provider');
    assert.deepEqual(agents.rows.map(row => row.provider), ['claude', 'codex', 'hermes']);
  } finally { await pool.end(); }
});

test('one outbox item generates redacted watch requests and is not resent after acceptance', async t => {
  const connectionString = process.env.WATCH_AGENTS_T2_DATABASE_URL;
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  assert.equal(connectionString, 'postgres://hub_ci:disposable_ci_only@127.0.0.1:54329/watch_agents_t2');
  const pool = new pg.Pool({ connectionString, options: '-c search_path=push_fixture' });
  const calls = [];
  // No provider traffic. The real notifier signs using ephemeral test-only keys.
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'fixture' });
    calls.push({ url, body: JSON.parse(init.body) });
    return new Response(null, { status: 200 });
  });
  const pem = pair => pair.privateKey.export({ type: 'pkcs8', format: 'pem' });
  process.env.APNS_TEAM_ID = process.env.APNS_KEY_ID = process.env.APNS_BUNDLE_ID = 'fixture';
  process.env.APNS_PRIVATE_KEY = pem(generateKeyPairSync('ec', { namedCurve: 'prime256v1' }));
  process.env.FCM_SERVICE_ACCOUNT_JSON = JSON.stringify({ client_email: 'test@example.invalid',
    project_id: 'fixture', private_key: pem(generateKeyPairSync('rsa', { modulusLength: 2048 })) });
  try {
    await pool.query('CREATE SCHEMA push_fixture');
    await migrate(pool);
    const hub = await createControlPlane({ pool, bootstrapSecret: 'a'.repeat(40), connectorToken: 'b'.repeat(40) });
    for (const platform of ['watchos', 'wearos']) {
      await pool.query(`INSERT INTO devices (id,label,platform,public_key_pem,token,push_token)
        VALUES ($1,'Test',$1,'unused',$1,$1)`, [platform]);
    }
    await pool.query(`INSERT INTO notification_outbox (id,kind,payload) VALUES ('one','run.finished',$1)`,
      [{ title: 'Private title', body: 'Private summary', redactedBody: 'An agent run finished.',
        data: { kind: 'run.finished', runId: 'fixture' } }]);
    await hub.flushNotifications();
    await hub.flushNotifications();
    assert.equal(calls.length, 2);
    const apple = calls.find(call => call.url === 'https://api.push.apple.com/3/device/watchos');
    const google = calls.find(call => call.url === 'https://fcm.googleapis.com/v1/projects/fixture/messages:send');
    const redacted = { title: 'Agent update', body: 'An agent run finished.' };
    assert.deepEqual(apple.body.aps.alert, redacted);
    assert.deepEqual(google.body.message.notification, redacted);
    assert.doesNotMatch(JSON.stringify(calls), /Private/);
    const result = await pool.query('SELECT attempts, delivered_at IS NOT NULL AS accepted FROM notification_outbox');
    assert.deepEqual(result.rows, [{ attempts: 1, accepted: true }]);
  } finally { await pool.end(); }
});
