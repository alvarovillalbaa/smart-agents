import test from 'node:test';
import assert from 'node:assert/strict';
import { createDisplay } from '../src/display.mjs';
import { watchCounts } from '../src/display/client.mjs';
import { showCounts } from '../../../apps/windows/watch.mjs';

const token = 'display-fixture-only-'.repeat(2);
const counts = { running: 1, waiting: 1, completed: 5, failed: 2, cancelled: 1 };
const origin = 'https://hub.test';

test('display defaults off, rejects reused credentials and returns only aggregate fields', async () => {
  let queries = 0;
  const pool = { query: async () => { queries++; return { rows: [{ ...counts, title: 'private' }] }; } };
  assert.equal(createDisplay(pool, undefined, []), null);
  assert.throws(() => createDisplay(pool, token, [token]));
  const display = createDisplay(pool, token, []);
  const get = async (path, secret = token, method = 'GET') => {
    let status, body;
    const res = {
      writeHead(code, headers) { status = code; assert.equal(headers['cache-control'], 'no-store'); },
      end(value) { body = value; }
    };
    const handled = await display({ method, headers: { authorization: 'Bearer ' + secret } }, res, new URL(path, origin));
    return { status, body, handled };
  };
  assert.equal((await get('/v1/display/counts', 'wrong')).status, 401);
  assert.equal((await get('/v1/display/counts', token, 'POST')).handled, false);
  assert.equal((await get('/v1/runs')).handled, false);
  assert.equal((await get('/v1/display/counts?token=wrong')).handled, false);
  for (const path of ['/display/', '/display/client.mjs', '/display/board.mjs', '/display/style.css']) {
    const asset = await get(path);
    assert.equal(asset.status, 200);
    assert.ok(!asset.body.toString().includes(token));
  }
  assert.equal(queries, 0);
  assert.deepEqual(JSON.parse((await get('/v1/display/counts')).body), counts);
  assert.equal(queries, 1);
});

test('shared reader alerts on an increase only, handles revocation, refuses unsafe origins', async () => {
  for (const url of ['http://hub.test', 'https://example.test/hub', 'https://u:pw@hub.test', 'https://hub.test/?k=x']) {
    assert.throws(() => watchCounts(url, token));
  }
  const answers = [counts, counts, { ...counts, failed: 3 }, { ...counts, failed: 3 }, { ...counts, waiting: -1 }];
  const read = watchCounts(origin, token, (url, opts) => {
    assert.equal(url, origin + '/v1/display/counts');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.headers.authorization, 'Bearer ' + token);
    return answers.length ? Response.json(answers.shift()) : new Response(null, { status: 401 });
  });
  let alerts = 0;
  for (let i = 0; i < 4; i++) await showCounts(read, () => { alerts++; }, () => {});
  assert.equal(alerts, 1);
  await assert.rejects(read(), /Invalid counts/);
  await assert.rejects(read(), { revoked: true });
});
