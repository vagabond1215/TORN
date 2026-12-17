# Scheduler persistence adapter: implementation gates

> **Current checkpoint (17 December 2026):** [Main-site persistence continuation](main-site-persistence-continuation-20261217.md) is authoritative for the active persistence work order. Continue `codex/account-persistence-safety-1216` from its verified remote tip, not main or PR #61. Dormant held-origin resource eligibility implemented; 1,732 adapted assertions, native acceptance pending, release **HOLD**. Historical branch names, instructions and counts below apply only to their dated checkpoints. Do not merge, deploy or activate from this work order.

Status: design and audit only. No production writer switched. Applies only to `vagabond1215/TORN/docs`.

## Existing paths requiring explicit conversion

| Current writer | Required boundary | Remaining issue |
| --- | --- | --- |
| activity-scheduler.saveEvent/removeEvent | V4 personal/general or V5 operational mutation | Exact before/after, preserve ID tombstones, refuse kind conversion; no rehabilitation through generic paths |
| crime-guide rehabilitation reserve | V7 planRehab | Review current travel eligibility, war cutoff, blocking commitments and counter baseline immediately before journal |
| crime-guide recommendation rendering -> reconcileRehab | V6 explicit reviewed completion | Remove write-on-render in protected mode; cumulative counter delta is inference, no silent financial posting |
| activity-scheduler.recordSpend | Separate explicit expense writer | Current filtered 90-day read and slice(-500) must not silently drop old ledger rows; no generic capture of financial drift |
| guide.js revisionQueue | Guarded capture | Explicit verified mode and owner epoch, shared lock; protected calendar/ledger cannot advance by observation |
| V1/V2 restore and preference merge | Version-aware recovery and backup policy | Refuse legacy overwrite/downgrade of installed lineage; separate V3 authenticated envelope and explicit bootstrap |

## P1.4d.5 proposed sequence

1. Add an isolated scheduler decision adapter that consumes immutable reviewed snapshots and a synchronous current context reader, with no API requests and no direct writes. Reuse existing pure warWindow and current activity policy rather than inventing a second cutoff. Reject stale owner/epoch, changed calendar/ledger/lineage/manifest, missing required profile/travel/war inputs, blocking conflicts and active/held training; validate start/end, future reservation, explicit approval, and baseline freshness. Require the *current* context to still match at journal boundary, including policy decisions that may change during digest work.
2. Define a nonsecret verified epoch handle from the existing API coordinator. verifyBackupOwner already closes over the secret and epoch and returns playerId/isCurrent after user/basic verification. A remembered identity alone is not proof. A same-player key rotation invalidates the handle. A live capture queue must obtain a verified session scope without a new identity request on every local write. Do not persist key, closure, or epoch token.
3. Specify activation and downgrade boundary: explicit protected mode after approved V8 bootstrap, never auto-select legacy just because lineage disappeared. Older direct writers and V1/V2 restore must be refused for a migrated account; old-tab detection must not rely solely on Web Locks. Persisted migration-state contract and its rollback/recovery semantics still need design; missing/corrupt marker is review, not automatic recreation.
4. Review active training and spend writers independently. Until there is a verified compatibility protocol, defer capture/transactions for active or held sessions; preserve all existing session, review and history records. No session activation or automatic reconciliation.
5. Prepare native test fixtures for actual independent tabs, storage failures, reload/rotation, journal recovery, old-tab interference and protected upgrade. Real Web Locks are cooperative; a noncooperating writer can race even after the last synchronous recheck. Never claim physical atomicity.

## Acceptance

- Isolated adapter tests prove exact before/after, stale policy and cutoff rejection, reservation overlap, approval and epoch checks, no unexpected calls or writes.
- Old-tab drift cannot be blessed as a valid protected revision by the new capture path.
- Existing active and held training cannot be resumed, altered, or silently dropped.
- Legacy behavior and current deployed Nice/merit/sidebar work remain unchanged until native validation and activation review.
- A successful guard is not evidence of a transaction occurring in-game.

## Next executable work

Implement the isolated scheduler decision adapter and test its policy/context-reader contract. Before wiring a mutation callback, specify and validate the authoritative transactional boundary for reviewed bytes and per-account generation. [Native validation](native-validation-2026-11-27.md) reproduced sibling capture revisions across separate tabs using Web Locks and localStorage. Verify contention, interruptions and recovery under the replacement boundary. Writer activation remains gated on migration, active-session compatibility, recovery UI and V3 routing.

