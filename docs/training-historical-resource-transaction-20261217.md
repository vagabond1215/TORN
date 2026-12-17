# Reviewed historical resource reconciliation — 17 December 2026 (US Eastern)

> **Current checkpoint (17 December 2026):** [Main-site persistence continuation](main-site-persistence-continuation-20261217.md) is authoritative for the active persistence work order. Continue `codex/account-persistence-safety-1216` from its verified remote tip, not main or PR #61. Dormant explicit uncertain retirement implemented; 1,446 adapted assertions, native acceptance pending, release **HOLD**. Historical branch names, instructions and counts below apply only to their dated checkpoints. Do not merge, deploy or activate from this work order.

**HOLD. Dormant implementation candidate.** Canonical repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, scope `docs/`, parent `ae5bb120370dec5687663bf1ba637db707525b84`. Continues [resource scheduler reviews](training-resource-scheduler-transaction-20261216.md), [historical gym checkpoints](training-checkpoint-transaction-20261216.md), [changed-state held reconciliation](training-changed-held-transaction-20261216.md) and the existing lifecycle/retirement boundaries. No production API request, polling, UI activation, migration, deployment, actual game action, purchase or account data changed.

## Implemented boundary

- New narrow `recoverTrainingResource` operation uses the same explicit approval, exact context, owner/epoch, journal hold and generation/full-record CAS boundary. Decision: `{kind:"recoverResource",started,index,action,at,reason,attestedExactAction:true,attestedNoOtherActions:true,sample,post}`. Only an active attributed transactional session at the exact remaining action with a persisted latest resource-backed scheduler review is eligible. No generic historical write, held release, legacy fallback, or unresolved independent observation baseline. The review attests that exactly the reviewed single action occurred after the saved notBefore and no other actions intervened. This is evidence-based accounting, not new authorization or authentication of the player's actions.
- The persisted scheduler observation and owned-item/points resource evidence are the exact before context. Post resource envelope: `{playerId,source:"API",kind,at,item,points}`. Item `{id,name,category,owned}` must match the reviewed catalog identity/category and exact decrement of one; refill uses null item and exact 30-point decrease. Require owner and kind match, positive source timestamps after prior evidence and saved floor, and coherence of all post channels with the resource timestamp within five seconds. Reuse existing observation validator for bars/cooldowns/stat/refill state. Post sample/resource must be no older than 120 seconds at review and commit; review at or after all post timestamps, same UTC day as before sample, at most 30 minutes from before to latest post observation. Freshness is enforced by commit-time recheck as well as initial preparation. Resource/source labels and quantities are supplied evidence, not independently authenticated inventory, points or API responses. Trusted adapter must verify uncached/nonerrored, owner/lease, complete sources and identity.
- For the first bounded historical slice require exact modeled Energy/Happiness, unchanged selected stat, cap/maxHappy, unrelated cooldown decay within 10 seconds and unchanged refill state except the explicit refill transition. Xanax/Ecstasy require positive compatible drug cooldown, conservative upper bound and lower bound allowing time elapsed and modeled duration variance; candy/DVD require positive booster cooldown and absolute end within interval compatible with the reviewed unit. Refill requires false-to-true and exact cap/points delta. Reject conflicting effects, mixed/extra actions, changed resource ID or quantity, ambiguous evidence and time/owner mismatch. Deliberately no allowance for natural regeneration, Happiness resets, other activity, purchases/trades or uncertain resource counts; genuine but ambiguous actions may fail the exact matcher. This is heuristic support plus explicit attestation, not proof of execution, quantity, or actual expenditure.
- Original scheduler lease expiry is not extended. Historical accounting may occur after that lease, but the evidence cannot show exact execution time or prove execution during the lease. The latest post channel must precede retained deadline and permit conservative drug clearance where applicable. Review itself may be after deadline for earlier compatible evidence. Never reopens a deadline or authorizes a subsequent action. Existing ordinary confirmation still rejects expired scheduler review.
- Record `observedConfirmations[i]={baseline,after,estimatedCost:null,historical:{at,earliest,reason,attestedExactAction:true,attestedNoOtherActions:true,post,actualQuantities:null}}`. `completed[i]=null`, `recovered[i]=true`; no invented event timestamp, actual quantity, receipt, cost, refund or payment. Earliest is exact reviewed notBefore, latest evidence from the post channels, review timestamp is the monotonic high-water for subsequent activity. Preserve original actions and review evidence, confirmedSpend and cycle reserve unchanged, no ledger mutation. Same-day refill uses post day; existing prior history/ledger checks apply. Preserve max of retained, observed and conservative projected cooldown bounds (anchored conservatively at review time). Next action notBefore respects prior floor, review time and remaining offset. No future action without its own fresh scheduler review; retirement remains available.
- Historical validator reconstructs the exact matching scheduler review at that index, requires exact baseline and resource evidence, rechecks matcher, dates, bounds, deadline, observed/manual/checkpoint partition, owner, monotonic review history and one-use review. Malformed evidence fails closed. Subsequent replans and retirement preserve original review and historical evidence. Preflight minimum archive bytes and existing section/manifest/lineage limits; no deletion or pruning. Interrupted/held/epoch/stale/controlled quota cases leave prior reviewed record unchanged.
- Scope deliberately excludes multi-consumable or mixed historical prefixes, longer disconnected windows, uncertain legacy progress, missing persisted before evidence, new paid reviews of held-origin sessions, and actual cost or receipt attribution. A rejected review does not persist the rejected post sample or automatically retire; preserve existing record for explicit later review. A user can falsely attest; no validator can establish real history solely from submitted snapshots. Unresolved ambiguity remains a release gate.

