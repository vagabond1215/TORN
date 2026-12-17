# Reviewed historical training checkpoint reconciliation — 16 December 2026 (US Eastern)

**HOLD. Dormant implementation only.** Canonical repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, scope `docs/`, parent `59fe22f9edbbf6a46e6caf97131a73e48fe91cb8`. Continues [transactional remaining-plan reconciliation](training-replan-transaction-20261216.md), [observed progression](training-observed-transaction-20261216.md) and prior lifecycle/retirement boundaries. No production writers, gameplay, additional API polling, migration, enrollment, deployment or account data changed.

## Implemented boundary

- New narrow `recoverTrainingCheckpoint` operation uses the existing generation/full-record CAS, exact owner-bound context, recovery journal hold, explicit approval and retained verified connection-epoch guard. Decision is `{kind:"recover",started,index,through,at,reason,attestedPrefix:true,attestedNoOtherActions:true,sample}`. This first bounded path is active transactional sessions only, with a previously persisted observation baseline at the exact next action. Legacy and held sessions, missing baseline, uncertain attestation, stale/repeated generation, mismatched prefix and changed owner/context fail closed.
- Preserve the reviewed original action list. The checkpoint evaluator considers only a consecutive prefix of gym training actions (at most 20) and requires a positive selected-stat gain consistent with the modeled aggregate gain (20% tolerance, minimum 1), plausible net Energy change given a conservative natural-regeneration bound, stable capacity/refill state, decaying drug/booster cooldowns and no material Happiness increase. Reject zero or multiple matches, unsupported actions and longer contiguous gym sequences beyond the bounded scan. It deliberately does NOT infer drugs, candy, DVDs, refills, external happiness, variable batches or mixed consumable prefixes. These matching signatures are heuristic evidence, not proof of actions, quantities, game eligibility or costs. Require separate explicit attestation of the reviewed prefix and absence of other intervening activity; do not advance uncertain prefixes based solely on matching samples.
- Sample shape, owner/stat binding and five-second coherence retain the existing observation contract. Same-day interval, at most six hours from earliest baseline channel to latest post channel, and strictly disjoint channel times. Post sample must be within 120 seconds of review/commit, review must follow the last evidence, replan and baseline and not predate post evidence. Post sample must precede any retained deadline; review itself may occur afterward. The original baseline may be older than the short individual-action observation window; it must already be durable, not constructed after the fact. No additional requests are made, and production API provenance is not implemented. The source label does not authenticate origin.
- `checkpointConfirmations` retains up to 12 groups with exact baseline/after samples, reviewed index interval, review time and reason, attestations, `actualQuantities:null`, `estimatedCost:null`. Each covered action has `completed[i]=null` and the existing V1 recovered flag. The original actions describe planned quantities, not measured quantities. `lastConfirmed` becomes review time as evidence high-water only, not actual completion. Validate a strict three-way partition of manual, observed and checkpoint indices; no duplicate provenance or sample reuse. Prior evidence is immutable. Reconstruct historical matching scope through subsequent reviewed suffix changes; never revalidate an old match against only the new remaining plan.
- Advance the whole reviewed prefix in one revision/generation, retain the conservative maximum of saved and newly sampled cooldown bounds, retain remaining wait and rebase next offset on review time; clear current baseline only when preserved inside committed group. No inferred exact quantity, timestamp, purchase, expenditure, refund or separate receipt. Confirmed estimate sum and both ledgers stay byte-for-byte unchanged. Retirement preserves exact checkpoint evidence and unknown completion timestamps and uses the existing conservative cycle estimate; any reserve is a modeled budget estimate, not a recovered purchase. No unrelated record, revision or calendar lineage change. Archive minimum byte capacity and group caps fail closed without pruning.
- Existing model projections are retained as original plan projections, not refreshed or validated actual results; a future UI must distinguish them from historical evidence. The existing automatic legacy checkpoint detector is unchanged. No production wiring or claim of independently authenticated samples. No historical fallback for a missing baseline or ambiguous/unattested/mixed paid prefix is introduced.

## Validation

Actual direct native checkout reattempt: Node v22.16.0 available; `git ls-remote` failed because github.com could not be resolved. Exact source fetched through authenticated GitHub connector. Five changed JS/CJS files compiled with V8 Function. Nine actual fixture bodies passed in adapted strict assertion/fs harness with deterministic crypto substitutes where required; controlled transaction callbacks are not native browser IDB.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 286 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 751 |

Added 55 assertions for reviewed multi-action checkpoint, unknown times/quantity/cost, retained mixed prefix, immutable original action list, owner/hold/epoch/approval, unmatched and ambiguous prefixes, missing baseline, long-gap pure matcher and six-hour limit, malformed/tampered evidence, subsequent replan and confirmation, exact retirement proof, controlled quota/hold abort and stale replay. No existing assertions removed. Long-gap check is a pure matcher test; native checkpoint mode uses short synthetic intervals, not a real suspended browser or actual API.

## Native acceptance (not executed)

```sh
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --checkpoint 10
node docs/tests/manual/account-training-retirement-tabs.cjs --checkpoint 100
node docs/tests/manual/account-training-retirement-tabs.cjs --replan 100
node docs/tests/manual/account-training-retirement-tabs.cjs --observed 100
node docs/tests/manual/account-training-retirement-tabs.cjs --lifecycle 100
node docs/tests/manual/account-training-retirement-tabs.cjs 100
node docs/tests/manual/account-training-retirement-tabs.cjs --quota
```

New native mode uses disposable synthetic sessions in separate same-origin pages: create, manual action, persisted baseline, reopen, competing checkpoint reviews, hold/epoch/close interruption, stale replay, exact grouped evidence and retirement. Existing modes remain. Native quota remains retirement-specific; checkpoint quota simulated. Add native delayed/suspended-client and mixed provenance tests in comprehensive acceptance. No native or authenticated run is claimed.

## Remaining work

Next: reviewed held-session recovery with exact original stage envelope and owner-bound evidence, no silent runnable activation; design compatible handling of legacy unattributed prefixes, unknown times and uncertain quantities. Gym-only checkpoint is not full historical reconciliation. Mixed/paid or ambiguous history, missing baselines, variable batches and actual receipt attribution need separate reviewed evidence paths. Then fresh scheduler/deadline reconciliation, rehab early-return, portable lineage-aware backup/recovery, durable migration, older-client isolation and explicit activation/rollback. Full native and authenticated acceptance, inherited faction/war failures, legacy storage fork, real UI contention, older/suspended clients, account/inventory Restock and combined #60/#61/persistence acceptance remain HOLD gates. Expanded schema/byte capacity and compatibility remain unresolved; never strip evidence to permit old-client use.


### Reviewed held-session recovery · 16 December 2026

See [reviewed held training-session recovery](training-held-recovery-transaction-20261216.md) for the dormant explicit unchanged-state release, exact original stage envelope, untouched legacy versus attributed typed evidence, fresh owner-bound state compatibility, 816 adapted assertions and unexecuted native held-recovery mode. Changed-state held sessions, unattributed legacy progress, repeated restoration and scheduler/deadline reconciliation remain pending. All production activation and independent PR gates remain HOLD.