### Cross-tab transactional boundary prototype (2026-11-28)
Implementation `221957d` after Codex native checkpoint `a3b4802`. New isolated account-transaction-store.js stores complete verified owner snapshot + generation in one IndexedDB account record. Explicit reviewed initialization from V8-compatible tracked source; no localStorage modification, pending/held/omitted/missing lineage rejected. Ordinary allowlisted preference edits only, exact before/after, preserve protected records/revisions and raw lineage; compare full reviewed bytes + generation and write in one readwrite transaction. Completion acknowledges commit separately from current epoch; no automatic retry. Adapted contract fixture passed; no native IDB run here. Added separate real Chrome two-tab candidate probe (syntax compiled only), and [account-transaction-boundary-plan.md](account-transaction-boundary-plan.md). This does NOT resolve legacy migration, IDB quota, interrupted protected transactions, recovery UI or live activation. Existing localStorage probe remains failing evidence; candidate probe must pass natively before claiming the race addressed. Next: P1.4d.5 isolated scheduler policy, authoritative protected transition/recovery design, Codex native probe and quota validation. No live scripts or API behavior changed.

### P1.4d.5 scheduler policy and isolated transactional V7-style planning (2026-11-28)
Commits `7c2881b` and `ed57abe`. Added isolated `scheduler-persistence-adapter.js`: exact approved owner-bound reservation/cancellation context, reuse V7 domain validator, shared scheduler warWindow/limits/rehabDuration, conservative profile/travel/health/war freshness, no active or held session or pending journal, reject blocking/forecast overlap, verify current pre-start baseline, exact candidate with one new generation and calendar revision/lineage, preserve ledger and unrelated revisions. Cancellation before start can proceed without travel status. Decision must remain identical and within 5 seconds; no automatic retry. Narrow `account-transaction-store.planRehab` generates the candidate internally, compares full reviewed bytes and generation in IDB, checks policy/epoch before put and after request success, acknowledges only on transaction completion. No legacy localStorage journal is written for this isolated atomic IDB path; no completion, migration, general protected writes or recovery authority. Adapted pure and controlled request harness passed including stale CAS, post-put abort and cancellation; manual native Chrome `--rehab` stage added and syntax checked, not run. Prior Codex 20/100 acceptance covers preference boundary only. Explicit activation/migration and old-tab fencing, V4/V5 ordinary calendar, V6 completion, V8 migration recovery, expense/session, V3 routing and actual own-account validation remain open. No live scripts, actual data or API behavior modified. Next: Codex native regression + transactional rehab probe; isolated V6 completion and ordinary calendar builders plus durable migration design can proceed separately.

## Native acceptance handoff to Codex
Synchronize main, read this plan and the account transaction boundary plan. Run the full native regression suite and the new `--rehab` stage of `docs/tests/manual/account-transaction-tabs.cjs`. Verify separate-tab competing reservations, exactly one generation committed, stale contender rejected, exact calendar/ledger/lineage bytes, policy invalidation after put success, cancellation tombstone and ID reuse rejection. Repeat with native quota and lifecycle interruptions for the new entry point; distinguish native storage failures from controlled fault insertion. Keep activation disabled, fix verified defects, record actual results and commit/push within docs/. Do not modify independent scheduler or persistence implementation work beyond verified acceptance defects.

**Native result, 2026-11-28.** The isolated V7-style reservation and cancellation entry point passed [rehabilitation planning acceptance](native-validation-2026-11-27.md#transactional-rehabilitation-planning-acceptance). The production writer remains disabled.

### Isolated V6-style transactional rehabilitation completion (2026-11-28)
Commit `9aefaff`, building on Codex checkpoint `96e7fbf` (43/43 native syntax, 41/41 native Node fixtures, five browser HTML fixtures, V7-style independent-tab reservation/cancellation, controlled interruption and quota rollback, Nice projected Happiness and HOLD UI, durable Log quota rollback). New `account-rehab-transaction.js` reuses the existing pure counter-delta attribution policy; requires exact explicit event/cost/evidence approval, verified owner/epoch and complete transactional review. Pending journal or active/held training blocks; missing, stale, ambiguous, duplicated or capped evidence does not authorize a charge. An unknown cost leaves the ledger and its revision byte-for-byte unchanged; known cost appends one evidence-ID row while retaining all historical entries, refuses overflow at 500. Candidate changes only calendar and, if known cost, expenditure revision descendants; advances calendar lineage, preserves all other records/revisions/markers. `account-transaction-store.completeRehab` generates the candidate internally, compares complete reviewed bytes and generation, checks context/epoch/evidence window before put and after request success, acknowledges on transaction completion only. A stale contender returns stale, no automatic retry. Adapted completion, existing rehab transition and transactional store suites passed (controlled request harness and digest mocks, not native browser). Initial synthetic historical expense fixture corrected to use existing manual- ID schema; no validator loosened. Production remains disabled. Next connector-safe implementation: explicit V4/V5 calendar mutation builder and narrow transactional entrypoint, then durable migration/downgrade design. Native V6 acceptance is required; see [rehab-transaction-native-acceptance.md](rehab-transaction-native-acceptance.md). No live scripts, real account data, or API behavior changed.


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
