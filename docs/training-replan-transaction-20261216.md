# Transactional remaining-plan reconciliation — 16 December 2026 (US Eastern)

**HOLD. Dormant implementation candidate only.** Canonical repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, scope `docs/`, parent `6e6b160dc605c0fec288c12f2350698a339c0358`. Continues [observed progression](training-observed-transaction-20261216.md), [manual lifecycle](training-lifecycle-transaction-20261216.md) and [atomic retirement](training-retirement-transaction-20261216.md). No production UI writer, migration, enrollment, deployment, gameplay, account data or API polling changed.

## Implemented boundary

- `replanTraining` uses the existing narrow generation/full-record compare-and-swap with explicit approval, exact owner/epoch-bound context and recovery journal hold checks. Decision: `{kind:"replan",started,index,at,reason,attestedNoAdditionalActions:true,remaining,deadline,cycleSpend}`. The original session must be an active transactional session with a remaining suffix. No caller-supplied after-record or general writer. Review must be no more than five minutes old, not future, and strictly later than the last confirmation evidence, earlier review and any retained baseline. Stale generation, held sessions and changed context fail closed.
- Only the remaining suffix can change. All existing confirmed actions, completion maps, manual/observed evidence, cycle identity, selected stat, label/source, gym, timing model, budget settings, cooldown and refill state remain unchanged. New suffix uses original session-relative action offsets and existing structural validation, including ordered actions and compatible template. Cannot remove all remaining actions through replan; use reviewed retirement. No changes to completed actions or inferred completion. No strategy/gym/stat/timing switch, historical recovery or quantity-unverified consumption settlement yet.
- An expired or ambiguous baseline may be released only with explicit reviewed attestation that no additional action occurred. Retain its exact evidence in the review log, including for baseline-only release. Attestation is not independently verified game activity; if uncertain, do not use this path to erase ambiguity. A released sample cannot be reused: subsequent confirmations/baselines must follow the latest review high-water. No automatic refresh or replacement. A true no-op without a baseline is rejected.
- `planChanges` retains up to 12 ordered review records with index, actual review timestamp, reason, attestation, prior suffix, normalized optional deadline/sequence, prior cycle estimate/projections/notBefore, revised suffix/deadline/estimate/notBefore and original baseline. Reverse validation reconstructs earlier plan content, enforces monotonic reviews and evidence order, matches suffix and metadata chain, rejects tampered/incompatible structure, and prevents later review from rewriting confirmed prefix. Optional absent deadline/sequence normalize to null; not a byte-identical snapshot of the whole original account. Registry revision manifest retains its ordinary lineage. Exact old suffix and baseline bytes are retained as parsed JSON data; original portable backup bytes are not reconstructed.
- Preserve retained notBefore and use the later of its value, review+1 ms and revised first planned offset. A known deadline cannot be extended or removed by this path; an expired known deadline requires separate policy reconciliation/retirement. Check rebased remaining action ends against a retained/new deadline; this is not live war/scheduler or game eligibility validation. Old projected period gains/value/energy/costs are invalidated, not presented as current projections; original values and sequence retained in review history.
- The revised cycle estimate cannot reduce a known earlier reserve; retain the larger known estimate, or null if both unknown. This may over-reserve after removing paid actions, deliberately not an assumed refund or actual purchase. Confirmed estimate sum remains unchanged. No independent receipt/ledger modification. Existing retirement uses the conservative whole-cycle estimate and archives the exact current session including the replan history. Prior history, ledger, unrelated revisions and calendar lineage remain exact. Archive capacity minimum preflight and 12-review cap fail closed, never prune. Exact future retirement byte capacity is not guaranteed.

## Validation

Direct checkout reattempt with Node v22.16.0: git ls-remote failed to resolve github.com. Exact staged source read through authenticated connector; six changed JS/CJS files compiled using V8 Function. Nine actual fixture bodies passed using strict-adapted assertions/fs and deterministic digest/random substitutes where required. Controlled callbacks simulate transaction failures, not real browser IndexedDB contention.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 231 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 696 |

New assertions cover retained action and evidence prefix, baseline-only release, stale sample rejection, original/revised suffix chain, projection invalidation, no assumed refund, larger reserve, review approval/hold/epoch, deadline and malformed plan, tampered review log, no-op, exact retirement and controlled quota/stale CAS. Existing assertions preserved. Native probe adds replan mode with separate-tab competing reviewed replans, interruption, reopen, exact evidence and final retirement. No native or authenticated results claimed.

## Native acceptance (not executed)

```sh
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --replan 10
node docs/tests/manual/account-training-retirement-tabs.cjs --replan 100
node docs/tests/manual/account-training-retirement-tabs.cjs --observed 100
node docs/tests/manual/account-training-retirement-tabs.cjs --lifecycle 100
node docs/tests/manual/account-training-retirement-tabs.cjs 100
node docs/tests/manual/account-training-retirement-tabs.cjs --quota
```

## Next bounded work

Reviewed historical checkpoint reconciliation, retaining exact original evidence and explicitly unknown event times and consumption quantities. Never equate a heuristic checkpoint with proof of individual actions. Design a separate reviewed provenance for recovered prefixes (including legacy held review), no invented timestamps/charges, no automatic settlement of unverified Max Candy, retain uncertainty and no additional game actions. Then held-session recovery, fresh scheduler/deadline replan and early-return rehab, portable lineage-aware backup/recovery, durable migration and older-client isolation. Activation and rollback separately approved. Full native acceptance, inherited four faction/war failures, legacy cross-tab storage fork, authenticated account/inventory Restock, actual UI contention, older/suspended clients and combined #60/#61/persistence acceptance remain HOLD gates. No independent branch changes.


### Reviewed historical checkpoint reconciliation · 16 December 2026

See [reviewed historical checkpoint reconciliation](training-checkpoint-transaction-20261216.md) for the dormant gym-only grouped recovery boundary, explicit unknown event times/quantities/cost, historical scope preservation across replan, 751 adapted assertions and unexecuted native checkpoint mode. Missing baseline, mixed/paid or ambiguous prefixes and held-session recovery remain pending. All production activation and independent PR gates remain HOLD.