## Validation

Direct native checkout attempted in this turn with Node v22.16.0: `git ls-remote https://github.com/vagabond1215/TORN.git refs/heads/codex/account-persistence-safety-1216` failed with "Could not resolve host: github.com". Exact staged code fetched via authenticated connector. Five changed JS/CJS files compiled in V8 Function. Nine actual fixture bodies passed in adapted strict assertion/fs harness with deterministic digest/random substitutes where needed; controlled callbacks are not actual browser contention.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 861 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 1326 |

202 additional assertions include all five action types using controlled-clock post observations after original scheduler expiry, refusal of ordinary confirmation, exact retained evidence/unknown event time/quantity/cost, owner/identity/stock/points/cooldown/stat/refill conflicts, source/time/freshness/interval checks, malformed historical proof, deadline-crossing rejection and post-deadline accounting of earlier evidence, later gym review and retirement, controlled hold/epoch/quota/stale replay. No prior assertions removed. Native `--historical-resources` mode adds a synthetic short-window candy post pair, ambiguous quantity rejection, competing reviews, hold/epoch/close, reopen, fresh gym review and retirement. It does not test expired lease natively; long-gap and other resource types currently adapted only. Native probe compiled, not executed.

## Native acceptance (not executed)

```sh
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --historical-resources 10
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

## Next bounded work

Explicit unresolved historical review: persist a bounded, owner-bound account/evidence review without advancing the confirmed prefix, clearing the original evidence, inventing costs or permitting runnable progression. Support reviewed retirement or separate later resolution, with exact preservation of ambiguity through archive. Extend mixed/historical and held-origin resource eligibility only once provenance and cooldown semantics are established. Then rehab early-return, portable lineage-aware backups, durable migration authority, old-client isolation, explicit activation/rollback. Native comprehensive acceptance, inherited faction/war failures, legacy storage fork, real UI contention, authenticated account/inventory Restock, trusted source adapter, older/suspended clients and combined #60/#61/persistence remain HOLD.


### Persistent unresolved historical resources · 17 December 2026

See [unresolved resource transaction](training-unresolved-resource-transaction-20261217.md) and [current continuation](main-site-persistence-continuation-20261217.md). Append-only unresolved evidence, exact scheduler linkage, progression hold, retirement and conservative same-day refill attribution; 1,382 adapted assertions, native probe unexecuted. Next: reviewed mixed historical/legacy attribution and explicit resolution without erasing evidence. Production remains HOLD.


### Explicit uncertain historical retirement · 17 December 2026

See [uncertain retirement contract](training-uncertain-retirement-transaction-20261217.md) and [current continuation](main-site-persistence-continuation-20261217.md). Explicit archival disposition preserves exact mixed/legacy evidence without promoting unattributed legacy claims. Conservative reserves, refill and rolling-estimate guards; 1,446 adapted assertions, native probe unexecuted. Next: bounded held-origin resource eligibility. General mixed historical completion inference and live activation remain HOLD.
