# Reviewed changed-state held reconciliation — 16 December 2026 (US Eastern)

> Current successor: [held-origin owned-resource scheduler](training-held-resource-transaction-20261217.md) and [continuation](main-site-persistence-continuation-20261217.md). Historical checkpoint below.

**HOLD. Dormant implementation candidate.** Canonical repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, scope `docs/`, parent `23bf9d473e5a4d94200ec38f766d1900c91c481f`. Continues [scheduler/deadline reconciliation](training-scheduler-transaction-20261216.md), [held recovery](training-held-recovery-transaction-20261216.md) and prior lifecycle/replan/checkpoint boundaries. No live API request, UI writer, enrollment, migration, deployment, gameplay or account data changed.

## Implemented boundary

- New narrow `resumeHeldTrainingSchedule` operation combines explicit held-session release and scheduler-bound remaining-plan replacement into one generation/full-record CAS. Decision: `{kind:"resumeSchedule",started,index,at,reason,attestedNoAdditionalActions:true,remaining,cycleSpend,sample,policy}`. The reviewed record must already be held, owner/epoch-bound and exactly match its original stage envelope. Require explicit approval, exact reviewed context, recovery journal clear and no overlapping retained training history or estimate receipt. No intermediate active record, automatic recovery, production scheduler activation or generic write.
- Eligible originals remain untouched legacy sessions and attributed transactional sessions with remaining actions, including an original previously scheduler-reviewed session without a prior held release. Existing unresolved observation baseline, stat checkpoint, non-empty legacy watch, unattributed legacy progress, completed cycle, prior held release/nested envelope or incompatible chronology fails closed. Original watch without evidence may be removed only with its exact original content retained in the envelope. No inferred completion or new spending; review attests no additional unrecorded session actions, not that the account state has never changed.
- Fresh sample must follow restore, match owner/stat, precede or equal explicit review time and satisfy coherent observation and 120-second freshness contract. The old remaining plan's first-state values need not match the sample; the replacement gym-only suffix must match its Energy, Happiness, selected stat and cooldown values exactly. This permits reviewed state drift, not attribution of unexplained gains or consumable use. Same maxEnergy capacity, gym/timing/stat/settings and compatible retained refill-used day are required. Insufficient current Energy, changed capacity, uncertain refill or other incompatible evidence remains held. No credit for future regeneration; no paid/mixed suffix, inventory/points claims or permission to use drugs. Preserve the maximum of saved and freshly observed absolute cooldown bounds.
- Use the same reviewed scheduler policy, retained authoritative calendar/war raw sections, calculated war cutoff and earliest blocking reservation rules as the active scheduler boundary. No weaker freshness or context contract. No existing deadline extension or expiry revival; no removal of a known deadline. Rebase no earlier than retained notBefore, review+1 ms and replacement first offset. Future action ends must fit before deadline; first review must fit its evidence validity window. Reuse existing 12-review cap and exact section/manifest validation plus minimum archive byte preflight. Full retirement size not guaranteed.
- Preserve exact original `stageRaw`, owner, review reason/time, sample and attestation in `heldRecovery`, with optional `mode:"scheduler"`. The first new `planChanges` entry must agree exactly with that release's index/time/reason/attestation/sample and original notBefore. Same timestamp is intentional because it is one atomic review, not two authorizations. Historical plan reconstruction verifies original identity, exact prior confirmed prefix, all earlier confirmation classes, prior scheduler/replan entries, original projections/sequence/reserve and original action list. Later reviews must follow the release strictly. Preserve cooldown bounds throughout the resulting gym-only session. All new confirmations must follow the original release. Known cycle reserve never decreases, even if an old paid plan is replaced by free gym actions; it is an estimate, not an actual purchase or refund.
- Once released the record is scheduler-bound: fresh per-index review, one exact manual confirmation or reviewed retirement only. A consumed review cannot authorize a later action. No ordinary replan/baseline/observe/recover bypass. Preserve exact related evidence through subsequent review and retirement, unchanged ledger values and calendar lineage. Hold/epoch/quota/stale competing request cannot partially release. The dormant active storage discriminator is not a runnable UI or gameplay permission.
- Production trusted adapter still required to verify real owner/lease, source authenticity, noncached/nonerrored sources and complete current activity restrictions and detect policy changes at commit. Typed labels alone do not prove API origin or actions. Uncertain legacy/mixed/paid history, changed capacity or refill state, moved/expired deadlines and repeated held restoration remain separate reviewed policy/evidence work. No production enablement.

