import { randomUUID } from 'node:crypto';

/**
 * Call from a trusted host when it observes a real start or terminal outcome.
 * The host supplies stable opaque IDs. No prompt, output, or command polling.
 */
export async function reportRunStatus({
  hubUrl, token, provider, agentId, runId, status, eventId = randomUUID(), fetchImpl = fetch
}) {
  const origin = new URL(hubUrl);
  if ((origin.protocol !== 'https:' && !(origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname))) ||
      origin.username || origin.password || origin.search || origin.hash || origin.pathname !== '/') {
    throw Error('Use an HTTPS hub origin or a loopback development hub');
  }
  if (typeof token !== 'string' || token.length < 32) throw Error('A connector token is required');
  if (!['claude', 'codex'].includes(provider)) throw Error('Expected a claude or codex status source');
  if (![eventId, agentId, runId].every(id => typeof id === 'string' && /^[A-Za-z0-9._-]{1,128}$/.test(id))) {
    throw Error('Use opaque status identifiers');
  }
  if (!['running', 'completed', 'failed', 'cancelled'].includes(status)) throw Error('Invalid run status');
  const starting = status === 'running';
  const response = await fetchImpl(origin.origin + '/v1/ingest/events', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify({
      eventId, occurredAt: new Date().toISOString(), provider, agentId, runId,
      sequence: starting ? 1 : 2, type: starting ? 'run.created' : 'run.finished',
      payload: { title: 'Agent run', status }
    })
  });
  if (response.status !== 202) throw Error('Hub status report failed: ' + response.status);
  return response.json();
}

/**
 * Provider-neutral adapter used by Hermes and OpenClaw wrappers. The host emits
 * lifecycle events and receives only the two bound commands supported by v1.
 */
export function createAgentConnector({ hubUrl, token, provider, agentId, onApproveHitl, onDispatchFollowUp, fetchImpl = fetch }) {
  if (!['hermes', 'openclaw'].includes(provider)) throw new Error('provider must be hermes or openclaw');
  const base = hubUrl.replace(/\/$/, '');
  let sequence = 0;
  async function request(path, options = {}) {
    const response = await fetchImpl(`${base}${path}`, { ...options, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...options.headers } });
    if (!response.ok && response.status !== 204) throw new Error(`Hub request failed: ${response.status} ${await response.text()}`);
    return response.status === 204 ? null : response.json();
  }
  async function emit(type, runId, payload) {
    sequence += 1;
    return request('/v1/ingest/events', { method: 'POST', body: JSON.stringify({ eventId: randomUUID(), occurredAt: new Date().toISOString(), provider, agentId, runId, sequence, type, payload }) });
  }
  async function pollCommands() {
    const result = await request(`/v1/connectors/commands?agentKey=${encodeURIComponent(`${provider}:${agentId}`)}`);
    for (const command of result.commands) {
      try {
        if (command.type === 'approve_hitl') await onApproveHitl?.(command.body);
        if (command.type === 'dispatch_follow_up') await onDispatchFollowUp?.(command.body);
        await request(`/v1/connectors/commands/${command.id}/ack`, { method: 'POST', body: JSON.stringify({ ok: true }) });
      } catch (error) {
        await request(`/v1/connectors/commands/${command.id}/ack`, { method: 'POST', body: JSON.stringify({ ok: false, error: String(error) }) });
      }
    }
    return result.commands.length;
  }
  return { emit, pollCommands };
}
