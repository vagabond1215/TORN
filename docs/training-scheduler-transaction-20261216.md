# Reviewed scheduler/deadline reconciliation — 16 December 2026 (US Eastern)

**HOLD. Dormant implementation candidate.** Canonical repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, scope `docs/`, parent `aef99e13b9e66a10f19c9543ebc4c7c6d617ed93`. Continues [held recovery](training-held-recovery-transaction-20261216.md), [remaining-plan reconciliation](training-replan-transaction-20261216.md), [checkpoint recovery](training-checkpoint-transaction-20261216.md) and prior lifecycle/retirement. No live UI writer, API request/polling, account data, migration, enrollment, deployment or gameplay changed.

## Implemented boundary

- New narrow `reviewTrainingSchedule` operation uses exact owner/generation/full-record CAS, live review context, explicit approval, recovery journal hold, and verified epoch guard. Decision `{kind:"schedule",started,index,at,reason,attestedNoAdditionalActions:true,remaining,cycleSpend,sample,policy}`. Active transactional sessions with no unresolved baseline only. No held/legacy release, automatic completion or general writer. Earlier dormant modes retain compatibility until a session uses the new scheduler boundary.
- The sample uses the existing typed coherent owner/stat-bound observation. Policy is `{playerId,source:"API",sources,homeReady:true,racingIdle:true,war,reservations}`; exact source timestamp keys profile/travel/races/factionWars/gym/education/icons, all positive and within 120 seconds of review. War is explicit null or `{start,end}` with null end allowed; external blocking reservations are bounded unique `{id,kind,start,end}` intervals. Adapter must verify actual account and epoch, uncached/non-errored sources, bridge exclusion, complete current status/war/eligibility and blocking reservations, and verify current policy has not changed at commit. Typed timestamp/boolean/source labels do NOT establish any of those facts. No production adapter, authenticated evidence or new polling introduced. In particular racing API display events are informational in the existing scheduler; an adapter must establish personal racing state, not assume every open race is blocking.
- Bind exact authoritative calendar-events, war-settings and manual-war raw values from the reviewed record, not caller-supplied replacements. Deletion/protected-section holds fail closed. Earliest current/future blocking reservation from retained calendar and external reviewed reservations sets the deadline. Include all unended calendar war windows and supplied ranked war, derive stacking cutoff with existing four-dose formula (420 + adjustment minutes each, plus lead; legacy unversioned two-minute lead normalized to 120). Known war constraints apply even if the saved UI hides war advice. Unknown-end legacy manual war remains conservative unless a matching completed calendar interval exists. No seven-day truncation: active constraints reject; future constraints tighten. These are deliberately stricter policies than existing activity display; not a replacement for the full live scheduler.
- First bounded slice is gym-only suffixes: no drugs, boosters, candy, DVD, refill or external happiness. Exact first-state compatibility with fresh Energy, cap, Happiness, selected stat, cooldowns and retained refill day. Every gym row must consume a valid gym-cost multiple, preserve Energy/stat continuity and fit the observed Energy without credit for future regeneration. Retain original gym/timing/stat/settings, confirmed prefix, cooldown/refill restrictions, conservative cycle reserve, and rebase no earlier than saved floor, review+1 ms and original first offset. Rebased action ends must precede the earliest retained/new deadline; no later or removed prior known deadline. Existing cooldowns are not shortened; this path does not authorize consumable use. Current plan projections are invalidated and archived through the existing replan mechanism.
- Store exact policy, sample and authoritative raw sections in optional `scheduler` evidence on each `planChanges` entry. Reverse reconstruction validates historical deadline, suffix compatibility, evidence chronology and per-index review. A fresh review may retain the same suffix/deadline; no-op allowed only when new scheduler evidence is retained. Existing 12-review cap and minimum archive byte preflight apply; no pruning. Unrelated records, revision entries and calendar lineage unchanged; no ledger writes or inferred expenses. Retirement retains the complete review chain and existing conservative cycle reserve.
- Once scheduler-bound, only a new scheduler review, exact next manual confirmation, or existing retirement is allowed; ordinary replan/baseline/observe/historical recover/resume cannot bypass. Confirmation must be after its review and at/after notBefore, strictly before retained deadline and within the earliest sample/source timestamp + 120 seconds, capped at the same UTC day's end, including commit-time recheck. Review must match current index; advancement consumes it. Next index requires fresh review even if previous review is still fresh. No action execution or automated checking; this is a dormant accounting transition with user attestation, not proof of actual game action or safety. New source changes between review and confirmation are not independently discovered by this module; future trusted adapter/guard must enforce them. No global scheduler gating of earlier dormant paths or production UI.
- Missing/changed evidence, current blocking activity, deadline conflict, unsupported suffix, insufficient Energy, unknown state, stale context, hold/epoch, quota/interruption or competing stale generation fail closed. Existing deadline may not be extended even if calendar reservation is removed or war is postponed. Expired/moved deadlines and changed-state held release need separate reviewed policy and evidence path; reviewed retirement remains available. Paid/mixed historical ambiguity, real inventory/points, drug clearance and rolling attribution remain separate work.

