# Replay-safe changed booster capacity and timing — 17 December 2026

**Dormant only; release HOLD.** Parent 14cb3894ccbdd663b8af3dd12be2744533476b39; docs/ only.

## Contract

Explicit reconcile:"booster" derives an exact per-review reconciliation {kind:"booster-state",retainedCap,retainedUnit,observedCap,observedUnit} from the existing normalized owned-item/perk evidence, not caller-selected timing. The retained cap and unit must match immutable session timing, the observed values must match the reviewed resource envelope, and at least one must differ. Supported observed capacity 86400–172800 integer seconds; Candy units 1800/1620/1350/900/810/675 seconds and DVD units 21600/10800, matching the narrow existing normalized company/book combinations. No broadened API shape or supported happiness-effect vocabulary. Compatible Energy capacity, same-day refill evidence, unchanged gym, verified policy, owned/unreserved resource and one booster head with gym-only tail required. No advisory suffix in this path, no combined changed-capacity/refill/booster review, no automatic replan or estimated purchase.

Conservative full-unit eligibility continues to use at least the base 1800/21600 seconds despite discounted projected duration. Existing absolute cooldown bounds cannot be shortened; new confirmation upper bound uses reviewed capacity plus conservative unit, max prior bound. Projection and delayed historical match use the exact reviewed unit and existing item effect checks. Manual confirmation uses selected review timing rather than current or immutable original timing, and historical replay derives the correct bound from each retained review. Previous reviews, original session timing, confirmed progress and spending remain unchanged on schedule review; no consumption or financial posting inferred. Tests exercise Candy with changed cap/duration, increased/decreased cap, unsupported unit, conflicting projection, stale perk, tampered retained/observed timing, prior review preservation, manual confirmation and delayed historical evidence. DVD mapping shares the same validator but changed-DVD end-to-end fixture not added in this slice. No additional API polling or production enrollment. Actual authenticated shape and modifier completeness remain unverified.

## Validation

5714 adapted assertions: guarded training review 4244, training evidence adapter 208, account training lifecycle 1262. Four modified JS/CJS files parsed. Actual test bodies using strict assertion/filesystem shim, deterministic digest/revision/token substitutes and controlled database callbacks. Repeated qualification checks contribute to count; not distinct scenario count. No native Node/browser, real IndexedDB contention, authenticated API or full regression. Inherited checkout DNS blocker. Native: node docs/tests/training-guarded-review.test.cjs; node docs/tests/training-evidence-adapter.test.cjs; node docs/tests/account-training-lifecycle.test.cjs; node docs/run-regression.cjs.

## Next

Replay-safe changed gym identity and Energy cost review (preserve original gym for historical confirmations); explicit authority for deadline release/extension; additional DVD and native/authenticated acceptance. Then rehabilitation early-return transactional reconciliation. No deployment or production activation.
