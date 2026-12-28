import test from 'node:test';
import assert from 'node:assert/strict';
import { createAgentConnector, reportRunStatus } from '../src/index.mjs';
import { validateEvent } from '../../../services/control-plane/src/domain.mjs';
import { trackActiveRuns } from '../../../apps/chrome/client.mjs';

test('connector emits normalized provider events', async () => {
  const calls = [];
  const connector = createAgentConnector({ hubUrl: 'https://hub.test', token: 'x', provider: 'hermes', agentId: 'planner', fetchImpl: async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return new Response(JSON.stringify({ accepted: true }), { status: 202 }); } });
  await connector.emit('run.created', 'r1', { title: 'Plan', status: 'running' });
  assert.equal(calls[0].body.provider, 'hermes');
  assert.equal(calls[0].body.sequence, 1);
});

test('host reports carry only state for Claude and Codex and pass hub validation', async () => {
  const events = [];
  const fetchImpl = async (url, options) => {
    assert.equal(url, 'https://hub.test/v1/ingest/events');
    assert.equal(options.redirect, 'error');
    events.push(JSON.parse(options.body));
    return Response.json({ accepted: true }, { status: 202 });
  };
  for (const provider of ['claude', 'codex']) {
    const args = { provider, hubUrl: 'https://hub.test', agentId: 'host-a', runId: 'test-1',
      token: 'fixture-only-'.repeat(3), fetchImpl, prompt: 'do not forward' };
    for (const status of ['running', 'completed', 'failed', 'cancelled']) {
      await reportRunStatus({ ...args, status });
      const event = events.at(-1);
      assert.equal(validateEvent(event), null);
      assert.equal(event.sequence, status === 'running' ? 1 : 2);
      assert.deepEqual(event.payload, { title: 'Agent run', status });
      assert.equal(event.provider, provider);
      assert.ok(validateEvent({ ...event, type: 'hitl.requested' }));
      assert.ok(validateEvent({ ...event, payload: { ...event.payload, summary: 'private' } }));
      assert.ok(validateEvent({ ...event, payload: null }));
      assert.ok(validateEvent({ ...event, agentId: 'ambiguous:key' }));
      assert.ok(validateEvent({ ...event, type: status === 'running' ? 'run.finished' : 'run.created' }));
    }
    for (const overrides of [{ status: 'awaiting_hitl' }, { runId: 'a:b' }, { hubUrl: 'http://hub.test' }]) {
      await assert.rejects(reportRunStatus({ ...args, status: 'completed', ...overrides }));
    }
  }
  assert.equal(events.length, 8);
});

test('a frozen group waits for every original member and alerts once per watch', () => {
  const start = [{ id: 'a', status: 'running' }, { id: 'b', status: 'awaiting_hitl' }, { id: 'old', status: 'completed' }];
  const check = trackActiveRuns(start);
  const finished = [{ id: 'a', status: 'failed' }, { id: 'b', status: 'cancelled' }, { id: 'late', status: 'running' }];
  assert.equal(check(start).alert, false);
  assert.equal(check([finished[0], start[1]]).alert, false);
  assert.equal(check([finished[0]]).missing, 1);
  assert.equal(check([...finished, finished[1]]).alert, false);
  assert.deepEqual(check(finished), { total: 2, completed: 0, failed: 1, cancelled: 1, finished: 2, missing: 0, alert: true });
  assert.equal(check(finished).alert, false);
  assert.throws(() => trackActiveRuns([start[2]]));
  assert.equal(trackActiveRuns([start[0]])([{ id: 'a', status: 'completed' }]).completed, 1);
});
