# Reviewed resource-backed training scheduler — 16 December 2026 (US Eastern)

> Current successor: [held-origin owned-resource scheduler](training-held-resource-transaction-20261217.md) and [continuation](main-site-persistence-continuation-20261217.md). Historical checkpoint below.

**HOLD. Dormant implementation candidate.** Canonical repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, scope `docs/`, parent `5d27cbb6aed6efa65b1ff186dc78986b53a02a76`. Continues [changed-state held reconciliation](training-changed-held-transaction-20261216.md), [scheduler/deadline reconciliation](training-scheduler-transaction-20261216.md) and prior lifecycle/replan/retirement boundaries. No live API request, UI writer, enrollment, migration, deployment, purchases, gameplay or account data changed.

## Implemented boundary

- Extend existing `reviewTrainingSchedule` with optional exact `resources` in its reviewed decision. No new generic write or API authority. Existing gym-only decisions are unchanged. The first remaining action may be one Xanax, Ecstasy, fixed-tier candy, DVD or Energy refill, optionally followed by projected gym-only actions. Reject multiple consumables, non-singleton quantities, ambiguous Max Candy, unsupported external happiness and midnight-refill plans. Subsequent actions (including the gym tail) still require their own fresh scheduler review. A new paid-resource review after a held-origin release is deliberately unavailable until its cooldown provenance can be safely generalized. Original prior paid scheduler history may remain in a later eligible held recovery.
- Exact typed resource envelope: `{playerId,source:"API",kind,sources,item,points,drugAllowed,reserveXanax,boosterCap,unitSeconds}`. Source keys are inventory/itemCatalog/perks for owned items, money for refills. All positive, no later than review, at most 120 seconds old; earliest resource timestamp participates in review expiry with existing account/policy channels and UTC-day boundary. Item is `{id,name,category,owned,happyGain}` with positive integer ID and owned quantity. Refill uses null item and sufficient points, irrelevant fields null. Source labels, typed IDs, quantities, effects, timestamps and policy booleans are supplied evidence, not authentication or proof of inventory. Trusted production adapter must verify real owner/epoch, exact catalog identity/category, noncached/nonerrored inventory and points, actual effects/perks, addiction/education/Focus drug restriction, war and current policy completeness, and detect changes between review and commit. No new polling, API requests, buying or actual game actions.
- Xanax and Ecstasy require explicit drugAllowed, exact Drug item name, zero freshly sampled drug cooldown and clearance of retained absolute drug bound. Xanax requires owned quantity exceeding reviewed reserve and at least four reserved if any known unended war; reject already fully stacked Energy. Ecstasy requires positive, below-cap Happiness. Model uses existing sequencer Xanax +250 E (capped 1000), +75 Happy, Ecstasy double Happy (capped 99999), and retained timing. Conservative deadline clearance uses at least eight hours Xanax or four hours Ecstasy, plus higher saved timing and known war setting where applicable; check at review and confirmation/commit. No independent guarantee of actual cooldown or drug outcome.
- Candy uses exact known base tier names from existing sequencer table and fixed positive 25/35/50/75/100/150/250 Happy tier; boosted candy effects and variable batches remain unsupported. DVD requires exact Erotic DVD identity and normalized 2500 or 5000 Happy effect. Match retained booster cap/unit timing against reviewed evidence; require full conservative unit capacity (at least 1800s candy or 21600s DVD) against max of fresh duration and retained absolute cooldown at reviewed floor. This is stricter than legacy cap-plus-one. Modeled Happiness capped at 99999, reject already at cap. Future cooldown bounds remain conservative, not inferred actual consumption.
- Energy refill requires at least 30 available points (existing sequencer model), fresh false daily refill-used, below-cap Energy, no conflicting earlier UTC refill attribution in session/history/ledger, and no known war reservation on that UTC day. Preflight at review, recheck at manual confirmation. Projection reaches current cap. No speculative future stock, regeneration, points purchase or spend inference.
- Every proposed first-state value must match the coherent observation. Exact consumable after-state checked against the modeled effect; gym tail must be funded by that projected Energy with exact Energy/stat continuity and valid gym-cost multiples. This does not authorize the tail or treat the modeled gain as an observed result. Existing earliest calendar/war/activity deadline and saved wait floor remain; no extension/removal, unsupported blocked states fail closed. Existing 12-review limit and archive size checks remain. No prior confirmation, unrelated record, ledger or lineage mutation.
- `planChanges[].scheduler` retains exact resource envelope and internally derived saved absolute drug/booster bounds. Historical reverse reconstruction validates resource plan, deadlines, one-use per-index confirmation and conservative bound floors. Existing manual confirmation is separate user attestation; paid-resource confirmation must keep estimatedCost null (actual expenditure unknown). It cannot automatically infer a purchase, refund, inventory decrease, exact game outcome or ledger entry. ConfirmedSpend stays unchanged by these owned-resource confirmations. Existing cycle reserve remains conservative and may be archived once on retirement; it is not an actual purchase. Retained cooldown floors cannot be shortened by a subsequent sample claiming zero. Exact context, journal/epoch and generation CAS semantics preserved. Controlled interruption/hold/quota/stale replay fail closed.
- Historical consumable attribution, multi-item sequences, future stock/purchases, actual cost attribution, enhanced perk effects, changed-cap/refill held review and expanded held-origin paid eligibility remain pending. Resource-backed scheduler is dormant and does not alter live planner UI or production game permissions.

