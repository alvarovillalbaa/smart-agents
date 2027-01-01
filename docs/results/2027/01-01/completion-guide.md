# Completion guide checks

The [offline exercise](../../../launch/index.html) ran with a minimal in-memory DOM under Node 24.24.0. All three scenarios froze the active pair, added a third run, completed A and hid B. Attempting to report B while hidden left the group unresolved. Restoring B and supplying a final outcome produced the expected aggregate.

| Last report | Completed | Failed | Cancelled |
| --- | ---: | ---: | ---: |
| Completed | 2 | 0 | 0 |
| Failed | 1 | 1 | 0 |
| Cancelled | 1 | 0 | 1 |

These are documentation controls. No hub, client package, device, notification permission or runtime integration was exercised.
