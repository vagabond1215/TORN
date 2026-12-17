# Transactional observed training progression — 16 December 2026 (US Eastern)

**HOLD. Dormant implementation candidate.** Canonical repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, docs only, parent `e7a4c03034b80cd2b2ca55b355b23960eb8dc98d`. Continues [manual lifecycle](training-lifecycle-transaction-20261216.md) and [retirement](training-retirement-transaction-20261216.md). No production writer, live account, API polling, gameplay, deployment, enrollment or migration changed.

## Reviewed boundary

- `account-transaction-store.js` exposes `armTrainingObservation` and `confirmObservedTrainingAction` through the same narrow generation/full-record CAS and exact context/epoch/hold guards as the prior manual lifecycle. No general writer or arbitrary after-state.
- The reviewed context remains exactly `{playerId,record,journalPending:false,decision}`. Baseline decision is `{kind:"baseline",started,index,action,sample}`; observation decision is `{kind:"observe",started,index,action,sample,estimatedCost}`. The action must equal the exact next reviewed action. Sample envelope is `{playerId,source:"API",statKey,sample}` with the existing watch sample fields. Only a future trusted adapter with genuine verified owner/epoch, uncached API provenance, no bridge substitution, and current scheduler policy may construct this context for production. A caller-provided source label is not authentication. No such production adapter is implemented here.
- Persist the baseline before confirmation in its own revision/generation, reject replacement and keep it on unmatched/ambiguous evidence. Both samples must have all four channel timestamps (bars, cooldowns, selected stat, refill), a coherent five-second window and valid values, all on the same UTC day. Baseline and post sample each must be within 120 seconds at their respective review/commit; the entire pair must span at most 180 seconds and every post channel must be strictly after every baseline channel. Baseline must follow the previous evidence high-water mark and respect notBefore; no cross-deadline or cross-midnight confirmation. These conservative limits intentionally reject many valid observations; they do not justify extra polling.
- Use a narrower subset of existing `detectWatchedAction` policy in training-recovery.js. Check singleton drug/refill, matching Energy/Happiness and cooldown change, coherent refill flag transitions, exact gym Energy delta and positive selected stat gain, and quiet unrelated channels. Fixed candy/DVD quantity requires both Happiness and cooldown signals and non-overlapping adjacent quantity tolerance. External happiness and unverified Max Candy never inferred; insufficient, split, overlapping, long-window, inconsistent or ambiguous observations require manual review. No observation is proof of actual event identity or exact quantity/consumption; other in-game changes can mimic signatures. Keep existing production detector unchanged.
- `observedConfirmations` map preserves exact baseline/after evidence and known or null estimate per action. `completed[i]` stays null; `recovered[i]=true` is the existing V1 unknown-time compatibility flag, not a claim of historical checkpoint recovery. `lastConfirmed` is the latest channel timestamp (evidence high-water, not actual event time). Validate exact disjoint partition between manual and observed prefix, unknown timestamp flags, chronological ordering, owner/stat binding, evidence matching, aggregate confirmedSpend and daily refill evidence. Do not fabricate timestamps. Legacy sessions remain readable; no progression of unreviewed legacy recovered prefixes.
- Manual fallback must occur after a stored baseline and retains that baseline in the manual evidence entry, explicitly not a successful observation. Neither mode can rewrite an earlier evidence entry; samples cannot be reused to advance a later action. Cooldowns from matching post sample and remaining notBefore are updated in the same atomic transition. No watch/checkpoint is invented.
- Known estimates accumulate once per confirmed prefix entry, null remains unknown. No independent rolling estimate or actual-spend write while a session is active. Enforce chronological separation from retained history/receipts and UTC-day refill conflicts across mixed prefixes. Retirement retains exact evidence bytes and reconciles one conservative whole-cycle estimate. For observed refill, use the actual bounded same-day observation interval for attribution rather than treating unknown completion as the entire cycle. Legacy unknown refill day and unattributed prior cycle receipt remain conservative holds. Old portable archives and existing ordinary writers preserve their prior restrictions.
- All other revisions, records and calendar lineage remain unchanged. Recheck review and hold/epoch before and after put, resolve committed only after complete; stale results never blindly replay. Baseline and observation cannot be persisted by ordinary writers.

## Validation

Native checkout reattempt: Node v22.16.0 available; git ls-remote failed to resolve github.com. Exact staged source fetched through authenticated GitHub connector. Seven changed JS/CJS files compiled with V8 Function. Nine actual fixture bodies passed using strict-adapted assertions/fs and deterministic digest/random substitutes where applicable; simulated request callbacks are not real native IDB.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 170 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 635 |

New assertions include baseline required/preserved, owner/cache-labelled and channel-skew rejection, stale/duplicate samples, mixed manual/observed ordering in both directions, exact unknown event time, evidence tamper and double attribution refusal, manual fallback evidence retention, gym Energy matching, ambiguous candy quantities, unsupported external happiness, same-day refill duplicate refusal across modes, cross-midnight/long interval, retirement proof and controlled hold/quota/stale CAS. Prior assertions retained.

Native acceptance commands (not executed):

```sh
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --observed 10
node docs/tests/manual/account-training-retirement-tabs.cjs --observed 100
node docs/tests/manual/account-training-retirement-tabs.cjs --lifecycle 100
node docs/tests/manual/account-training-retirement-tabs.cjs 100
node docs/tests/manual/account-training-retirement-tabs.cjs --quota
```

New observed mode uses synthetic samples (not actual API) and disposable same-origin pages to test competing baseline and observation writes, mixed manual/observed prefix, persistent baseline across reopen, hold/epoch/close interruption, stale replay and atomic retirement. Prior modes retained. Native quota stage remains retirement-specific; observed quota simulated. No authenticated or native results claimed for this commit.

## Next bounded work

Reviewed generation-bound remaining-plan/reconciliation path: allow explicitly reviewed release/replacement of expired or ambiguous baselines without discarding evidence, preserve immutable manual/observed prefix and exact historical plan identity, retain uncertainty for recovered checkpoint evidence (not implemented here), distinguish quantity-unverified manual batches and model changes, prevent ledger duplication. Existing checkpoint inference is heuristic and must not become exact proof; don't assign invented action times or costs. Implement reviewed replan and held-session recovery, then rehab early-return, portable lineage-aware backup/recovery, durable migration and old-client isolation, explicit activation and rollback rehearsal. Expanded evidence can exhaust byte limits and older clients won't understand it. Full native/regression, inherited four faction/war failures, legacy storage fork, authenticated account/inventory Restock, actual UI contention, older/suspended tabs and combined integration remain release gates. Never auto-execute game actions or introduce new API polling.


### Reviewed remaining-plan reconciliation · 16 December 2026

See [transactional remaining-plan reconciliation](training-replan-transaction-20261216.md) for dormant reviewed suffix replacement, retained baseline and plan evidence, monotonic review history, conservative expenditure reserve, 696 adapted assertions and unexecuted native replan probe. Historical checkpoint reconciliation and held recovery remain pending. All production activation and independent PR gates remain HOLD.
