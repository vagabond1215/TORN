# Main-site account persistence safety audit · 16 December 2026 (US Eastern)

> **Current checkpoint (17 December 2026):** [Main-site persistence continuation](main-site-persistence-continuation-20261217.md) is authoritative for the active persistence work order. Continue `codex/account-persistence-safety-1216` from its verified remote tip, not main or PR #61. Dormant held-origin resource eligibility implemented; 1,732 adapted assertions, native acceptance pending, release **HOLD**. Historical branch names, instructions and counts below apply only to their dated checkpoints. Do not merge, deploy or activate from this work order.

**Release decision — HOLD.** Two transactions reviewing the same generation had one winner in every tested IndexedDB race. The legacy writer still allowed two successful captures of the same edit. Production still uses Web Storage. No migration, protected writer, deployment, PR update or automatic gameplay was enabled by this work.

## Scope and revisions

Isolated branch `codex/account-persistence-safety-1216` in `vagabond1215/TORN`, based on [#61](https://github.com/vagabond1215/TORN/pull/61) at `7c39f80eaf9e435af614cfa9ea7d80cec9e5ff66`. [#60](https://github.com/vagabond1215/TORN/pull/60) remains separate at `638cb006ebadeac7b5e45b01cc516c52d0f9d5bb`. Both open drafts targeted main `3da23aaa01ef2ef60b7e93d3ed9aeb7971e4eaf4` at verification. Prior [adaptive audit](native-adaptive-20261216.md) and [docking audit on #60](https://github.com/vagabond1215/TORN/blob/638cb006ebadeac7b5e45b01cc516c52d0f9d5bb/docs/native-docking-20261216.md) remain separate evidence. No new combined build in this persistence pass.

| Reference | Tested commit | Scope |
|---|---|---|
| Baseline | `7c39f80eaf9e435af614cfa9ea7d80cec9e5ff66` | Original cross-tab controls |
| Implementation | `d243e763c3bd28561fa84d7ff92574943ffb002e` | Legacy preservation, isolated transaction extensions and native matrix |
| Trace | `fe45fb24bc456c4c93fd7cfe6ca9a510a5b339c6` | Optional legacy lock trace only |
| UI | `cba4f5b6219e55fbcc3c0e0e4803539530ef848c` | Additional backup browser fixture only |

## Why the legacy check fails

The unmodified [legacy probe](tests/manual/account-cross-tab.cjs) uses two pages, the same synthetic owner, namespace and exclusive Web Lock, real localStorage and Web Crypto. It exercises the isolated, guarded capture code. It reproduces a revision fork even with more checks than the live revision queue. It does not measure how often real players lose data.

1. After initialization, page B edits the gym note. Both pages request capture. Each observes the prior manifest, digests the same new value and generates a random child token in `account-revisions.js::observe`.
2. A successful local readback verifies the writing page's view. In all 13 traced failures, both callbacks held exclusive locks and their measured intervals were disjoint. The second callback still began with the first callback's **parent** revision. Both returned changed with the same digest and ancestry but different child tokens.
3. At the sample 100 ms after both calls, both pages saw the second token in all 13 cases. For example, in traced trial 1 the first callback ran from 0 to 1.6 ms and the second from 2.1 to 16.8 ms relative to the first entry. Both started at `197be16f…`, returned `947a4fd9…` and `383c39c0…` respectively, and converged to `383c39c0…`. An export between acknowledgements could therefore meet a sibling revision on import. The comparator correctly treats siblings as a conflict.
4. This demonstrates a visibility gap across callbacks in this browser. No assumption about Chromium internals is needed. The lock coordinates participating callbacks. It cannot make separate localStorage reads, writes and cross-page propagation one compare-and-swap. Most live domain writes also occur outside that lock. A delay, retry, timestamp tie-break or deterministic token cannot safely reconcile different concurrent edits.

The [existing transaction store](account-transaction-store.js) prepares verified changes before opening a readwrite transaction. It reads the owner record, compares the full reviewed state including generation, and writes the next generation in that transaction. The second stale writer must request a new review. Success is acknowledged on transaction completion. A committed result with `current:false` means the epoch changed after commitment. Invalidate the view, verify identity and re-read before deciding what remains. Never blindly replay it.

## Writer inventory

Paths below are under `docs/`. Physical keys use `torn-city-guide:` and an owner suffix unless specified. The source of truth for backup inclusion is [account-storage.js](account-storage.js), especially `definitions`, `descriptor`, `sectionForKey`, `snapshot` and `mergePreference`. This inventory covers the main-site training, expense, scheduling, recovery and portable backup paths, including indirect writers and dormant alternatives. API caches and independent projects have separate ownership.

| State | Live writer and entry points | Persistence boundary |
|---|---|---|
| Active plan, prefix, timing and watch evidence | `crime-guide.js` → `wireRecommendations` start, done, stop and watch settings, `observeTrainingStep`, `reconcileTrainingProgress`, `reviewNextCycle`, `replanActivityConflict` → `saveTrainingSession`. Review and replan calls `retireReviewedTraining` directly. | `training-session`. The legacy cache can outlive another tab's edit. Visible byte drift or a failed write now blocks a save. Concurrent changes are still possible. |
| Estimated training spend | `accountForCycle` and `retireReviewedTraining` → `reserveCycleSpend`. Manual and observed rolling actions → `settleRollingAction`, `rollingReceipt`, `saveTrainingLedger`. | `training-spend` → `training-spend-estimates`. Cycle start is the identity. Rolling receipts also check action interval and UTC refill day. These are estimates, separate from actual outlay. |
| Confirmed actions and retired cycles | `retireReviewedTraining` for Energy review and `replanActivityConflict` for activity deadlines. | `activity-training-history` → `training-cycle-history`. Archive, reserve and active removal remain separate writes. A retry must agree with the existing prefix, completion evidence and amounts. |
| Calendar, reservations, controls | `activity-scheduler.js` → `wire`, `settingsDialog`, `saveTimelineControls`, `saveEvent`, `removeEvent`, `reconcileRehab`. `crime-guide.js::wireActivity` also reserves rehab through `saveEvent`. | Scheduler `write` owns `activity-events`, `activity-settings`, `activity-timeline-controls`. Generated rail/Calendar projections are views. Legacy event updates still replace a list. |
| Actual expenditure and rehabilitation | Manual form → `recordSpend` with `manual-` IDs. `crime-guide.js::liveOptimizationContext` invokes `reconcileRehab` outside review mode. Eligible evidence can post `rehab-<event ID>` and then change the event. | `activity-spend-ledger` → `activity-spend`. A known counter delta is an inference. It is written before the calendar update. Unknown cost must never create a monetary row. A partial write can need review if evidence subsequently changes. |
| Planning inputs and account preferences | `stats-sequencer.js::savePlanPreferences`, `stats-calculator.js::saveBuild`, `tct-timers.js::saveManual`, `crime-guide.js` recommendation, restock, growth, war and crime controls, `crime-states.js::save`. `roadmap.js`, `guide.js` and `guide-features.js` write profile preferences, activities, tasks and quickstart through `guide.js::write`. | Includes `plan-view`, `build`, `tct:manual-rw`, `energy-war`, `growth-watch`, `growth-exclude-owned`, `growth-tab`, `rec-types`, `rec-expanded`, `restock-settings`, crime flags and observations, `v1:profile:<owner>:…`. Registered compatibility keys such as `oc-bands`, `comparison-mode`, introduction flags and notes may also return via restore. |
| Local view state outside the portable registry | `right-rail.js` writes `rail-schedule-view`, section and tab preferences. `activity-workspace.js` writes `torn-guide:workspace:v1:<route>:<owner>`. `roadmap.js` also writes panel and draft state. | These are separate from the account schedule and transaction bundle. Never infer ledger or session state from them. |
| Revision capture and deletion history | `crime-guide.js::writeAccountValue`, scheduler `write` and other registered writers call `trackedWrite` with direct storage fallbacks. `guide.js::revisionQueue` reacts to local account writes, sync, peer storage and foregrounding. `account-backup-ui.js` also captures on export, comparison and merge. | `trackedWrite` can write `revision-observed-delete:v1:<owner>:<section>` before deletion. `account-revisions.js::capture` writes `account-revisions:v1` under a cooperative recovery lock when available. Queue checks connection and ID. Backup verification also captures the connection epoch. |
| Restore, merge, rollback, session hold | `account-backup-ui.js` verifies the owner, invokes `account-revisions.js::restore/applyMerge` and `account-storage.js::restoreJournaled/mergeJournaled`, `finishJournal/rollbackJournal`. `training-recovery.js::discardStage` explicitly removes an exact staged record. `restoreEmpty` is also a legacy library writer outside the normal dialog path. | Journal key `restore-journal:v1` holds V1 empty restore or V2 selected preference merge. Rows can write registered keys and manifest. Restored sessions use `training-session-review:v1`, never direct activation. Pending rehab is review-only. Active and held records share logical section `training-session-review`. Dual records require inspection. |
| Portable file | `account-backup-ui.js` Settings export calls `account-backup.js::encrypt` and a user download. Import uses `decrypt`, empty restore or explicit comparison. | Live reader V1/V2, export V2 with manifest. Calendar preview has no apply authority. Credentials, API caches, bulk archives and device state are outside this format. |

### Dormant writers and missing routes

* `account-guarded-capture.js` can advance the legacy manifest. `account-calendar-journal.js` supports V3 imported calendar, V4 ordinary, V5 operational and V7 rehab planning, including recovery. `account-rehab-journal.js` handles V6 completion and ledger. `account-persistence-bootstrap.js` handles reviewed V8 bootstrap and recovery, including missing protected records, manifest and `calendar-lineage:v1`. `account-recovery-dispatch.js` selects exactly one handler including the V1/V2 legacy handlers. Journal versions and portable file versions are independent.
* The isolated IDB store now supports `appendManualSpend` and `appendTrainingEstimate` via [account-expense-transaction.js](account-expense-transaction.js), alongside preference, V4/V5, V6 and V7 decisions. Only reviewed manual inputs are accepted. The existing authority verifies revisions and lineage, rejects held/active or journal contexts and checks current evidence before and after put. There is no general write API. A repeated manual ID or overlapping rolling estimate cannot advance twice. A new manual ID for the same real expense remains ambiguous.
* `reviewLegacy`, `initialize` and `inspectCopy` operate on a fully tracked source with no omissions, pending recovery or training. Initialization rechecks it inside the transaction including after add success. Exact generation-one replay is idempotent. The inspection distinguishes missing, matched, changed legacy, different copy and advanced state, or rejects invalid evidence. This is a point-in-time diagnostic requiring the original review. No durable cutover record exists.
* `index.html` loads none of those prototype writers. No transactional session lifecycle, automatic observed receipt, compound retirement, full backup import, V3 calendar apply, owner migration or durable downgrade route is connected. The V3 lineage codec is isolated. No extra API polling was introduced.

## Corrections and limits

An old manual expense disappeared in a reproduction when a new expense was appended from the 90-day display list. The seven-day training view was also used as the next stored value. A deadline archive could silently drop its oldest row or replace unreadable history. Writes now read complete lists, validate existing records against the registry and preserve previous rows. Display windows stay unchanged. The limits of 500 activity receipts, 2,000 training receipts and 30 cycles require explicit resolution at capacity. Plan a reviewed archival policy before a user hits those limits. Existing missing records cannot be reconstructed by this fix.

The legacy session cache now retains the read bytes, distinguishes absence from unreadable data, refuses visible drift and reloads from storage after a failed save. Review and replan verifies history on replay. An overlapping rolling receipt cannot silently count as a new success. This still leaves gaps between any read and write, and between writing history, reserving spend and removing a plan. Rehab reconciliation now respects a training recovery hold. Retrying an interrupted known-cost update with identical evidence completed the event and retained one charge. Differing evidence requires review. These fixes preserve data in the tested cases and do not provide cross-tab atomicity.

## Native evidence and reproducible commands

Windows, Node 24.14.1, Playwright Core 1.65.1 supplied outside the checkout, installed Chrome 159.0.8154.107. Run from the repository root with `playwright-core` available to Node. Disposable isolated browser contexts, loopback assets and synthetic account data only. Intercepted API responses in the full Guide. Two-page probes used one same-origin storage partition per scenario. The original transaction probe seeds per-page synthetic legacy maps and real IDB. New migration, calendar and mixed stages use real localStorage and IDB. Native quota tests use a Chrome DevTools override. Controlled callback failures are distinct from a process crash.

| Command | Revision | Observed outcome |
|---|---|---|
| `node docs/run-regression.cjs` | Implementation and UI | 108/108 syntax checks, 156/160 test files, all 20 account files passed. Zero skipped. Exit 1 on both runs. |
| `node docs/run-regression.cjs` with temporary strict counter preload | Trace | Same four failures. 8,354 strict method calls in passing files and 6 in failed files. Forwarded original methods and counted by child exit. Direct callable assertions and custom checks excluded. |
| `node docs/tests/account-calendar-transaction.test.cjs` | UI | Passed controlled V4/V5 contracts including stale review, post-put abort and protected revision checks. |
| `node docs/tests/manual/account-cross-tab.cjs 100` | Baseline, Implementation | **Failed** with 21/100 and 24/100 clean respectively. All 79 and 76 violations had two distinct children of the same parent with identical content. Both exits 1. |
| `node docs/tests/manual/account-cross-tab.cjs 100 --trace` | Trace | **Failed** with 87/100 clean, 13 forks, exit 1. Tracing changes scheduling. Never substitute this for the standard probe. No retry or skipped contention. |
| `node docs/tests/manual/account-transaction-tabs.cjs 100` | Baseline, Implementation | 100/100 on each. Concurrent identical initialization, competing preferences, stale bytes, other owner, rotation and reopen. |
| `node docs/tests/manual/account-transaction-tabs.cjs --stress` | Implementation | 100/100 paired races using two pages and 100 synthetic owners. 20 each of ordinary vs ordinary, operational vs manual expense, same expense, same rolling action and same known-cost rehab completion. Exactly one committed and one stale, matching generation 2 on both pages, expected changed sections and unaffected history. Replays rejected or held for review. |
| `node docs/tests/manual/account-transaction-tabs.cjs --calendar` | Implementation | Passed V4/V5 add, edit, delete, tombstones, no reuse, prohibited kinds, stale before, holds, owner, digest/get/put/complete epoch changes, quota abort, legacy drift, restart and version change. |
| `node docs/tests/manual/account-transaction-tabs.cjs --migration` | Implementation | Passed V8 interruption and journal hold through reload, refused premature finish and stale rollback, exact approved rollback, re-bootstrap, drift abort after add, competing initialization, different copy refusal, advanced copy, reload, refill collision, two populated accounts, Web Crypto V1/V2/V3 exact round trips and foreign-owner rejection. |
| `node docs/tests/manual/account-transaction-tabs.cjs --rehab` | Implementation | Passed V7 reservation contention, unchanged ledger, policy and permission aborts, quota, lineage, cancellation and ID reuse refusal. |
| `node docs/tests/manual/account-transaction-tabs.cjs --rehab-completion` | Implementation | Passed V6 known-cost single charge, interrupted transaction and quota rollback, epoch effects, restart and unknown-cost unchanged ledger. |
| `node docs/tests/manual/account-transaction-tabs.cjs --lifecycle` | Implementation | Passed pre-commit epoch abort, post-commit stale view, version change, invalidated read and downgrade refusal. |
| `node docs/tests/manual/account-transaction-tabs.cjs --quota` and `node docs/tests/manual/account-transaction-tabs.cjs --restart` | Implementation | Both passed. Prior record survived a refused write. An acknowledged record survived closing and reopening Chrome with the same disposable profile. |
| `node docs/tests/manual/retained-training-browser.cjs` | Implementation and UI | 37/37 on both. December 16 Maximum Energy 1/7 at 80, 150 and 400 E, no unfunded suffix or double dose, peer edit, restored hold, interrupted removal, retry, one recoverable prefix, expense preservation, reload and account isolation. |
| `node docs/tests/manual/retained-training-browser.cjs --backup` | UI | Passed Settings V2 download and second-context import. Interrupted spend write left stage and journal. Reload blocked finalization and further imports. UI rollback restored empty destinations. Retry restored exact spend, 100-day-old manual expense, held 1/7 prefix and review-only rehab, with no runnable plan. Six outer checks plus direct helper assertions. |
| Open `tests/account-guarded-capture.browser.html`, `tests/account-rehab-journal.browser.html` and `tests/disclosure-state.browser.html` on disposable loopback origins serving `docs/` | Implementation | All three reported `data-result="pass"` with no page errors. Used a temporary Playwright asset route. Its initial URL accessor error was corrected before rerun. |

The regression runner also passed adaptive opportunities, retained drug waits, retained Energy, rolling accounting, training recovery, legacy early rehab, scheduler policy, registry, journal dispatch and codec fixtures. The rolling test initially injected the old filtered reader after the writer changed. Its setup now exercises the full ledger save helper with the existing assertions. Initial native stage development also corrected the expected absent-record shape to include `record:null` and `current:true`.

The four inherited failures match [the prior native audit](native-adaptive-20261216.md). `faction-withdrawal-visibility.test.cjs` displayed a deposit. `player-transaction-history.test.cjs` and `war-payout-render.test.cjs` lacked `require` in their date-rendering contexts. `war-draft-ui.test.cjs` read `warGive` on an undefined value. No change or exception was applied to those projects or assertions.

## Release gates and rollback protocol

These are proposed controls. Production activation requires a separate explicit decision after the gates pass.

1. **Finish the writer boundary.** Route all registered reads, edits, revision capture, Settings, imports, deletes and recovery through one verified owner session and generation. Bind every action to an account connection epoch including logout and same-ID reconnect. Abort pending writes on switch, page freeze and version change. Discard view caches on resume. A read-only mode must suppress writes from rendering, watches, startup defaults and reconciliation as well as buttons.
2. **Close the domain gaps.** Implement exact active and held session transitions, atomic prefix/archive/expense/retirement, evidence-bound observed receipts, stable manual intent IDs and a conflict UI. Exercise paid, free, unknown and partial cycles, different IDs representing the same expense and quota at capacity. V6 correctly held all 20 pre-start observations in stress. Legacy adaptive early return can release a uniquely supported reservation. Agree on the travel, profile, counter overlap and freshness proof and test both paths before enabling V6. Keep unknown cost and ambiguous deltas uncharged.
3. **Retire older tabs before copying.** A new lock, storage event, banner or version flag cannot compel already loaded legacy code. First ship a compatible stop-writing path to cooperating clients. Require every open or restored tab to reload, including suspended and back-forward cached clients. Gate the new application on a minimum supported build. Where that cannot be enforced, isolate the new authority from legacy writers, for example on a separate origin with explicit verified file transfer. Keep the original data available. If an old client can still write unnoticed, hold migration. Never mirror authoritative state into mutable legacy keys.
4. **Preflight per verified owner.** Quiesce all writers. Resolve any V1–V8 journal through its exact approved handler. Preserve unknown, conflicting or incomplete evidence for manual review. Require resolution of active or staged training, omissions, malformed records, deleted protected sections and quota shortfall. Save a verified external encrypted backup before any bootstrap and preserve the exact original source including manifests, deletion markers, holds and lineage. V1/V2 files alone cannot preserve all migration evidence. Implement and test the lineage-aware restore route and a protected migration receipt before cutover.
5. **Copy and verify without switching.** After explicit review, use V8 where needed and copy the exact source. Persist a durable owner-bound migration phase, source fingerprint, schema and accepted generation with the authoritative record. This durable receipt remains to be implemented. Verify the full bundle after reopen and compare against the preserved source. An interrupted or different copy, stale epoch, source drift or ambiguous storage requires read-only review. Reconcile differences per section and event with explicit approval, never by newest timestamp.
6. **Activate only after approval.** Start with one explicitly enrolled owner. Atomically publish the authority decision with its generation in IDB. Recheck legacy divergence before writes, on peer notifications and on resume. Freeze on unexpected changes and preserve both branches of history. Missing or unavailable IDB must block writes. A legacy marker can warn but cannot prove authority or recover total storage loss. Rehearse site-data clearing, old-build restart, profile loss, mobile suspension and export/import to a clean profile. External backup is essential.
7. **Rollback according to the last acknowledged write.** Before cutover, abandon a candidate copy without deleting evidence. A V8 bootstrap rollback requires the exact matching recoverable journal and approved owner. A completed bootstrap with no journal needs the verified source archive. After cutover with no subsequent changes, allow an explicit switch back only if the original source, copy and activation receipt still match and all writers are fenced. After any authoritative advancement, stop writes and preserve both stores. Roll back the application only to a compatible IDB reader or remain read-only. Require an independently tested, lossless reverse migration to a separate empty destination with readback and explicit approval before any downgrade. If evidence is missing, recover from a verified external backup and reconcile. Never silently select the obsolete local copy.

**Remaining acceptance.** Repeat mixed contention through the integrated UI with old and new builds, simulated suspension and real supported browsers. Verify API permission and recovery behavior with an explicitly authorized own account separately. No live account, total storage loss, forced OS crash, real disk exhaustion, production migration or post-activation downgrade was tested. The unrelated regression failures and prior PR review holds also remain open. Keep both PRs and any combined release on hold.


### Atomic training retirement candidate · 16 December 2026

See [atomic training-session retirement](training-retirement-transaction-20261216.md) for the exact dormant record shape, reviewed CAS, archive/receipt reconciliation, 465 adapted assertions across eight fixtures, native Chrome contention/quota commands (not executed), capacity and portable compatibility gates. Production remains disabled. Next: reviewed session creation and exact active/held progression; preserve the independent #60/#61 drafts and all other projects.


### Reviewed transactional training creation and manual progression · 16 December 2026

See [training lifecycle transaction](training-lifecycle-transaction-20261216.md) for the new dormant create/confirm authority, exact prefix and estimate evidence, cooldown/refill restrictions, retirement integration, 563 adapted assertions across nine fixtures and the unexecuted native lifecycle probe. This supersedes the earlier statement that no isolated creation route exists, not the production activation gates. Next: reviewed observed progression, attribution and replan; no production changes or independent PR updates.


### Reviewed observed progression · 16 December 2026

See [transactional observed training progression](training-observed-transaction-20261216.md) for the persisted baseline, paired evidence and mixed prefix authority, unknown event time, receipt attribution and 635 adapted assertions across nine fixtures. The native observed mode is unexecuted. Legacy recovered checkpoint/replan remains pending; all activation and independent PR gates remain HOLD.


### Reviewed remaining-plan reconciliation · 16 December 2026

See [transactional remaining-plan reconciliation](training-replan-transaction-20261216.md) for dormant reviewed suffix replacement, retained baseline and plan evidence, monotonic review history, conservative expenditure reserve, 696 adapted assertions and unexecuted native replan probe. Historical checkpoint reconciliation and held recovery remain pending. All production activation and independent PR gates remain HOLD.


### Reviewed historical checkpoint reconciliation · 16 December 2026

See [reviewed historical checkpoint reconciliation](training-checkpoint-transaction-20261216.md) for the dormant gym-only grouped recovery boundary, explicit unknown event times/quantities/cost, historical scope preservation across replan, 751 adapted assertions and unexecuted native checkpoint mode. Missing baseline, mixed/paid or ambiguous prefixes and held-session recovery remain pending. All production activation and independent PR gates remain HOLD.


### Reviewed held-session recovery · 16 December 2026

See [reviewed held training-session recovery](training-held-recovery-transaction-20261216.md) for the dormant explicit unchanged-state release, exact original stage envelope, untouched legacy versus attributed typed evidence, fresh owner-bound state compatibility, 816 adapted assertions and unexecuted native held-recovery mode. Changed-state held sessions, unattributed legacy progress, repeated restoration and scheduler/deadline reconciliation remain pending. All production activation and independent PR gates remain HOLD.


### Reviewed scheduler and deadline reconciliation · 16 December 2026

See [reviewed scheduler/deadline reconciliation](training-scheduler-transaction-20261216.md) for the dormant fresh-policy gym-only suffix, authoritative calendar/war evidence, non-extending deadline, one-use per-index review, 875 adapted assertions and unexecuted native scheduler mode. Changed-state held release, paid/mixed eligibility and trusted production source adapter remain pending. All production activation and independent PR gates remain HOLD.


### Reviewed changed-state held reconciliation · 16 December 2026

See [reviewed changed-state held reconciliation](training-changed-held-transaction-20261216.md) for the dormant single atomic held release and fresh gym-only scheduler replan, exact stage and prior evidence preservation, unchanged deadline/reserve restrictions, 961 adapted assertions and unexecuted native changed-held probe. Mixed/paid scheduler eligibility, uncertain historical attribution, changed capacity/refill and moved/expired deadline policy remain pending. All production activation and independent PR gates remain HOLD.


### Reviewed resource-backed scheduler · 16 December 2026

See [reviewed resource-backed scheduler](training-resource-scheduler-transaction-20261216.md) for the dormant owned-resource single-action head plus projected gym tail, exact source and cooldown evidence, conservative war/refill restrictions, one-use review, unknown expenditure, 1,124 adapted assertions and unexecuted native resources mode. Historical consumable/ambiguous attribution, paid held-origin reviews, future purchases and full mixed scheduling remain pending. All production activation and independent PR gates remain HOLD.


### Reviewed historical resource reconciliation · 17 December 2026

See [reviewed historical resource reconciliation](training-historical-resource-transaction-20261217.md) for the dormant single reviewed owned-resource action after a disconnected interval, exact before/post evidence, unknown event time/quantity/cost, retained deadline and reserve, 1,326 adapted assertions and unexecuted native historical-resources mode. Explicit unresolved evidence persistence, mixed/legacy attribution and paid held-origin reviews remain pending. All production activation and independent PR gates remain HOLD.


### Persistent unresolved historical resources · 17 December 2026

See [unresolved resource transaction](training-unresolved-resource-transaction-20261217.md) and [current continuation](main-site-persistence-continuation-20261217.md). Append-only unresolved evidence, exact scheduler linkage, progression hold, retirement and conservative same-day refill attribution; 1,382 adapted assertions, native probe unexecuted. Next: reviewed mixed historical/legacy attribution and explicit resolution without erasing evidence. Production remains HOLD.


### Explicit uncertain historical retirement · 17 December 2026

See [uncertain retirement contract](training-uncertain-retirement-transaction-20261217.md) and [current continuation](main-site-persistence-continuation-20261217.md). Explicit archival disposition preserves exact mixed/legacy evidence without promoting unattributed legacy claims. Conservative reserves, refill and rolling-estimate guards; 1,446 adapted assertions, native probe unexecuted. Next: bounded held-origin resource eligibility. General mixed historical completion inference and live activation remain HOLD.


### Held-origin owned-resource eligibility · 17 December 2026

See [held resource scheduler contract](training-held-resource-transaction-20261217.md) and [current continuation](main-site-persistence-continuation-20261217.md). Separate resource review after compatible or gym-only changed-state release, exact original backup/review and reconstructed cooldown floors; 1,732 adapted assertions, native probe unexecuted. Next: bounded multi-consumable advisory suffix planning without authorizing the tail. All activation and independent PR gates remain HOLD.
