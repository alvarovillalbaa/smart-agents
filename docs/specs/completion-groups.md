# Smart Agents completion groups

Decision of 21 December 2026. Smart Agents owns the agent workflow inspired
by [Conductor](https://github.com/alvarovillalbaa/conductor/tree/f4ba56f1840324f7182263d8d340cc31916ae570).
Take a fixed group and wait for every actual outcome. Do not copy iOS plans,
user backups or estimates into the hub. A timer or a silent agent cannot
confirm completion.

## Status adapter

After [installation](../INSTALL.md), call the adapter from an operator-owned
host that already observes a real runtime lifecycle. Here is a host example
for one attempt. Supply a different run ID for a retry of the actual work.

```js
import { reportRunStatus } from './packages/agent-connector/src/index.mjs';
import { randomUUID } from 'node:crypto';

const run = {
  provider: 'codex', // or 'claude'
  agentId: 'host-1', runId: randomUUID(),
  hubUrl: process.env.HUB_URL, token: process.env.HUB_CONNECTOR_TOKEN
};
// When the host confirms start:
await reportRunStatus({ ...run, status: 'running' });
// Only when the host confirms the outcome:
await reportRunStatus({ ...run, status: 'completed' }); // or 'failed', 'cancelled'
```

Use opaque identifiers. Retain the same unique eventId for a transport retry
of a single report. The host must distinguish a reporting failure from a failed
task. A hub receipt confirms ingestion only. No CLI hook auto-installation,
runtime polling or vendor account access is included.

The [status schema](../../contracts/status-events-v1.schema.json) carries no
prompt, output, artifact or review payload. Each source run closes on its first
accepted terminal report. A delayed start or another terminal event cannot
reopen it or enqueue a second push. The existing per-run outbox still provides
best-effort delivery and can retry. These sources create no follow-up drafts.
Keep the shared connector token on a trusted host because it retains its
existing hub-wide authority. Never install it on a display.

## Platforms

| Surface | Available source | Remaining acceptance or implementation |
| --- | --- | --- |
| Chrome new tab | In-tab completion group and optional desktop alert in 0.3.0. | Test permissions, re-pairing, suspended tabs and desktop delivery on macOS and Windows. |
| watchOS and Wear OS | Existing per-run APNs and FCM outbox. Apple decoding supports the added labels. | Verify actual device delivery. Add durable group subscriptions before promising group alerts outside a tab. |
| macOS | [Local group](../references/macos-setup.md#watch-a-group) with menu progress and an optional redacted alert while the companion runs. | Verify desktop delivery, suppression and re-pairing. Durable subscriptions across devices remain out of scope. |
| Windows | [Node watcher](../references/displays.md) with a redacted notification-area alert for aggregate increases. Chrome also supports frozen groups. | Validate Windows desktop delivery, suppression and revocation. |
| LG webOS | [Hosted launcher and TV board](../references/displays.md) with count-only updates and remote navigation. | Test packaging, focus, stale state, disconnect and revocation on a TV. No action token, private title or prompt belongs on a shared screen. |

The installed tab samples the latest 100 runs, independent of filters. It
captures all running and awaiting-decision IDs when armed. It checks every
30 seconds while open, pausing during review, setup or writes. The tab refuses
to start a group with missing or ambiguous active IDs. Unavailable weekly
metrics leave a visible gap in the chart and do not suppress run outcomes.
Denied access or a failed run read supplies no new completion evidence. Browser
suspension may delay checks. Missing or ambiguous rows stay unresolved.
If a run leaves the latest 100, inspect the hub and stop the group manually.
Opening another tab creates no subscription. Arming two tabs can produce two
alerts. Only the local tab changes, with no background worker or automatic
command. Permission refusal leaves the in-tab result available.

## Rollout and checks

1. Keep this repository and its history through the rename from
   `smart-watch-agents` to `smart-agents`. Update remotes, release URLs,
   deployment links and external catalogs. Preserve package scopes, bundle
   IDs, IndexedDB, signing identifiers and protocol strings.
2. Run `npm test`. In an isolated qualification environment, run the existing
   HTTP suite in `tests/integration/action-http.test.mjs`, including concurrent
   duplicate finishes, and check migration 4 on a fresh and a version 3 hub.
   The older Apple enum cannot read the added labels. Upgrade consumers before
   emitting new sources. Back up the database before any live migration.
3. Package with `npm run package:chrome`. With synthetic data only, arm a group
   containing a running and a waiting agent. Add a third after arming. Finish
   one, hide the other and verify no alert. Restore and cancel it, check one
   redacted alert, refresh twice and confirm there is no repeat. Deny permission
   and confirm the in-tab result. Change hubs while reading and check that
   nothing from the earlier group appears. Verify the public preview remains
   inert. November receipts cover previous revisions only.
4. Before cross-device grouping, persist frozen membership and one completion
   receipt per group and device in the hub. Test interrupted delivery, duplicate
   events, offline clients and permission revocation. Keep group alerts distinct
   from per-run pushes and explicit action approvals.