## Validation

Actual direct native checkout: Node v22.16.0 available; `git ls-remote https://github.com/vagabond1215/TORN.git refs/heads/codex/account-persistence-safety-1216` failed with "Could not resolve host: github.com". Exact staged source fetched via authenticated connector. Four changed JS/CJS files compiled in V8 Function. Nine actual fixture bodies passed adapted strict assertion/fs harness with deterministic digest/random substitutes where needed. Controlled callbacks are not real browser contention.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 659 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 1124 |

163 additional assertions cover each of five owned-resource action types, exact projection and retained evidence, stock/cooldown/war-reserve/deadline/refill constraints, owner, stale source, policy and item mismatch, rejection of non-null expenditure, one-use review, fresh gym continuation, retained reserve/cooldown, retirement, malformed evidence, controlled hold/quota rollback and stale replay. No prior assertions removed. Initial expected-error patterns were adjusted to recognize the specific owned-item/booster rejection; no implementation rejection was weakened. New native `--resources` mode exercises candy resource review following a manual action, competing requests, hold/epoch/close interruption, reopen, rejection of cost inference, manual confirmation, mandatory fresh gym review and exact retirement. Not run in Chrome; other resource types currently adapted only.

## Native acceptance (not executed)

```sh
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --resources 10
node docs/tests/manual/account-training-retirement-tabs.cjs --resources 100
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

Historical consumable/ambiguous-prefix reconciliation: preserve evidence without inventing quantity, timing, cost or receipt attribution. Separate exact manual historical attestations from heuristic checkpoint matches, explicit unresolved evidence from confirmed progress, and conservative rolling/retirement reserve from actual purchases. Consider bounded trusted post-action resource observations and mixed-prefix ambiguity before expanding supported restoration; do not silently promote legacy unattributed progress. Then rehab early-return, portable lineage-aware backups, durable migration authority, older-client isolation, explicit activation/rollback. Native comprehensive acceptance, inherited faction/war failures, legacy storage fork, actual UI contention, authenticated account/inventory Restock, trusted source adapter, older/suspended clients and combined #60/#61/persistence acceptance remain HOLD. Full paid multi-action scheduling and held-origin paid reviews remain incomplete.


### Reviewed historical resource reconciliation · 17 December 2026

See [reviewed historical resource reconciliation](training-historical-resource-transaction-20261217.md) for the dormant single reviewed owned-resource action after a disconnected interval, exact before/post evidence, unknown event time/quantity/cost, retained deadline and reserve, 1,326 adapted assertions and unexecuted native historical-resources mode. Explicit unresolved evidence persistence, mixed/legacy attribution and paid held-origin reviews remain pending. All production activation and independent PR gates remain HOLD.


### Held-origin owned-resource eligibility · 17 December 2026

See [held resource scheduler contract](training-held-resource-transaction-20261217.md) and [current continuation](main-site-persistence-continuation-20261217.md). Separate resource review after compatible or gym-only changed-state release, exact original backup/review and reconstructed cooldown floors; 1,732 adapted assertions, native probe unexecuted. Next: bounded multi-consumable advisory suffix planning without authorizing the tail. All activation and independent PR gates remain HOLD.
