# Active next run: consolidation and native integration baseline

**Status: ACTIVE.** Scope: vagabond1215/TORN docs/, repository CI, and expressly authorized Faction Ledger integration planning; no production operations. Read root AGENTS.md, [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), [treasury-integration-contract.md](treasury-integration-contract.md) and applicable Faction Ledger/AGENTS.md before backend work.

Work from current consolidation/guide-treasury-integration (includes all four financial draft branches). Verify refs and current main; never force-push, reset other work, or assume branch features are deployed.

## Acceptance sequence
- Run `node docs/run-regression.cjs` with Node 22 on the exact integration commit. CI workflow .github/workflows/guide-regression.yml is read-only; report actual result and failing fixture names. Native Web Crypto tests are included. Do not use an assertion adapter as a substitute.
- Fix real failures on this branch; retain tests, scope guards, disabled gates and original semantics unless explicitly justified. Run full regression again.
- Perform native browser checks for account/faction switches, linked competing evidence, reports, encrypted download/restore, IndexedDB recovery, stale-tab writes, and responsive layouts. Authenticated own-account Torn acceptance is separate; no credential request through chat, no production D1 testing.
- Baseline Node run 48474121262 is green; first shared financial evidence projection is implemented on this branch. Confirm the latest native run, then verify existing saved war attribution against current retained evidence and consolidate persistence as described in the contract. Use fixtures where previously confirmed links gain competing evidence, and where independent balance adjustments remain unclassified. All consumers must agree on status and effects without erasing raw cash/member observations.
- Revisit the dependent PR strategy only after acceptance. Preserve history, merge or consolidate without duplicate commits; do not merge drafts or publish automatically just because syntax passes.
- Record results and the next exact blocker in DEVELOPMENT_STATUS.md / this file; keep historical append-only evidence.

Do not retire the standalone treasury site, old script, endpoint or data yet. User-facing retirement follows feature parity and a reversible, independently validated backend cutover. No new shared writes or durable Log activation during this run.
