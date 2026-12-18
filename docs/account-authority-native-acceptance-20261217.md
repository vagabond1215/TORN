# Account authority native acceptance checkpoint — 17 December 2026

**Release HOLD.** Repository https://github.com/vagabond1215/TORN, branch codex/account-persistence-safety-1216, docs only. Reviewed parent 1bee2d21b382798781d570514c1c4f0bbcc9aa85. No operational writer, production origin, deployment, or API request added.

## Current historical deployed-client execution

Historical source: `3da23aaa01ef2ef60b7e93d3ed9aeb7971e4eaf4`, TORN main, 15 December 2026. GitHub [Pages deployment run 1191](https://github.com/vagabond1215/TORN/actions/runs/49657953423) identifies that exact head SHA and completed successfully; its [deploy job](https://github.com/vagabond1215/TORN/actions/runs/49657953423/job/152948612881) also succeeded. The historical tree contains a dormant transaction-store prototype but its deployed `index.html` does not load it, and it predates the migration receipt and startup authority facade. Pinned Git blob IDs: `index.html` 903d1de6ab1cd9fbb42294771383a0ef0ecf214b, `guide.js` 5bb5d06a45cea7cdb75e457c5647cff83a6c8704, `roadmap.js` 8812c526548a18a4f305f65644e0ba739b0b31b0, `account-storage.js` fd8ac500d110c5c18306d663e36830825afa2e83, `account-revisions.js` 76400f5395a2da28e16817eda0939234710c43b8.

On verified branch base `1cc2e7679622f2526195029c31a02c61ad5cd2f8`, `node docs/tests/manual/account-historical-deployed-tabs.cjs` passed using Node v24.14.1, Chrome 159.0.8154.108 and Playwright Core 1.66.1. It serves the actual historical `index.html` and each declared script byte-for-byte via `git show` from the pinned repository commit, on a synthetic HTTPS origin; all outside requests are aborted and no Torn API requests were attempted. The current authority modules are served separately on synthetic fixture pages. No historical asset was modified.

The deployed Guide's actual checklist UI and writer saved a synthetic owner's checked task before review. The harness set the local profile identity without an API connection, supplied synthetic calendar/ledger values, explicitly called the historical revision capture, and initialized lineage with the current fixture because the disconnected historical UI could not establish those prerequisites itself. The harness froze the historical document, committed a generation-1 account and receipt through migration review, explicitly restored an encrypted copy into an empty separate-origin database, then resumed the same document (verified by a document token and time origin). Unchecking the same UI control invoked the historical writer; a second explicit historical revision capture made the change visible as `legacy-diverged`. The reviewed source account and receipt and the separate-origin account stayed exactly unchanged at generation 1. Both gates stayed HOLD with no operational access or fallback; source divergence, destination transfer-unverified status and durable records survived browser restart. The separate destination has an imported account without a migration receipt; no cross-origin transfer authority is claimed.

This is an assisted, disconnected single-client checklist path, not authenticated gameplay or all historical writers. The synthetic root-origin hosting does not reproduce the deployed Pages path, caching, service workers, extension environment, or browser process/OS suspension; freezing a document is not an abrupt process interruption or crash. Further old-client paths and a reviewed fence are needed. No historical or live production storage, credentials, API polling, cutover or activation were used.

Focused Node fixtures: 8/8 passed. Full regression: 114/114 syntax checks and 170/174 test files passed; faction-withdrawal-visibility, player-transaction-history, war-draft-ui and war-payout-render remain separately tracked inherited failures. No implementation defect was exposed. Release **HOLD**.

Next bounded task: trace the historical and current protected writers and test the next identified ordinary writer against same-origin divergence, separate-origin isolation and restart; design reviewed origin-transfer authority without enabling it. Cache, abrupt interruption, genuine authenticated acceptance and rehearsed cutover/rollback remain open.

## Previous build and versionchange execution

On verified branch base `7d23c7ebd4a8d5ee20c07ca98d3010c1ee0342be`, `node docs/tests/manual/account-authority-tabs.cjs` passed in Node v24.14.1, Chrome 159.0.8154.108 and Playwright Core 1.66.1, using synthetic accounts, locally fulfilled fixture origins and a disposable persistent browser profile. The existing quota, damaged-receipt, contention, controlled-abort, frozen-document divergence, transfer, restart and refusal scenarios also passed.

Independent same-origin tabs using the matching build held `reviewed-copy`; a valid different build observed the existing receipt as `build-mismatch`, including after restart. Changing a host build during an existing review produced permanent `authority-unresolved` even after restoring the old build. The identities are synthetic strings running the same current bundle, not deployed historical client code.

Two queued native IndexedDB version-2 opens on each origin completed with exactly one upgrade per origin. A fixture blocker established concurrent pending requests. Existing same-origin and separate-origin review connections closed on native versionchange; subsequent reads rejected as closed, and all four review facades reported `authority-unresolved` with no operational access or fallback. The old schema client refused to open both upgraded databases before and after browser restart, while direct fixture-only reads of the new schema showed the exact durable account and receipt rows unchanged.

The test exposed a separate-origin diagnostic gap: inspection returned `cross-origin-transfer-unverified` without noticing its closed connection. The dormant store now exposes connection-open state to the read-only gate, which invalidates on closure before either origin's inspection path. This adds no operational authority or fallback. Focused Node fixtures: 8/8 passed. Full regression: 114/114 syntax checks and 170/174 test files passed; the four inherited failures remain faction-withdrawal-visibility, player-transaction-history, war-draft-ui and war-payout-render. Release **HOLD**.

The next bounded task at that checkpoint was a synthetic, disposable-profile suspended/resumed old-client isolation probe with explicit origin and storage controls. Cache behavior, abrupt interruption, exhaustive protected-writer routing, reviewed transfer provenance, authenticated acceptance and a rehearsed cutover/rollback plan also remain open. No activation is authorized.

## Previous quota and receipt execution

On verified branch base `7337e9cd6e07df7881d7d55c848968d3b7de58a5`, `node docs/tests/manual/account-authority-tabs.cjs` passed with Node v24.14.1, Chrome 159.0.8154.107 and temporary Playwright Core 1.66.1. Synthetic accounts and a disposable persistent browser profile used locally fulfilled `.invalid` origins; no live storage, credentials or API requests were used. All previous authority scenarios passed alongside the additions.

Chrome DevTools set and verified a 4,096-byte origin quota, then the fixture waited 31 seconds for Chromium's cached quota decision to expire. A real reviewed migration returned browser `QuotaExceededError`; neither the new account nor its receipt persisted, and the pre-existing account and receipt remained exactly unchanged. The empty pair remained absent after browser restart. This is browser quota enforcement under a test override, not simulated exception, the separate controlled abort, physical disk exhaustion or an abrupt browser crash. The quota outcome does not establish which individual add first encountered the quota.

Six independently committed synthetic account/receipt pairs were deliberately damaged through the fixture: missing receipt with an account produced `unreceipted-account`; missing account with a receipt produced `missing-account`; malformed, foreign-owner, incompatible-schema and invalid-phase receipts each produced `authority-unresolved`. Every case denied operational reads, writes and legacy fallback and remained HOLD after a browser process restart. Inspection preserved the exact damaged rows; missing-account and corrupt-receipt previews were refused. Missing-receipt review remains a separate explicit recovery path, not operational authority. No implementation defect was exposed or production code changed.

Focused Node account fixtures: 8/8 passed. Full regression: 114/114 syntax checks and 170/174 files passed; the separately tracked inherited failures are faction-withdrawal-visibility, player-transaction-history, war-draft-ui and war-payout-render. Keep release **HOLD**.

The next bounded task at that checkpoint was synthetic incompatible build/version mixing and versionchange closure diagnostics, including restart and fail-closed behavior. Further gates include real historical deployed-client isolation, cache and abrupt interruption, exhaustive protected-writer routing, reviewed transfer authority/provenance, authenticated acceptance and a rehearsed cutover/rollback plan. No activation is authorized.

## Previous native execution

On verified remote tip `c1b7a733e0cb654cbdc26f56e1169b1414a926aa`, `node docs/tests/manual/account-authority-tabs.cjs` passed using Node v24.14.1, Chrome 159.0.8154.107 and temporary Playwright Core 1.66.1. The runner used a disposable persistent profile, synthetic accounts, two intercepted `.invalid` origins, and no Guide or Torn API requests. It exercised all scenarios in the table below, including genuine IndexedDB abort and competing approvals, old-document freeze/resume divergence, encrypted separate-origin transfer, restart and same-origin versionchange. The disposable context and profile were closed and removed.

The 19 listed focused account/training fixtures passed after fixing a source assertion to accept both LF and CRLF; the initial Windows run was 18/19 because the checkout had CRLF. `node docs/run-regression.cjs` after the fix: 114/114 syntax checks and 170/174 test files passed. The four inherited failures remain faction-withdrawal-visibility, player-transaction-history, war-draft-ui and war-payout-render, previously reproduced on main; they are not waived. No authority implementation changed.

The next task at that earlier checkpoint was to add and run synthetic native quota and missing/corrupt receipt acceptance, retaining HOLD and all existing safeguards; then cover version/build mixing, cache, abrupt interruption and a genuine historical deployed client. Separately trace protected routes and establish reviewed origin-transfer provenance, authenticated acceptance and a cutover/rollback plan. A frozen document is not a suspended OS process, the controlled abort is not quota or crash, and separate-origin inspection still reports transfer-unverified. No activation is authorized.

## Historical evidence

At the parent, exact branch checkout succeeded using the authorized Git endpoint. Node v24.24.0 ran docs/run-regression.cjs: 114/114 syntax checks, 170/174 test files, 40/40 account-/training-prefixed files. Native Node V4 AES-GCM round trips and rejection checks, portable restore, migration receipt and authority gate passed. The latter fixtures use controlled IndexedDB callbacks; they are not real database acceptance. Four failing files independently reproduced on main 3da23aaa01ef2ef60b7e93d3ed9aeb7971e4eaf4 with the same failure signatures: faction-withdrawal-visibility (deposit displayed), player-transaction-history and war-payout-render (require not defined), war-draft-ui (undefined warGive). Do not waive them or alter independent faction work from this checkpoint.

New manual probe: `node docs/tests/manual/account-authority-tabs.cjs`. Syntax check passes. Execution attempted but installed Google Chrome binary is absent in the execution environment. Connected Brave extension confirmed access to the repository; it does not provide the disposable persistent browser profile, local fixture interception and CDP lifecycle controls needed by this runner. **No browser scenario passed or completed.** No test on live Guide or authenticated account. Existing --migration browser probe exercises older localStorage bootstrap/copy paths and is not evidence for the newer receipt or authority facade.

## New browser acceptance candidate

The standalone runner intercepts all navigation in a disposable Playwright context, supplies two synthetic, distinct HTTPS origins, denies all other requests, and never loads the Guide host or production account. Uses the actual account modules and native Web Crypto. Source and destination are fixture origins, not configured deployment endpoints.

| Scenario | Expected observation |
|---|---|
| Read-only startup before database exists | Open aborts, database absent; no fallback |
| Genuine IndexedDB controlled abort after first add | Neither record nor receipt persists |
| Two competing connection-local approvals | Exactly one committed and one stale; one record and receipt |
| Read-only connection with valid write review | Central transaction boundary refuses mutation |
| Same-origin old page frozen and resumed | Old code can change legacy source; receipt inspection holds with divergence, durable reviewed copy unchanged |
| Separate origin encrypted V4 transfer | Explicit insert into empty destination; source and destination never share storage, later old-client write leaves destination record unchanged |
| Context visibility / epoch change | Permanent HOLD for original capability; fixture drives host state since production lifecycle integration is absent |
| Restart disposable persistent browser | Both independent databases retain expected records; divergence and cross-origin unverified hold remain |
| Native versionchange | Existing connection closes and older schema startup refuses |

That earlier candidate made no claim of actual suspended OS process, quota exhaustion, abrupt process termination, production build attestation, transfer authorization, authentic player, or cross-origin trust. Controlled abort is not quota. At that earlier checkpoint, the separate-origin diagnostic returned transfer-unverified before reading the database and versionchange closure was asserted only on the same-origin path; the current execution above supersedes that diagnostic limitation. Synthetic old page uses the same legacy storage and revision modules without the new gate; it is a representative older writer, not a complete historical deployed bundle. The new facade still always reports HOLD, including after destination restore.

## Initial protected route acceptance matrix

The following routes were found in the reviewed source. This is a starting inventory, not proof of exhaustive routing. Every production route must obtain durable authorized account/epoch/build authority, retain lineage and historical evidence, and refuse mutation/fallback on unavailable authority. Trace wrapper callers, event handlers, initialization, deletion, cross-tab callbacks and recovery branches before integration.

| Existing surface | Relevant route | Acceptance still needed |
|---|---|---|
| guide.js | read/write wrapper, temporaryStorage, trackedWrite | Protected preferences, notes, checklist and reset; no temporaryStorage bypass |
| activity-scheduler.js | trackedWrite or direct Web Storage fallback | Settings, calendar, manual/rehab obligations and cost history; route through matching reviewed commands |
| activity-workspace.js | direct owner-scoped workspace write | Separate explicit workspace import mapping; reserve/commitment revision checks; no silent dropping |
| crime-guide.js, crime-states.js | writeAccountValue, trackedWrite and direct fallback | Crime/restock/growth settings, observations and training spend/history; classify every key |
| stats-calculator.js, stats-sequencer.js, tct-timers.js | tracked or direct build/template/custom timer writes | Preference allowlist, owner, generation and policy bounds; no implicit action completion |
| training-recovery.js | legacy session removal via trackedWrite/fallback | Guarded lifecycle, retention and uncertainty; never infer retirement or erase active evidence |
| account-revisions.js | legacy capture setItem | No separate revision producer after cutover; revisions, lineage and records atomic |
| account-backup-ui.js, account-storage.js, account-recovery-dispatch.js | legacy restore/journal finish/rollback | Explicit recovery router, exact approved state, no direct legacy recovery on destination |
| account-calendar-journal.js, account-persistence-bootstrap.js | dormant journal and bootstrap | Legacy source recovery only where explicitly authorized; do not expose as operational destination writers |
| guide-features.js, archive/cache modules, UI preferences | credential/API cache, separate archive and display-only writes | Classify separately; never include credentials or caches in protected transfer; verify no protected keys bypass router |

## Next acceptance

Extend historical-client writer coverage, cache and abrupt-interruption probes. Audit each registered key and indirect caller and test each resulting route against held/active, wrong-owner, stale generation, lost epoch and restart. A separate destination origin is a proposed fence only. Establish reviewed transfer authority/provenance, authenticated acceptance and explicit cutover/rollback plan before activation. Keep main, independent PR #60/#61 and other project subtrees unchanged.
