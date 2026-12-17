# Coordinator-owned training source receipts — 17 December 2026

**Dormant partial binding; release HOLD.** Parent 7075b311a93ae851e7a526227d6c07d37ca4bb3e; scope docs/ only.

## Implemented

Existing `guide-features.js` coordinator privately retains JSON bytes for a bounded allowlist of accepted foreground selection responses, stamped to the verified own-account epoch. Only existing successful API refresh paths populate receipts; no new request or refresh cadence. Receipt map is memory-only, cleared on restore, connection rotation and disconnect, deleted on selection failure and Companion bar overwrite. The read-only `trainingEvidenceLease()` reuses `idleLogSession` verification, exposes no credential, and rejects stale/foreign/cached/failed/mutated/missing or partial observations. Rechecking the exact current raw bytes and timestamp detects ordinary UI replacement; this is not a hostile-script security boundary. Reads return fresh detached normalized source records for raw bars, drug/booster durations, selected battle stat, explicit UTC refill usage, actual points, profile status and page-end Candy/Drug/Booster inventory. No projected bars, numeric-string conversion, default points, ambiguous refill counters or inferred zero inventory. Complete means only the exact extracted fields or collected category, not the whole account or policy. Catalog, gym, travel, racing, war, education, icons, perks and reservations deliberately remain unmapped; production adapter is still disabled. Source receipts alone are not a complete review or an authority to act.

## Validation

48 adapted assertions executed against actual coordinator function slices and synthetic source responses; two changed JS/CJS files parsed. Existing full API fixtures, native Node/browser, real authenticated responses, request budget and transaction integration not rerun. Inherited native checkout DNS blocker remains. Native commands: `node docs/tests/training-coordinator-evidence.test.cjs`, `node docs/tests/source-coverage.test.cjs`, `node docs/tests/api-coordinator-retention.test.cjs`, `node docs/run-regression.cjs`.

## Next

Complete fail-closed actual policy/catalog/perk/reserve mappings and reconcile raw versus unreserved quantities for later historical attribution. Bind a full normalized snapshot to exact record and guarded transaction rechecks; use the verified lease and no new requests. Do not wire live training or change release HOLD. Rehab early-return and other persistence gates remain pending.
