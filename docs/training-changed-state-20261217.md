# Narrow changed-state reconciliation — 17 December 2026

**Dormant only; release HOLD.** Parent 6186413d61c03f2f9edf73c4c40ac1738d1b858a; docs/ only.

## Contract

Explicit reconcile:true in reviewed intent derives exact persisted reconciliation {kind:"gym-state",retainedCap,observedCap,refillUsedOutsideSession}. Only an actual changed cap or API-observed used refill not attributed to this session permits this path, gym-only and no advisory/paid head. Fresh exact current bars, stat, cooldown, unchanged gym, all policy and reservation gates still apply. Energy above a lowered cap is not silently truncated; funded gym rows must use actual observed Energy. Original maxEnergy, timing, actions already confirmed, spend and refillDay remain untouched. External observed use is not confirmation, execution or payment; retained scheduler evidence prevents a later false same-day refill flag and blocks same-day refill attribution from archived sessions. Day rollover does not erase historical evidence; it ends the prior day's prohibition, with fresh same-day receipts required. Replayed historical scheduler reviews use only observations earlier than the review at issue. Existing review expiry ends before UTC rollover. The old strict path still requires matching capacity and refill state. No speculative refund or inferred consumption.

New activity deadlines shorten retained deadline; missing or later deadlines cannot automatically extend it. Changed booster capacity/unit effects and gym identity/cost remain fail-closed for affected actions; no rewrite of immutable session timing or historical projections. This is a bounded first slice, not general changed-state paid recovery or production activation. No new request, migration, UI or game action. Native/authenticated host and older-client isolation remain blockers.

## Validation

3343 adapted assertions across guarded review (3135) and evidence adapter (208), four changed JS/CJS syntax parses. Actual test bodies with strict assertion/filesystem shim, deterministic digest/revision substitutes and controlled database callbacks. Repeated source qualification checks contribute to assertion count. No native Node/browser, real IndexedDB contention, authenticated API or full regression. Inherited checkout DNS blocker. Native: node docs/tests/training-guarded-review.test.cjs; node docs/tests/training-evidence-adapter.test.cjs; node docs/tests/account-training-lifecycle.test.cjs; node docs/run-regression.cjs.

## Next

Extend replay-safe changed-state handling for booster capacity/unit timing and gym identity/cost, explicit deadline release authority, then rehabilitation early-return transactional reconciliation. Native and authenticated acceptance still required. No deployment or activation.
