# Account transaction boundary (P1 cross-tab consistency gate)

> **Current checkpoint (17 December 2026):** [Main-site persistence continuation](main-site-persistence-continuation-20261217.md) governs this branch. Continue `codex/account-persistence-safety-1216` from its verified remote tip. Native Node acceptance at parent 1bee2d2: 114/114 syntax, 170/174 regression files (four reproduced on main), V4 crypto passed. New two-origin native browser runner is syntax-checked and unexecuted (Chrome missing). See [Native authority acceptance checkpoint](account-authority-native-acceptance-20261217.md). Release **HOLD**. No merge, deploy or activation.

Original baseline: repository vagabond1215/TORN, branch main, docs only. Isolated prototype; no production activation.

## Why this is necessary

Codex's [native validation](native-validation-2026-11-27.md) recorded 11 sibling-revision failures in 20 trials. Exclusive Web Locks serialized cooperating callbacks but did not establish a reliable cross-agent Web Storage handoff. Rechecking localStorage alone is insufficient.

## Candidate design

- Separate IndexedDB database `torn-city-guide:account-state`, schema 1, one record per owner. Do not mix with personal Log archive, API caches or credentials.
- Record: schema version, playerId, monotonically increasing generation, full allowlisted account bundle with exact raw revision manifest and calendar lineage, registry records and observed deletion markers. No timestamp winner.
- Explicit reviewed initialization accepts only a complete, verified existing tracked calendar and ledger with valid lineage. Refuse pending journals, omitted/invalid sections, held/active training and protected deletion markers. Existing localStorage is read-only and remains untouched. No automatic bootstrap or cutover.
- Prepare domain candidate outside the IDB transaction (including asynchronous Web Crypto and ancestry validation). In one readwrite transaction compare both generation and exact full reviewed record, then commit the complete next state. A stale candidate is rejected; never retry automatically. Only resolve committed after transaction completion. If epoch invalidates after commit, distinguish committed from current; do not misreport rollback. Close/abortPending on lifecycle changes.
- Initial capability: one allowlisted ordinary preference edit with exact before/after, a fresh revision, retained ancestry and deletion markers. Preserve every other record/revision and exact lineage bytes. No arbitrary after-bundle, journal mutation, financial authority, session activation, reset or downgrade.
- Read returns a verified point-in-time snapshot, not a guarantee that no other tab has subsequently advanced it.

## Migration and compatibility are not solved by CAS alone

IDB transactions serialize IDB access, not old localStorage writers. The prototype only copies reviewed state and does not authorize production use. Before cutover define a durable activation/migration state, retained original archive, exact validated migration and an explicit reconciliation procedure for legacy divergence. A migrated owner must not silently revert to localStorage when IDB is unavailable or erased. Old deployed code cannot be made to honor a new lock retroactively. Do not mirror mutable protected bytes back into old storage or assume an old tab is harmless; fence off its data and surface divergence. Never delete an outstanding V1–V8 journal, lineage, ledger or training hold as part of migration. Browser database loss still requires external portable backup and explicit recovery. Local IDB is not encrypted or an independent backup.

## Native acceptance sequence

1. Run node docs/run-regression.cjs. The new contract test exercises schema, raw bytes, ancestry, owner, deletion/recreation, held and journal states and stale source/epoch. Adapted harness pass is not native.
2. Run the existing failing localStorage probe for reference, then the candidate probe using the same installed Playwright Core/Chrome setup:
   `node docs/tests/manual/account-transaction-tabs.cjs 20`
   Repeat 100 trials for stress acceptance. Each uses distinct same-origin tabs, simultaneous initialization and competing edits from the same generation, exact-byte stale rejection, old-source divergence, owner separation, stale guard, reopening, deletion markers and protected bytes. Zero duplicate successful generation transitions; both tabs read same acknowledged winner. Probe uses synthetic source snapshots and actual IDB, not a production migration or V6 acceptance test.
