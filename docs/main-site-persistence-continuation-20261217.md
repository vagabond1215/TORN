# Main-site persistence continuation — 17 December 2026

**Current work order:** main-site account persistence safety, not the independent adaptive or docking PRs. **Release HOLD.** This is the current new-thread checkpoint on the persistence branch; older dated documents are historical design/evidence, not branch-selection authority.

## Resume here (verified 17 December 2026)

- Historical view-mode and timeline-component probes ran on verified branch base `2038ed2f70c15456ea8a94f433728780989ea188` using deployed source `3da23aaa01ef2ef60b7e93d3ed9aeb7971e4eaf4`; see [Native authority acceptance checkpoint](account-authority-native-acceptance-20261217.md) for deployment evidence, route inventory, assistance and limits. Resolve the current remote tip before continuing.
- Both native Chrome fixtures passed. Historical Calendar view-mode UI and an explicitly harness-mounted unmodified timeline component independently produced divergence after same-document resume; prior settings and checklist cases passed. Calendar does not expose the timeline controls, so normal app UI acceptance remains open. Focused checks passed 12/12; full regression: 114/114 syntax and 170/174 files. Four inherited failures remain separately tracked.
- Next executable work: trace and test the distinct right-rail schedule-settings writer and its storage classification; separately resolve Calendar timeline-control reachability before claiming normal UI acceptance. Continue protected writer inventory and reviewed origin-transfer design without enabling it. See [Native authority acceptance checkpoint](account-authority-native-acceptance-20261217.md) for scenarios, limitations and initial routing matrix. Do not use live Guide storage or credentials for the probe.
- New inspection facade is read-only, refuses database creation/upgrade and all write transactions, exact owner/build/origin/epoch/visibility context with permanent invalidation on detected drift; all states HOLD, no operational read/write or legacy fallback. Ordinary dormant APIs remain independent; live index and legacy writers unchanged. No production router, active phase, cutover, deletion, merge, deployment, rollback-to-legacy or new polling.
- Migration receipt device-local, reviewed-copy only. V4 idle restore requires completely empty supplied legacy storage and absent account/receipt; active/held refused. Rehab in-window idle only; pre-start/active-training, log attribution and broader deadline release deferred. 
- Separate adaptive work: the earlier live-site Max E question exposed a natural prefix followed by a full-Energy start after the drug cooldown cleared. Compare immediate/partial Energy starts and natural preparation in independent PR #61, not this persistence work order. No live-site changes made for that inspection; dashboard inputs were point-in-time, not current authority.

## Repository and exact scope

