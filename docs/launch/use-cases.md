# Five ways to review a group of runs

Download the [offline demonstration](index.html) and open it locally. All reports are fictional. The buttons update example state in the page. They never start, cancel or approve work on a real agent. Reset before each exercise.

The [completion group contract](../specs/completion-groups.md) describes the actual Chrome client. A group lives in one open tab. While active, the client normally checks every 30 seconds. Setup, review, writes and browser suspension can delay a check. A missing report alone cannot finish a run.

## 1. Wait for a build and a review

Select **Watch active runs**. Run A is running and B is waiting on a decision. Report A complete. One outcome remains open. Report B complete to see two completions. A waiting run belongs to the group even if its next action needs a person.

## 2. Start a follow-up without delaying an existing group

Watch the two active runs and select **Start another run**. Finish A and B. The result appears while C still runs. This is useful when a release check is underway and an unrelated documentation job starts later. Arm a new group when the later run matters.

## 3. Investigate a missing row

Start watching, complete A and hide B. No final result appears. Restore B and complete it. In the actual tab, the latest 100 runs form the sample. Missing or ambiguous rows stay unresolved. If a watched run drops out of that window, inspect the hub and stop the group manually.

## 4. Distinguish cancellation from failure

Start watching, complete A and cancel B. Observe one completion and one cancellation. Reset and repeat with **Fail run B**. Preserve the difference when planning a retry. The trusted host supplies a new run ID for a new attempt. A delivery retry of one report keeps the event ID.

## 5. Rely on the tab result when alerts are unavailable

Watch both runs and complete B first. Confirm the group waits for A, then report its outcome. Read the counts directly in the page. The real client can show its in-tab result even when desktop notification permission is denied. Arming two tabs can create two alerts. Opening another tab alone does not subscribe it.

The exercise tests none of the device, permission or delivery paths. See [installation](../INSTALL.md) and [the security model](../SECURITY.md) before connecting an actual client.
