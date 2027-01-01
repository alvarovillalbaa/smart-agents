# Contributing to Smart Agents

Read [AGENTS.md](AGENTS.md), the [completion group contract](docs/specs/completion-groups.md) and [security guidance](docs/SECURITY.md). Keep existing signing, package and protocol identifiers across the repository rename. Use only synthetic events and opaque example IDs.

## Choose a reproducible case

- **Group behavior.** Start with one running and one awaiting-decision ID. Add a later run, then hide and restore one watched member. Verify fixed membership, no premature result and distinct failed and cancelled counts. See [five offline cases](docs/launch/use-cases.md).
- **Host adapter.** Distinguish a reporting failure from an actual task failure. Check delayed starts and repeated terminal events. Preserve the first accepted outcome and never synthesize completion from elapsed time.
- **Display.** Use redacted counts. Check that shared displays expose no private titles, prompts, pairing codes or connector secrets. A display needs no command permission.

## Review and evidence

Follow the current storage and CI rules in `AGENTS.md`. Run `git diff --check` and describe the smallest relevant tests. In a qualified isolated environment, the package suites run with `npm test`. Follow the separate migration and client checks in the contract for those changes. Leave live hubs, accounts, provider runtimes and databases untouched.

Open a focused pull request with the client version, initial state, event order, expected behavior, observed result and remaining gaps. Keep canonical evidence in `docs/results/YYYY/MM-DD/`. A source fixture cannot establish physical notification delivery. See the [MIT license](LICENSE).
