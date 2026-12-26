import assert from 'node:assert/strict';
import test from 'node:test';
import { readDashboard, trackActiveRuns } from '../../../apps/chrome/client.mjs';

const active = { id: 'a', title: 'Fixture', status: 'running' };
const done = { ...active, status: 'completed' };

test('a watch cannot start on duplicate, conflicting or missing active IDs', () => {
  for (const other of [active, done, { ...active, id: '' }, { ...active, id: ' ' }, { status: 'running' }]) {
    assert.throws(() => trackActiveRuns([active, other]), /duplicate IDs/);
  }
});

test('a weekly count outage cannot hide or repeat a confirmed group finish', async () => {
  for (const failure of [new Error('offline'), new DOMException('timeout', 'AbortError')]) {
    const check = trackActiveRuns([active]);
    const snapshot = await readDashboard(async path => {
      if (path === '/v1/runs?limit=100') return { runs: [done] };
      throw failure;
    });
    assert.equal(snapshot.metrics, null);
    assert.equal(check(snapshot.runs).alert, true);
    assert.equal(check(snapshot.runs).alert, false);
  }
});

test('invalid weekly data stays unavailable until a valid reading arrives', async () => {
  const counts = { timezone: 'UTC', series: [{ day: '2026-12-26', count: 0 }] };
  for (const metrics of [null, { series: [null] }, { series: [{ day: '2026-12-26', count: -1 }] }, counts]) {
    const data = await readDashboard(async path => path.startsWith('/v1/runs?') ? { runs: [active] } : metrics);
    assert.equal(data.metrics, metrics === counts ? counts : null);
    assert.deepEqual(data.runs, [active]);
  }
});

test('denied access, a failed run read or invalid outcomes cannot supply a completion', async () => {
  for (const status of [401, 403]) {
    await assert.rejects(readDashboard(async path => {
      if (path.startsWith('/v1/runs?')) return { runs: [done] };
      throw Object.assign(new Error('denied'), { status });
    }), { status });
  }
  await assert.rejects(readDashboard(async path => {
    if (path.startsWith('/v1/runs?')) throw new Error('runs unavailable');
    return { series: [] };
  }), /runs unavailable/);
  await assert.rejects(readDashboard(async () => ({ runs: [{ ...done, status: 'unknown' }] })), /incompatible/);
});
