# Reviewed held training-session recovery — 16 December 2026 (US Eastern)

**HOLD. Dormant implementation candidate.** Canonical repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, scope `docs/`, parent `7f3b21b54042761cdc4934047303b574b4375b70`. Continues [historical checkpoint reconciliation](training-checkpoint-transaction-20261216.md), [remaining-plan reconciliation](training-replan-transaction-20261216.md) and prior lifecycle/retirement boundaries. No production writer, migration, enrollment, deployment, additional API polling, gameplay or account data changed.

## Implemented boundary

- New narrow `resumeHeldTraining` operation uses existing generation/full-record CAS, verified owner/epoch guard, exact live review context, explicit approval and recovery journal hold. Decision: `{kind:"resume",started,index,at,reason,attestedNoAdditionalActions:true,sample}`. Only an existing verified held account record may be released. Stage envelope and logical section must match via existing verification. The transition sets the dormant storage discriminator to active; this is NOT activation of the live scheduler, import or production account enrollment.
- Eligible originals are typed transactional sessions with remaining actions and no unresolved observation baseline or stat checkpoint, or untouched legacy sessions with index zero, zero confirmed spend and no prior confirmation/recovery/cooldown/refill evidence. An empty legacy watch may be removed while its original value remains in the exact stage envelope. Legacy sessions with unattributed confirmed progress, unresolved baseline, completed plan or previous held release fail closed. No speculative conversion of unknown quantities/times or repeated embedding of restored copies.
- Require stage chronology: backup creation no earlier than session start/last evidence/last replan, restore at or after backup, restore not future. Fresh owner/stat-bound coherent sample must follow stage restore and be at or before explicit review time. Sample within 120 seconds of review/commit, review within five minutes, exact review time and context retained. No source-label authentication claim; production verified API adapter and actual scheduler/deadline policy remain pending.
- Intentionally narrow unchanged-state path: sample Energy capacity, current Energy, Happiness, selected stat, drug and booster cooldowns must exactly match the next planned starting state (capacity from saved maxEnergy); current UTC refill-used flag must agree with retained refill day. Sample must be at or after retained notBefore and original next-action offset. Reject known deadline expiry or rebased remaining ends conflicting with deadline. This is not independent evidence of actual actions, game eligibility, no intervening activity or scheduler safety; explicit user attestation is required. Changed state must be separately reconciled while held, not guessed or silently reset. Do not introduce requests or automatically clear holds.
- `heldRecovery` retains exact original `stageRaw` string, review reason, timestamp, attestation and fresh sample. One release per session, original envelope limited to 250,000 characters and minimum retirement archive preflight; no pruning or recursive nesting. Validator reconstructs original reviewed plan through subsequent replans, checks original immutable identity/settings, exact manual/observed/checkpoint and completion prefix, prior review history, original projections and reserve, and enforces new evidence strictly after recovery review. No prior estimated spending or confirmed action is changed. Preserve original notBefore and max of retained and observed absolute cooldown bounds. Retirement includes exact release envelope, sample and subsequent evidence; archive end cannot precede the review.
- Resume must not overlap existing retained history/receipts and must respect archive/ledger capacity and deletion-marker holds. No new ledger or receipt entries. Ordinary readers and other writers remain excluded from session-bearing records. Active record transition and session revision commit atomically; stale requests, changed hold or epoch, quota or interruption cannot create a partial release. Exact unrelated records, revision entries and calendar lineage unchanged.

## Validation

Direct native checkout attempt: Node v22.16.0 available; `git ls-remote` failed with "Could not resolve host: github.com". Exact staged source read via authenticated GitHub connector. Six changed JS/CJS files compiled with V8 Function. Nine actual fixture bodies passed in adapted strict assertions/fs harness with deterministic crypto substitutes where applicable; controlled callbacks are not actual browser contention.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 351 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 816 |

Added 65 assertions for untouched legacy and attributed typed session release, original envelope and sample retention, unchanged ledger/lineage, current-state/owner/chronology/refill mismatch, hold/epoch/approval, tamper, pre-review confirmation rejection, later replan and retirement, unattributed legacy prefix, unresolved baseline, nested recovery, overlap, controlled quota/hold rollback and stale replay. Existing assertions retained. Native held-recovery mode seeds only disposable synthetic held session, tests competing release, hold/epoch/close interruption, reopen, manual progress and exact archived envelope. Typed progressed held and legacy refusal covered by adapted fixtures; native expanded variants remain pending.

## Native acceptance (not executed)

```sh
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --held-recovery 10
node docs/tests/manual/account-training-retirement-tabs.cjs --held-recovery 100
node docs/tests/manual/account-training-retirement-tabs.cjs --checkpoint 100
node docs/tests/manual/account-training-retirement-tabs.cjs --replan 100
node docs/tests/manual/account-training-retirement-tabs.cjs --observed 100
node docs/tests/manual/account-training-retirement-tabs.cjs --lifecycle 100
node docs/tests/manual/account-training-retirement-tabs.cjs 100
node docs/tests/manual/account-training-retirement-tabs.cjs --quota
```

## Remaining work

Next bounded segment: fresh scheduler/deadline reconciliation and reviewed changed-state held handling. Do not extend existing deadline simply because prior plan is expired. Bind current activity, war, travel, racing, Energy and cooldown constraints to the reviewed transaction and preserve historical evidence and conservative expenditure. Historical paid/mixed or ambiguous prefixes, legacy unattributed confirmation and missing baseline, repeated held restoration and unknown quantities require separate reviewed evidence decisions; keep them held or use reviewed retirement rather than inventing data. Then rehabilitation early-return reconciliation, portable lineage-aware backup/recovery, durable migration authority, older-client isolation and explicit production activation/rollback. Expanded provenance schema and archive capacity remain compatibility gates. No authenticated or full native acceptance; inherited faction/war failures, legacy storage fork, actual UI contention, older/suspended tabs, account/inventory Restock and combined #60/#61/persistence acceptance remain HOLD.


### Reviewed scheduler and deadline reconciliation · 16 December 2026

See [reviewed scheduler/deadline reconciliation](training-scheduler-transaction-20261216.md) for the dormant fresh-policy gym-only suffix, authoritative calendar/war evidence, non-extending deadline, one-use per-index review, 875 adapted assertions and unexecuted native scheduler mode. Changed-state held release, paid/mixed eligibility and trusted production source adapter remain pending. All production activation and independent PR gates remain HOLD.