3. Run the optional `--lifecycle`, `--restart` and `--quota` stages. The lifecycle stage controls when epoch rotation occurs during a native IDB transaction and exercises version changes. The restart stage uses a disposable on-disk profile. Extend protected writer and recovery tests once those entry points exist. Document controlled fault conditions and browser behavior separately.
4. Implement isolated scheduler policy adapter P1.4d.5 independently. Then integrate domain-specific V4–V8 transition builders into the transactional boundary, design durable migration/hold/backup recovery and repeat all native tests. No generic caller-supplied protected state update.
5. Only after all migration, writer, expense, session, recovery UI and V3 routing gates pass consider controlled activation.

## Status

Implementation `221957d` and probe `6fb0323` passed native Node and Chrome acceptance for the isolated initialization and preference boundary. Both 20 and 100 independent-tab trials passed before and after the version-change read fix. See the [native checkpoint](native-validation-2026-11-27.md#transactional-account-follow-up--2026-11-28) for lifecycle evidence and remaining release gates. Production activation stays disabled.

### P1.4d.5 scheduler policy and isolated transactional V7-style planning (2026-11-28)
Commits `7c2881b` and `ed57abe`. Added isolated `scheduler-persistence-adapter.js`: exact approved owner-bound reservation/cancellation context, reuse V7 domain validator, shared scheduler warWindow/limits/rehabDuration, conservative profile/travel/health/war freshness, no active or held session or pending journal, reject blocking/forecast overlap, verify current pre-start baseline, exact candidate with one new generation and calendar revision/lineage, preserve ledger and unrelated revisions. Cancellation before start can proceed without travel status. Decision must remain identical and within 5 seconds; no automatic retry. Narrow `account-transaction-store.planRehab` generates the candidate internally, compares full reviewed bytes and generation in IDB, checks policy/epoch before put and after request success, acknowledges only on transaction completion. No legacy localStorage journal is written for this isolated atomic IDB path; no completion, migration, general protected writes or recovery authority. Adapted pure and controlled request harness passed including stale CAS, post-put abort and cancellation; manual native Chrome `--rehab` stage added and syntax checked, not run. Prior Codex 20/100 acceptance covers preference boundary only. Explicit activation/migration and old-tab fencing, V4/V5 ordinary calendar, V6 completion, V8 migration recovery, expense/session, V3 routing and actual own-account validation remain open. No live scripts, actual data or API behavior modified. Next: Codex native regression + transactional rehab probe; isolated V6 completion and ordinary calendar builders plus durable migration design can proceed separately.

**Native result, 2026-11-28.** The isolated V7-style reservation and cancellation entry point passed [rehabilitation planning acceptance](native-validation-2026-11-27.md#transactional-rehabilitation-planning-acceptance). The production writer remains disabled.

### Isolated V6-style transactional rehabilitation completion (2026-11-28)
Commit `9aefaff`, building on Codex checkpoint `96e7fbf` (43/43 native syntax, 41/41 native Node fixtures, five browser HTML fixtures, V7-style independent-tab reservation/cancellation, controlled interruption and quota rollback, Nice projected Happiness and HOLD UI, durable Log quota rollback). New `account-rehab-transaction.js` reuses the existing pure counter-delta attribution policy; requires exact explicit event/cost/evidence approval, verified owner/epoch and complete transactional review. Pending journal or active/held training blocks; missing, stale, ambiguous, duplicated or capped evidence does not authorize a charge. An unknown cost leaves the ledger and its revision byte-for-byte unchanged; known cost appends one evidence-ID row while retaining all historical entries, refuses overflow at 500. Candidate changes only calendar and, if known cost, expenditure revision descendants; advances calendar lineage, preserves all other records/revisions/markers. `account-transaction-store.completeRehab` generates the candidate internally, compares complete reviewed bytes and generation, checks context/epoch/evidence window before put and after request success, acknowledges on transaction completion only. A stale contender returns stale, no automatic retry. Adapted completion, existing rehab transition and transactional store suites passed (controlled request harness and digest mocks, not native browser). Initial synthetic historical expense fixture corrected to use existing manual- ID schema; no validator loosened. Production remains disabled. Next connector-safe implementation: explicit V4/V5 calendar mutation builder and narrow transactional entrypoint, then durable migration/downgrade design. Native V6 acceptance is required; see [rehab-transaction-native-acceptance.md](rehab-transaction-native-acceptance.md). No live scripts, real account data, or API behavior changed.

### External local archive backup request (2026-11-28)
User requested local-file backups for logs beyond 2,000 and other data, and clarification of separate-source wording. Live Log is a combined view but API session and companion GM stores remain separate (each newest 2,000, older entries can be discarded); durable 20k/32 MiB API archive remains unloaded. Existing encrypted account backup excludes bulk Log/market data. Clarified live Log copy and cache tag, no collector changes. Added [local-file-backup-plan.md](local-file-backup-plan.md): user-authorized directory access where available plus explicit encrypted download/reselect fallback, source provenance, shared durable archive, authenticated chunk manifest, verified readback before pruning, stop on failure, generation-bound staged recovery, no credential export or automatic external writes without consent. File storage and IDB do not share atomicity. Native browser/file permission/crypto acceptance and durable Log integration remain gates. No production persistence activation.


### Isolated V4/V5 transactional calendar mutations (2026-11-30)
Baseline `322cee3` matched main; no intervening Codex changes. Added `account-calendar-transaction.js` and narrow `mutateCalendar` / `mutateOperationalCalendar` entrypoints in the existing isolated account transaction store. Reuse exported existing V4/V5 exact single-record validator; V4 permits nonblocking personal/general events, V5 permits explicit non-rehab local planning actions, neither allows kind conversion, backup application, rehab evidence or general ledger changes. Exact owner-bound context, explicit approval, no active/held training or pending journal, full verified record and generation CAS, internally derived next record and immediate revision descendant, retained deletion lineage; deleted IDs cannot be reused. Other sections, ledger and revisions remain unchanged. Recheck hold/epoch/context before and after native put callback, acknowledge only on completion; stale requires new review. Adapted new contract and existing account transaction fixture passed using actual domain modules with deterministic mock digest/revision/assert/filesystem and controlled callbacks, not native IDB. No runtime scripts loaded, migration, legacy writes, actual account data, API changes, automation or protected activation. Next: native V4/V5 two-tab probe and independent desktop transport capability probe; durable reviewed migration and old-writer fencing remain blockers. See [calendar transaction acceptance](account-calendar-transaction-native-acceptance.md).

### Main-site account safety · 16 December 2026

[Writer inventory, native commands, exact commits and rollback gates](account-persistence-safety-20261216.md) on the separate `codex/account-persistence-safety-1216` branch. The existing IDB boundary now verifies the legacy source through copy completion and supports reviewed manual spend and rolling estimates. Preference and mixed two-tab races each passed 100/100. The legacy probe failed 76/100 on the implementation commit. Activation, old-tab retirement, compound session transitions and durable rollback remain blocked.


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


### Bounded multi-consumable advisory suffix (first slice) — 17 December 2026

Dormant, release HOLD. See [advisory suffix contract](training-multi-consumable-advisory-20261217.md). Optional conditional intents are persisted in scheduler review history, never in executable actions. One resource-backed head remains the only current eligibility; future rows require a separate fresh review. 1242 adapted lifecycle assertions passed in this checkpoint; native acceptance remains pending. Next: trusted resource/policy adapters and broader conditional projections.


### Dormant training evidence adapter — 17 December 2026

See [training evidence adapter](training-evidence-adapter-20261217.md). Independent normalized source reader contract, complete uncached owner-bound snapshots, exact current session/gym and resource identity, conservative explicit reserves, five-second epoch/context guard. 199 adapted adapter assertions passed. No authenticated coordinator binding or production writer integration; release HOLD. Next: verified coordinator producer mapping and integration acceptance, then rehab early-return reconciliation.


### Coordinator-owned training source receipts — 17 December 2026

See [coordinator evidence contract](training-coordinator-evidence-20261217.md). Dormant verified-epoch receipt lease and narrow actual API field normalization, rejecting restored/companion/mutable/partial evidence. 48 adapted assertions passed. Full policy, item effect/catalog and reserve mapping and guarded transaction integration remain pending. Release HOLD; no new API requests or storage writers.


### Coordinator policy subset and raw resource attribution — 17 December 2026

See [policy and balance contract](training-policy-balance-20261217.md). Added strict catalog, gym, travel, individual-race and explicit ranked-war source mappings; composite racing responses cannot prove idle. Persist raw and reserved quantities separately, and compare historical evidence against raw balances. 1534 adapted assertions across three fixtures, six JS/CJS syntax parses. Perk/education/icon policy, complete generation-bound reservation producer and guarded transactional integration remain pending. Release HOLD.


### Narrow perk, education and drug policy mapping — 17 December 2026

See [perk policy contract](training-perk-policy-20261217.md). Exact receipt-based education status/protection, explicit addiction penalty, supported named modifiers and explicit capacity/effects; retained Focus and addiction threshold gate drug review. 308 adapted assertions across two fixtures; four JS/CJS files parsed. Actual endpoint coverage, faction scope, complete reservation producer and guarded transaction integration remain HOLD.


### Dormant generation-bound reservation producer — 17 December 2026

See [reservation producer contract](training-reservation-producer-20261217.md). Exact account/index and raw inventory workspace, explicit per-domain coverage, distinct claims and nonduplicated calendar intervals, max(target, allocated) per item/purpose, war floors, guarded read-only composition with evidence adapter. 264 adapted assertions across two fixtures; native acceptance and authenticated host remain pending. Release HOLD.


### Protected transactional inventory reserve targets — 17 December 2026

See [inventory reserve authority](account-inventory-reserves-20261217.md). New protected registry section, explicit first legacy import or reviewed empty initialization, exact reviewed replacement and full-record CAS with epoch/context checks. Dormant reservation producer uses retained authority preferentially and rejects legacy override. 105 adapted assertions across two fixtures; five JS/CJS files parsed. No live migration or UI integration. Actual domain coverage, authenticated faction scope and guarded schedule transaction remain pending; release HOLD.


### Derived activity domain coverage, narrow slice — 17 December 2026

See [activity coverage contract](training-activity-coverage-20261217.md). Scoped faction/chain and individual OC receipts, verified-record-derived future training claims and manual interval links, travel/race/rehab checks and unresolved crime/event/general coverage. 156 adapted assertions across two fixtures; four files parsed. Incomplete reports cannot authorize reservations. Native and authenticated acceptance pending; release HOLD.


### Protected manual activity commitment authority — 17 December 2026

See [activity commitment review](account-activity-commitments-20261217.md). Explicit expiring crime/event/general attestations and exact resource claims, non-session revision and seasonal workspace digest binding, protected reviewed CAS; full nine-domain coverage can compose with dormant reservation producer when all evidence is present. 145 adapted assertions across three fixtures; six files parsed. Manual commitments are not API evidence; actual authenticated host/response acceptance, production and older-client isolation remain HOLD.


### Dormant guarded scheduling composition — 17 December 2026

See [guarded review contract](training-guarded-review-20261217.md). Exact durable authority, pinned scoped receipts, nine-domain coverage, reservation and evidence composition, single-use immutable approval and existing full-record schedule CAS. 2629 adapted assertions across two fixtures; three files parsed. Native/authenticated host acceptance, legacy isolation and changed-state policy remain HOLD.


### Narrow changed-state reconciliation — 17 December 2026

See [changed-state contract](training-changed-state-20261217.md). Explicit gym-only changed Energy capacity and externally observed daily refill use, immutable historical assumptions, same-day contradictory refill hold including archived evidence, conservative deadline shortening and preservation. 3343 adapted assertions across two fixtures; four changed JS/CJS files parsed. Changed booster capacity/effects, gym change and deadline extension still require separate authority. Release HOLD.


### Replay-safe changed booster capacity and timing — 17 December 2026

See [changed booster contract](training-changed-booster-20261217.md). Explicit single-owned-booster review derives current capacity and duration from normalized item/perk evidence; historical session timing and previous reviews remain immutable, saved cooldown floors and base-unit eligibility remain conservative. Manual and delayed resource confirmation use the selected review's timing. 5714 adapted assertions across three fixtures; four changed JS/CJS files parsed. Gym identity/cost and explicit deadline release still pending; no production activation. Release HOLD.


### Replay-safe changed gym identity and Energy cost — 17 December 2026

See [changed gym contract](training-changed-gym-20261217.md). Explicit fresh gym-only reconciliation binds original and observed name/cost to normalized gym policy; exact Energy divisibility/funding uses the reviewed cost, original gym and confirmed prefix remain immutable. Each later index needs fresh review; changed gym during preview/write blocks. 6269 adapted assertions across three fixtures; three JS/CJS files parsed. Explicit deadline release authority next; native/authenticated acceptance remains pending. Release HOLD.


### Explicit elapsed calendar deadline release — 17 December 2026

See [deadline release contract](training-deadline-release-20261217.md). One explicit gym-only release per session of a uniquely scheduler-derived, unchanged elapsed travel/racing/personal calendar cutoff; requires fresh post-window observations and explicit ended attestation. Original/manual and other historical/current ceilings remain enforced. Missing or edited row, tied source, active window, stale evidence or repeated release holds. 7454 adapted assertions across three fixtures; four JS/CJS syntax parses. Rehab early-return reconciliation next; native/authenticated acceptance remains pending. Release HOLD.


### Reviewed rehabilitation early return — 17 December 2026

See [early-return transaction contract](rehab-early-return-transaction-20261217.md). Separate dormant lease-backed in-window completion; explicit return/cost approval, unique counter increase, current home/profile/race/cooldown receipts, original planned end retained, exact transactional calendar/ledger/lineage CAS. No automatic posting, no action-time inference or training deadline release. Pre-start/held/active training cases and native/authenticated acceptance remain blocked. 234 adapted assertions across three fixtures; seven changed JS/CJS parses. Portable lineage-aware transactional backup/restore next. Release HOLD.


### Portable transactional backup V4, read-only boundary (17 December 2026)

See [transactional backup contract](account-transaction-backup-20261217.md). Exact generation-bound reviewed read, owner and complete record verification, separate encrypted V4 codec preserving active/held state, raw manifest, lineage, markers and retirement evidence. Legacy V1–V3 APIs cannot decode V4; no downgrade or restore route. 47 adapted validation assertions, four JS/CJS syntax parses; native V4 Web Crypto fixture added but not run (checkout DNS failed again). Next: explicit empty-destination guarded restore, then migration authority and older-client isolation. Release HOLD.


### Guarded idle V4 restoration (17 December 2026)

See [transactional restore contract](account-transaction-restore-20261217.md). Authenticated V4 codec, immutable single-use exact review, entirely empty supplied legacy storage, authoritative absence CAS with insert-only add, preserves original record/generation/lineage/tombstones. Active and held import refused. 97 adapted assertions (50 restore, 47 backup), two changed JS/CJS syntax parses. Restore fixture used test-only decoder stand-in, not native crypto; real authority/empty destination proof, native crypto/browser and old-client isolation remain pending. Next: durable migration authority. Release HOLD.


### Durable reviewed-copy migration receipt (17 December 2026)

See [migration receipt contract](account-migration-receipt-20261217.md). Device-local receipt and initial exact generation-one copy in one IDB transaction (or explicitly adopt identical generation-one copy); owner/build/schema/source digest, restart inspection, divergence and orphan holds. Only reviewed-copy phase, never activation. Legacy and V4 initialization cannot recreate a missing account beside a surviving receipt. Final 157 adapted assertions across migration, backup and restore, three JS/CJS syntax parses; 22 existing account-store assertions also passed before final restore-specific integration. Native crypto/IDB, actual host authority, old-client isolation remain HOLD. Next: older-client isolation and durable authority gates.


### Dormant startup authority inspection and old-client isolation gate (17 December 2026)

See [authority gate contract](account-authority-gate-20261217.md). Read-only connection rejects creation/upgrade and all write transactions; exact owner/build/origin/epoch/visibility context, permanent invalidation on detected context change, migration diagnostics only, no operational data or legacy fallback. Actual old clients remain unfenced; independent origin and reviewed transfer proposed, not provisioned or proved. 216 adapted assertions (159 gate, 57 migration), two JS/CJS parses. Next: native acceptance and concrete isolation/transfer design; no activation. Release HOLD.
