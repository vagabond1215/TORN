# Durable personal Log: production acceptance gate

Scope: `vagabond1215/TORN`, `docs/` Guide only. Baseline `0a56f13993d57f8c9298394b6cfa298ce04dcffe`. The isolated durable modules are not loaded by production index. This is an executable acceptance work order, not a claim of live acceptance.

## Architecture and current boundaries

| Layer | Implementation | Invariant |
| --- | --- | --- |
| Decoder | log-records.js | Own verified player; stable source ID; bounded allowlist; no response URL or credential retention |
| Checkpoint | log-coverage.js | Exact cursor, previous head anchor, bounded cursor chain; missing anchor and cyclic continuation become explicit gaps |
| Store | log-archive.js | Owner/source/key isolation; records and checkpoint commit together; generation and revision compare-and-swap; combined 20,000 rows / 32 MiB estimate; stop, never silently evict |
| Collector | log-collector.js | Existing shared idle API slot; connection and visibility guard; no separate timer |
| Consent | log-session.js | Explicit reviewed start; identity-only verification before start; no automatic restart from persisted consent |
| Snapshot | log-export-preview.js, log-durable-view.js | Exact reviewed combined source state; owner, source identity, counts; read-only, no cross-source dedup or financial authority |

The live log-guide.js still uses an in-memory capped worker (2,000 rows), which may start on connection; it is not the durable archive. Loading the staged collector alongside this worker is prohibited. A verified same-origin API lease is not proof of trustworthy Companion transport or continuous event coverage. The native report `native-validation-2026-11-27.md` records earlier synthetic IndexedDB, quota and concurrent-tab evidence; it does not establish authenticated current acceptance.

## Gate A: isolated fixtures

Run in a permitted checkout of this exact repository with current main, recording commit, Node/browser versions, exact command, results and deviations. Use synthetic data and disposable database names only.
- Run `node docs/tests/log-durable-view.test.cjs`, `log-records.test.cjs`, `log-coverage.test.cjs`, `log-archive.test.cjs`, `log-collector.test.cjs`, and `log-session.test.cjs` under `docs/tests/`.
- Serve `docs/tests/log-archive.browser.html` and `docs/tests/log-collector.browser.html` on a permitted local origin. Record actual IndexedDB transaction completions, not just DOM or syntax checks.
- Verify exact inspected metadata, one-time approval, altered/obsolete/foreign review refusal, per-source counts, duplicate identity rejection, retained previous snapshot on failure, filtering and >2,000 rows. Recheck epoch, visibility, same-player reconnect and stale snapshot before consumers use it.
- Two independent tabs: same ticket competing commit; pause against in-flight commit; purge against stale ticket; source review change between inspect and approval; reload checkpoint and consent without auto-start. Native quota or controlled transaction abort must preserve prior committed data and checkpoint; do not delete existing real user data. Verify cap stops rather than truncates.

## Gate B: reviewed production integration design

Before adding scripts to index, explicitly decide how the legacy worker is stopped and how the durable session becomes the sole idle Log worker. Use existing coordinator only; no overlapping timers or automatic fallback. Review account-bound inspect/start, pause, cancellation, and export controls. The staged session exposes separate inspectPurge() and purge(reviewed,true), binding the exact combined source review to a verified connection and comparing both states in the same IndexedDB delete transaction. Only API rows are removed; Companion and other owners remain untouched. Start consumes a lease-bound inspect() review. Pause cancels pending approvals and invalidates generation without deleting records. Lower-level unreviewed purge primitives remain isolated fixture tools, not approved for production UI. Native acceptance remains mandatory. Companion import, trusted producer acknowledgment and eviction remain separate approval gates; do not release producer data. Sign-out, visibility, owner/epoch change and cross-tab generation change must invalidate pending operations. Distinguish storage failure, quota, blocked continuation and unverified identity.

## Gate C: authenticated acceptance (explicit user-approved session)

No credentials in fixture, commit, console output, screenshot or handoff. Use a user-authorized own-account connection. Verify actual payload envelope, record ID, timestamp, documented pagination metadata and permission errors; record redacted shape only. Review rate budget/cooldown, exact cursor progression, head overlap, catchup gap, idle priority, disconnected/hidden states and reload. Show the retained observation as partial/bounded when evidence is incomplete. No unsupported live call if access is unavailable. Confirm the current Guide, existing Crime history and training consumers still behave correctly, without substituting unverified durable data. Do not infer expenses, purchases, or lifetime activity totals. Full browser and optimizer regression remains a separate requirement.

