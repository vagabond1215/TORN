# Account authority native acceptance checkpoint — 17 December 2026

**Release HOLD.** Repository https://github.com/vagabond1215/TORN, branch codex/account-persistence-safety-1216, docs only. Reviewed parent 1bee2d21b382798781d570514c1c4f0bbcc9aa85. No operational writer, production origin, deployment, or API request added.

## Current native execution

On verified remote tip `c1b7a733e0cb654cbdc26f56e1169b1414a926aa`, `node docs/tests/manual/account-authority-tabs.cjs` passed using Node v24.14.1, Chrome 159.0.8154.107 and temporary Playwright Core 1.66.1. The runner used a disposable persistent profile, synthetic accounts, two intercepted `.invalid` origins, and no Guide or Torn API requests. It exercised all scenarios in the table below, including genuine IndexedDB abort and competing approvals, old-document freeze/resume divergence, encrypted separate-origin transfer, restart and same-origin versionchange. The disposable context and profile were closed and removed.

The 19 listed focused account/training fixtures passed after fixing a source assertion to accept both LF and CRLF; the initial Windows run was 18/19 because the checkout had CRLF. `node docs/run-regression.cjs` after the fix: 114/114 syntax checks and 170/174 test files passed. The four inherited failures remain faction-withdrawal-visibility, player-transaction-history, war-draft-ui and war-payout-render, previously reproduced on main; they are not waived. No authority implementation changed.

Next precise task: add and run synthetic native quota and missing/corrupt receipt acceptance, retaining HOLD and all existing safeguards; then cover version/build mixing, cache, abrupt interruption and a genuine historical deployed client. Separately trace protected routes and establish reviewed origin-transfer provenance, authenticated acceptance and a cutover/rollback plan. A frozen document is not a suspended OS process, the controlled abort is not quota or crash, and separate-origin inspection still reports transfer-unverified. No activation is authorized.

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

No claim of actual suspended OS process, quota exhaustion, abrupt process termination, production build attestation, transfer authorization, authentic player, or cross-origin trust. Controlled abort is not quota. The separate-origin diagnostic currently returns transfer-unverified before reading the database; version-change closure is asserted only on the same-origin path. Extend closure diagnostics before any operational integration. Synthetic old page uses the same legacy storage and revision modules without the new gate; it is a representative older writer, not a complete historical deployed bundle. The new facade still always reports HOLD, including after destination restore.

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

Extend real quota, missing/corrupt receipt, version/build mixing, cache, abrupt interruption and actual historical-client probes. Audit each registered key and indirect caller and test each resulting route against held/active, wrong-owner, stale generation, lost epoch and restart. A separate destination origin is a proposed fence only. Establish reviewed transfer authority/provenance, authenticated acceptance and explicit cutover/rollback plan before activation. Keep main, independent PR #60/#61 and other project subtrees unchanged.
