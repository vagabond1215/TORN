# Bounded multi-consumable advisory suffix — 17 December 2026

**Dormant first slice; release HOLD.** Parent 7f663c2c5b6f06748b0760e285a5825ddd00b5f2; main-site persistence branch, docs/ only.

## Boundary

Optional `advisory` on an explicit resource-backed scheduler review retains 1–8 future single-item intents with exact type, UTC epoch-ms time and quantity 1, within 24 hours of review. The existing executable head plus gym-only remaining actions are unchanged. No additional inventory, points, item identity, Energy, Happiness, stat gain, cost, purchase, or consumption claim is inferred. These are conditional intents, not a feasibility or authorization assertion. No advisory at held release; a separately reviewed resource head is required.

The validator rejects unordered or overlapping times, unknown kinds, extra fields, multi-item quantities, known deadline/war conflicts, repeated UTC refill, and conservative drug/booster cooldown conflicts. Earliest future intent is after the current review expiry plus projected gym tail duration; future drug clearance and full booster upper bounds are intentionally conservative. Review history stores intent rows; historical validation replays the same checks. Confirmations and retirement retain existing action evidence and spend semantics. No promotion, automatic execution, or future stock assumption. A new review can replace the future intent; it never inherits authority. This is a narrow first slice, not full multi-consumable simulation, cumulative inventory budgeting or production integration.

## Validation

Three modified JS/CJS files parsed. 1242 adapted assertions in the actual account-training-lifecycle fixture with deterministic synthetic digest/revision functions, strict assertion shim and controlled fake database. First run rejected a conflicting future drug clearance as intended; adjusted the test expectation to accept that more specific error, tightened earliest advisory timing and reran. Second run reached the final fixture log but the harness lacked console; supplied a log shim and reran. Native Node v22.16.0 checkout could not resolve github.com; no actual native browser, IndexedDB contention, authenticated sources, full regression or release acceptance. Prior 1,732 adapted count not rerun as a whole. No deployment or activation.

## Next

Trusted resource/policy adapters; review-specific cumulative resource budgets and broader conditional scheduling only with verified evidence. Continue rehab reconciliation and transactional migration gates per current continuation. Release HOLD.