## Validation

Native checkout reattempt: Node v22.16.0 available; `git ls-remote` failed with "Could not resolve host: github.com". Exact staged code fetched through authenticated connector. Five changed JS/CJS files compiled in V8 Function. Nine actual fixture bodies passed adapted strict assertion/fs harness with deterministic digest/random substitutes where needed; simulated callbacks do not establish native IDB behavior.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 410 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 875 |

59 additional assertions cover calendar and war cutoff, external race reservation, blocked statuses, stale/mismatched source envelope, conflicting state, insufficient Energy, invalid suffix, deadline and deletion hold, ownership/approval/epoch, exact evidence, bypass refusal, new review per action, retained deadline, retirement and controlled hold/quota/stale CAS. No prior assertions removed. Native scheduler mode stages two reviewed gym actions, competing decisions, hold/epoch/close interruption, reopen, no replay of consumed review, deadline retention and retirement. Native probe has not run, uses synthetic evidence, not actual API/production account.

## Native acceptance (not executed)

```sh
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --scheduler 10
node docs/tests/manual/account-training-retirement-tabs.cjs --scheduler 100
node docs/tests/manual/account-training-retirement-tabs.cjs --held-recovery 100
node docs/tests/manual/account-training-retirement-tabs.cjs --checkpoint 100
node docs/tests/manual/account-training-retirement-tabs.cjs --replan 100
node docs/tests/manual/account-training-retirement-tabs.cjs --observed 100
node docs/tests/manual/account-training-retirement-tabs.cjs --lifecycle 100
node docs/tests/manual/account-training-retirement-tabs.cjs 100
node docs/tests/manual/account-training-retirement-tabs.cjs --quota
```

## Next bounded work

Changed-state held reconciliation: preserve exact origin and prior confirmation evidence, explicit review of remaining suffix using fresh scheduler/state inputs, no fabricated history and no implicit runnable release. Reconcile moved or expired deadlines only under explicit separate policy with retained prior restrictions/evidence; never revive simply by deleting a constraint. Extend scheduler eligibility to mixed/paid actions only with trusted source adapter, actual inventory and points, cooldown and refill rules, and conservative resource modeling; historical consumable/ambiguous prefix and legacy unattributed evidence require separate review. Then rehab early-return, portable lineage-aware backup/recovery, durable migration, old-client isolation and explicit activation/rollback. Native comprehensive acceptance, inherited faction/war failures, legacy storage fork, real UI contention, account/inventory Restock, authenticated source adapter, older/suspended clients and combined #60/#61/persistence remain HOLD gates. Evidence size and 12-review cap limit long sessions; no production enablement.


### Reviewed changed-state held reconciliation · 16 December 2026

See [reviewed changed-state held reconciliation](training-changed-held-transaction-20261216.md) for the dormant single atomic held release and fresh gym-only scheduler replan, exact stage and prior evidence preservation, unchanged deadline/reserve restrictions, 961 adapted assertions and unexecuted native changed-held probe. Mixed/paid scheduler eligibility, uncertain historical attribution, changed capacity/refill and moved/expired deadline policy remain pending. All production activation and independent PR gates remain HOLD.
