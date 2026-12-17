# Native acceptance: isolated V4/V5 calendar transaction boundary

Baseline 322cee3; scope docs only. Run node docs/tests/account-calendar-transaction.test.cjs and node docs/run-regression.cjs. Focused fixture uses controlled callbacks, not native storage evidence.

Extend docs/tests/manual/account-transaction-tabs.cjs with an independent V4/V5 stage without weakening prior stages. Use synthetic owner snapshots, actual Web Crypto, two independent Chrome tabs and disposable storage. Validate ordinary add/edit/remove, explicit non-rehab operational add/edit/remove, V4 refusal for war/blocking records, kind conversion, rehab exclusion, invalid/reused ID, no-op and stale reviewed before value. Verify deletion tombstone digest and immediate descendant, exact old expenses and unrelated revisions, owner isolation, active/held training and pending journal refusal, epoch loss at digest/get/put/completion, actual quota and controlled interruption rollback, concurrent competing changes with one winning generation, restart, versionchange and legacy drift. Require explicit reviewed change, never auto retry or activate protected writers. Preserve all existing tests. Do not claim this resolves old-tab migration or legacy race. Record results in native-validation-2026-11-27.md, handoff, roadmap and account-transaction-boundary-plan.md.

Separately follow log-companion-transport-plan.md for optional desktop capability probe (synthetic only); no required extension installation or live producer changes. No real account records, credentials, automatic collection, deletion, eviction or gameplay automation.

### Main-site account safety · 16 December 2026

[Writer inventory, native commands, exact commits and rollback gates](account-persistence-safety-20261216.md) on the separate `codex/account-persistence-safety-1216` branch. The V4/V5 Chrome stage and mixed two-tab stress passed at `d243e763c3bd28561fa84d7ff92574943ffb002e`. Native evidence is limited to isolated transaction entry points. Production release remains on hold.