- Read root [AGENTS.md](../AGENTS.md) first. Canonical repository https://github.com/vagabond1215/TORN, mutations confined to `docs/`.
- Continue existing branch [codex/account-persistence-safety-1216](https://github.com/vagabond1215/TORN/tree/codex/account-persistence-safety-1216). Last independently verified parent `1bee2d21b382798781d570514c1c4f0bbcc9aa85`; this checkpoint adds the native browser acceptance candidate and routing inventory. Read actual remote branch tip and compare to parent before work; do not reset to the historical SHA. Verify exact changed paths and ancestry; non-force bounded commits only. No merge, deployment, cutover, account data deletion or additional API polling.
- Main last verified `3da23aaa01ef2ef60b7e93d3ed9aeb7971e4eaf4`; Pages https://vagabond1215.github.io/TORN/. Independent draft PR #60 `feature/center-selector-docking` at `638cb006ebadeac7b5e45b01cc516c52d0f9d5bb`, #61 `feature/adaptive-training-opportunities` at `7c39f80eaf9e435af614cfa9ea7d80cec9e5ff66`. Recheck remote, do not modify/merge/rebase/amend them from this work order. Travel PR #44/#46 and faction #23–27, Faction Ledger/ and RainMeter Projects/Travel Assistant/ remain separate. Read only if specifically needed. Never work in another repo.

## Current implementation state (dormant, not shipped)

| Boundary | Contract / checkpoint |
|---|---|
| Account storage safety | [audit and native gate](account-persistence-safety-20261216.md), [transaction boundary](account-transaction-boundary-plan.md) |
| Training retirement | [retirement](training-retirement-transaction-20261216.md) |
| Creation and manual progression | [lifecycle](training-lifecycle-transaction-20261216.md) |
| Observed action progression | [observed](training-observed-transaction-20261216.md) |
| Remaining suffix replacement | [replan](training-replan-transaction-20261216.md) |
| Historical gym-only prefix | [checkpoint](training-checkpoint-transaction-20261216.md) |
| Compatible held recovery | [held](training-held-recovery-transaction-20261216.md) |
| Scheduler constraints | [scheduler](training-scheduler-transaction-20261216.md) |
| Changed-state held recovery | [changed held](training-changed-held-transaction-20261216.md) |
| Single owned resource | [resources](training-resource-scheduler-transaction-20261216.md) |
| Single historical resource | [historical](training-historical-resource-transaction-20261217.md) |
| Persistent unresolved observations | [unresolved](training-unresolved-resource-transaction-20261217.md) |
| Explicit mixed/legacy uncertain retirement | [disposition](training-uncertain-retirement-transaction-20261217.md) |
| Held-origin owned-resource eligibility | [held resources](training-held-resource-transaction-20261217.md) |
| Bounded advisory intents | [advisory suffix](training-multi-consumable-advisory-20261217.md) |
| Dormant normalized training evidence | [evidence adapter](training-evidence-adapter-20261217.md) |
| Partial coordinator-owned receipts | [coordinator evidence](training-coordinator-evidence-20261217.md) |
| Policy subset and raw balances | [policy and balance](training-policy-balance-20261217.md) |
| Narrow perk and drug policy | [perk policy](training-perk-policy-20261217.md) |
| Dormant reservation producer | [reservation producer](training-reservation-producer-20261217.md) |
| Protected inventory reserve targets | [inventory reserve authority](account-inventory-reserves-20261217.md) |
| Narrow derived activity coverage | [activity coverage](training-activity-coverage-20261217.md) |
| Protected manual activity commitment authority | [activity commitment review](account-activity-commitments-20261217.md) |
| Dormant guarded scheduling composition | [guarded review](training-guarded-review-20261217.md) |
| Narrow changed-state reconciliation | [changed state](training-changed-state-20261217.md) |
| Replay-safe changed booster capacity and timing | [changed booster](training-changed-booster-20261217.md) |
| Replay-safe changed gym identity and Energy cost | [changed gym](training-changed-gym-20261217.md) |
| Explicit elapsed calendar deadline release | [deadline release](training-deadline-release-20261217.md) |
| Reviewed rehabilitation early-return transaction | [rehab early return](rehab-early-return-transaction-20261217.md) |
| Portable transactional backup V4, read-only | [transactional backup](account-transaction-backup-20261217.md) |
| Guarded idle V4 transactional restoration | [transactional restore](account-transaction-restore-20261217.md) |
| Durable reviewed-copy migration receipt | [migration receipt](account-migration-receipt-20261217.md) |
| Dormant startup authority inspection | [authority gate](account-authority-gate-20261217.md) |

Existing reviewed IDB generation/full-record CAS, exact lineage, owner/epoch, journal and completion acknowledgement are the storage foundation. Normal reads/writers refuse active/held sessions. New transaction modules are not wired into live gameplay or production storage. Keep observed/manual/projected/unknown evidence distinct. All gameplay remains manual. Training estimates are reserves, not verified purchases. No fabricated forecasts or API authority.

## Current validation and blocker

Latest validation and pending browser cases: [Native authority acceptance checkpoint](account-authority-native-acceptance-20261217.md). Historical parent checkpoint: 216 adapted assertions across authority gate and migration receipt fixtures; two changed JS/CJS files parsed. Prior 157 migration/restore/backup assertions historical; native V4 crypto fixture syntax-only, not executed. Previous 97 restore assertions historical. Previous 47 portable-record checkpoint historical. Previous 234 rehab assertions historical. Previous 7454 adapted assertions historical. Previous 6269 adapted assertions historical. Previous 5714 adapted assertions historical. Previous 3343 adapted assertions historical. Previous 2629 adapted assertions historical. Previous 145 adapted assertions historical. Previous 156 adapted assertions historical. Previous 105 adapted assertions historical. Previous 264 adapted assertions historical. Previous 308 adapted assertions historical. Previous 1,534 adapted assertions across three fixtures are historical; lifecycle not rerun. Prior checkpoint 1,732 adapted assertions across nine fixtures is historical and not a current full-suite result. Actual Node v22.16.0 git checkout failed DNS resolution for github.com. The newer browser acceptance now establishes native Chrome IndexedDB contention for its synthetic scenarios; it does not establish authenticated source acceptance. Earlier native baseline is documented in [native adaptive audit](native-adaptive-20261216.md), [native validation](native-validation-2026-11-27.md) and safety audit; inherited four faction/war regression failures and legacy localStorage sibling-revision race remain open. Do not use delays, timestamp overwrite or auto retry to conceal a fork.

Native run from authorized exact branch checkout:
```sh
node docs/tests/manual/account-authority-tabs.cjs
node docs/tests/account-authority-gate.test.cjs
node docs/tests/account-migration-receipt.test.cjs
node docs/tests/account-transaction-store.test.cjs
node docs/tests/account-transaction-restore.test.cjs
node docs/tests/account-transaction-backup.test.cjs
node docs/tests/account-transaction-backup-crypto.test.cjs
node docs/tests/account-backup.test.cjs
node docs/tests/account-backup-lineage.test.cjs
node docs/tests/account-rehab-transaction.test.cjs
node docs/tests/account-rehab-transition.test.cjs
node docs/tests/training-guarded-review.test.cjs
node docs/tests/account-activity-commitments.test.cjs
node docs/tests/training-activity-coverage.test.cjs
node docs/tests/account-inventory-reserves.test.cjs
node docs/tests/training-reservation-producer.test.cjs
node docs/tests/training-coordinator-evidence.test.cjs
node docs/tests/training-evidence-adapter.test.cjs
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --held-resources 10
node docs/tests/manual/account-training-retirement-tabs.cjs --held-resources 100
node docs/tests/manual/account-training-retirement-tabs.cjs --uncertain-retirement 10
node docs/tests/manual/account-training-retirement-tabs.cjs --uncertain-retirement 100
node docs/tests/manual/account-training-retirement-tabs.cjs --unresolved-resources 10
node docs/tests/manual/account-training-retirement-tabs.cjs --unresolved-resources 100
node docs/tests/manual/account-training-retirement-tabs.cjs --historical-resources 100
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
Record actual command, branch SHA, runtime/browser versions, pass/fail, inherited versus new failures and limitations. Periodic comprehensive native pass via authorized Codex checkout, not simulated acceptance. No production activation until all gates pass and explicit approval.

## Next work in order

1. Bounded multi-consumable advisory suffix planning: narrow review-only intent slice implemented; broader conditional simulation remains deferred. inspect training-recovery.js, account-training-lifecycle.js, account-training-retirement.js, account-transaction-store.js and tests. Separate currently reviewed resource head from hypothetical tail; enforce fresh per-index review, no assumed inventory/points, purchase or future eligibility, conservative resource/cooldown/war reservations and historical replay. Keep existing one-action boundary if broader shape cannot be validated. Held-origin single-resource eligibility is now implemented with strict original-stage/cooldown provenance; no paid action at release itself and no unscheduled post-release prefix.
2. **Next:** Trusted source adapter, coordinator receipt lease, catalog/gym/travel/race/war subset and raw balance attribution implemented. Narrow education/icon/perk mapping and retained drug policy implemented. Dormant generation-bound reservation producer first slice implemented. Protected inventory reserve authority first slice implemented; narrow derived activity coverage implemented for six domains; protected explicit expiring manual Crime/Events/General commitment review and nine-domain reservation composition implemented in synthetic fixtures. Dormant durable-only guarded scheduling composition implemented with controlled transaction tests. Narrow gym-only changed capacity/refill reconciliation and conservative deadline policy tested. Replay-safe single-booster changed capacity/unit reconciliation implemented. Replay-safe gym-only changed identity/cost reconciliation implemented. Narrow explicit elapsed calendar deadline release implemented for one uniquely scheduler-derived travel/racing/personal cutoff per session. Broader release, authenticated API/gym/faction/OC scope and actual host acceptance remain pending. Narrow lease-backed in-window rehabilitation early-return completion implemented; pre-start/active-training return and broader attribution remain pending. Read-only V4 transactional backup codec and record validation implemented. Guarded idle V4 restore into an entirely empty supplied legacy destination and absent authoritative record implemented; active/held import remains refused. Durable reviewed-copy migration receipt implemented; no activation authority. Dormant read-only authority inspection implemented; actual older-client isolation unproved. Next executable boundary: native/authenticated acceptance and concrete isolation/transfer strategy. General mixed historical inference and unresolved/legacy promotion remain unsupported. No speculative purchases or future stock; no inferred consumption.
3. Rehab early-return transactional reconciliation: narrow idle in-window explicit approval implemented; further pre-start/active-training, individual log attribution and native/authenticated acceptance pending. No automatic financial posting.
4. Portable lineage-aware transactional backups and restore; durable migration authority, owner-bound schema/build/generation/fingerprint/phase receipts and restart/divergence handling; old/suspended-client isolation and rollback. New lock/flag cannot make legacy tabs obey; evaluate separate origin and encrypted transfer if needed. No live migration without approved rehearsed plan.
5. Full native and authenticated acceptance of production adapters, #60/#61 integration and independent release review, explicit activation and rollback approval. Preserve unrelated branches. After safe persistence gating, resume adaptive activity balancing and broader site roadmap.

## New-thread execution checklist

- Re-read root instructions, remote tip/main/open PRs, this file and relevant detailed contract. Check current code/test fixtures before modifying. Treat archived notes as history.
- Continue a bounded executable segment, not a status-only plan. Validate focused actual fixture bodies, then native when available. Distinguish adapted from native results. Never invent a test, commit, deployment or external source.
- Update this continuation, front-of-file links/status in the new-thread handoff, main-site handoff, roadmap and relevant detailed plan in every substantive checkpoint. Preserve older entries as history. Include next exact task and release blockers. Verify remote commit after a non-force push.
- Keep source changes and docs scoped to this branch; no production activation, merge, deployment or unrelated repository mutation.