## Validation

Direct native checkout reattempt in this turn: Node v22.16.0; `git ls-remote` failed with "Could not resolve host: github.com". Exact staged source fetched via authenticated connector. Five changed JS/CJS files compiled using V8 Function. Nine actual fixture bodies passed in adapted strict assertion/fs harness with deterministic digest/random substitutes where needed. Simulated callbacks do not establish native IDB behavior.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 496 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 961 |

86 additional assertions cover typed and untouched legacy changed-state release, exact original envelope, original prefix/plan/reserve, linked review integrity, bounds, stale/blocked/mismatched owner and state, cap/refill/energy/deadline constraints, explicit approval/hold/epoch, original scheduler-reviewed stage, no baseline/legacy/nesting bypass, new review per action, retirement, controlled hold/quota failure and stale replay. No prior assertions removed. A synthetic fixture construction failure was corrected by building an independent scheduler-reviewed original, not stripping an existing release's evidence. Native held-recovery probe's previous fixed 900 estimate expectation was corrected to derive the expected reserve and manifest revision from actual session index/estimates; a null original cycle estimate plus confirmed 100 is not 900. New native mode covers incompatible untouched legacy release, exact original envelope, competing requests, hold/epoch/close interruption, reopen, manual gym confirmation and exact retirement, including no inferred receipt when all costs are unknown/zero. Not run in Chrome. Typed progressed/prior scheduler-reviewed variants tested in adapted fixtures, not native.

## Native acceptance (not executed)

```sh
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --changed-held 10
node docs/tests/manual/account-training-retirement-tabs.cjs --changed-held 100
node docs/tests/manual/account-training-retirement-tabs.cjs --held-recovery 100
node docs/tests/manual/account-training-retirement-tabs.cjs --scheduler 100
node docs/tests/manual/account-training-retirement-tabs.cjs --checkpoint 100
node docs/tests/manual/account-training-retirement-tabs.cjs --replan 100
node docs/tests/manual/account-training-retirement-tabs.cjs --observed 100
node docs/tests/manual/account-training-retirement-tabs.cjs --lifecycle 100
node docs/tests/manual/account-training-retirement-tabs.cjs 100
node docs/tests/manual/account-training-retirement-tabs.cjs --quota
```

## Next bounded work

Extend reviewed scheduler eligibility for mixed training plans, first designing conservative single-action consumable resource gates with verified-source adapter contracts, actual inventory and points evidence, cooldown clearance, same-day refill protection, addiction/education restrictions and no speculative future stock, spending or refunds. Distinguish an intended paid action from actual execution evidence. Do not weaken existing gym-only path. Historical consumable/ambiguous prefixes, legacy unattributed evidence, missing baselines, repeated held recovery, changed capacity/refill and deadline policy still need separate bounded review. Then rehab early-return, portable lineage-aware backups, durable migration authority, old-client isolation, explicit activation/rollback. Full native acceptance, inherited faction/war failures, legacy storage fork, real UI contention, authenticated account/inventory Restock, trusted source adapter, older/suspended clients and combined #60/#61/persistence acceptance remain HOLD gates.


### Reviewed resource-backed scheduler · 16 December 2026

See [reviewed resource-backed scheduler](training-resource-scheduler-transaction-20261216.md) for the dormant owned-resource single-action head plus projected gym tail, exact source and cooldown evidence, conservative war/refill restrictions, one-use review, unknown expenditure, 1,124 adapted assertions and unexecuted native resources mode. Historical consumable/ambiguous attribution, paid held-origin reviews, future purchases and full mixed scheduling remain pending. All production activation and independent PR gates remain HOLD.


### Held-origin owned-resource eligibility · 17 December 2026

See [held resource scheduler contract](training-held-resource-transaction-20261217.md) and [current continuation](main-site-persistence-continuation-20261217.md). Separate resource review after compatible or gym-only changed-state release, exact original backup/review and reconstructed cooldown floors; 1,732 adapted assertions, native probe unexecuted. Next: bounded multi-consumable advisory suffix planning without authorizing the tail. All activation and independent PR gates remain HOLD.