## Exit criteria

All gates must be explicitly recorded as passing before production activation is proposed. No new endpoint, polling, account migration, purge, eviction, import, financial calculation, or index activation is authorized by this document. Current pass: staged viewer pure fixture 51 assertions passed in adapted runtime, browser fixture updated and syntax checked only; native and authenticated evidence pending. If any gate fails, preserve staged status and record the blocker.

2026-12-06: staged session, collector and viewer fixtures passed 42, 47 and 51 assertions respectively in an adapted JS runtime. Native archive fixture extended for exact reviewed purge, stale generation, replay and source isolation; syntax checked only.

### Worker transition contract (staged, 2026-12-06)

`log-worker-switch.js` is not loaded in production. A document starts in legacy mode. Only explicit selection on a visible verified own-account lease can retire it. The dormant `log-guide.js` retirement hook permanently fences the legacy generation, disables both legacy collection controls, retains existing session rows, and awaits the worker's own pending promise without aborting unrelated shared idle work. The selector holds both tick paths during retirement; after a confirmed drain it selects the durable session, which is still inactive until independent reviewed collection consent. Failed, hidden, or epoch-invalidated selection remains paused; no automatic fallback. A new explicit selection may retry after drain. The existing UI interval must eventually dispatch through the selector, not directly call both tick functions. Do not expose legacy collection controls in durable mode. Legacy session rows remain a separately labeled view; do not import or merge them into the durable archive implicitly. Retiring in a new document does not stop an old pre-upgrade tab, so coordinated rollout requires old-tab closure/reload or a shared ownership fence with actual two-tab validation. No current cross-document exclusivity claim.

Native acceptance attempt: Node v22.16.0 and Chromium are installed, but GitHub checkout failed DNS resolution and local HTTP navigation of a harmless fixture probe returned ERR_BLOCKED_BY_ADMINISTRATOR. No attempt to bypass the browser restriction. Native fixtures remain unexecuted here. Adapted source tests: session 42, collector 47, durable viewer 51, worker switch 42 (182 assertions). Worker switch test exercises the actual legacy module with mocked transport and DOM plus selector mode/consent gates, delayed drain, epoch/visibility cancellation and failure. Syntax compiled five modules. Add `node docs/tests/log-worker-switch.test.cjs` to Gate A. Production index still excludes all durable scripts; only dormant legacy hook and its asset version changed. Gate B remains open pending reviewed UI wiring and cross-document ownership strategy; Gate C remains open.

### Cross-document ownership contract (staged, 2026-12-06)
`log-ownership.js` introduces the account-specific exclusive `torn-guide-log-worker:<playerId>` Web Lock, distinct from the short transport lock. No queued takeover, lock stealing, fallback storage or implicit consent. An explicit visible verified lease is required. The callback retains the lock until revocation and registered operation settlement; ticket `isCurrent()` becomes false before drain. Only cooperating documents invoking the same contract are protected. The host must route legacy/durable work and reviews through ownership, propagate the ticket guard to transport and every async publication/transaction, stop/fence workers and reviews on lifecycle loss, drain all pending work, and require explicit reacquisition. This module alone does not enforce those host obligations; do not activate it in production yet. Native Gate A add `node docs/tests/log-ownership.test.cjs` and actual independent-tab cases: same owner competing acquisition; different owner isolation; delayed grant; visibility/reconnect/release during pending work; failure/unavailable locks; crash/reload lock recovery; no auto-start; stale old tab rollout. Confirm no overlapping collection or late publication and no interference with faction transport. 41 adapted-runtime assertions passed with simulated locks; native Web Locks and browser integration are unverified. Gate B remains open.


Pass 17 follow-up: operation tickets now expire upon individual operation settlement, even while document ownership remains held. Regression checks prevent reuse of a completed ticket during a subsequent operation. Adapted-runtime results: ownership 43, worker switch 42, session 42, collector 47, viewer 51 = 225 assertions. No native browser or authenticated testing performed.
