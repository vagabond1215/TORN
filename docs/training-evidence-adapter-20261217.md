# Training evidence adapter — 17 December 2026

**Dormant first slice; release HOLD.** Parent 26741176dc22603f396a58483773fd5c93843f0e; main-site persistence branch only.

## Implemented

`training-evidence-adapter.js` accepts a coordinator-owned synchronous snapshot reader and epoch guard. It does not accept resource envelopes from the intent. The host must authenticate and normalize independent existing API selections: bars, cooldowns, battle stats, refill, profile, travel, races, faction wars, gym, education, icons, plus money or inventory/catalog/perks as needed. Source records must match the owner, be complete, uncached, nonfailed, fresh within 120 seconds and newer than prior review/confirmation; bar/cooldown/stat/refill coherence reuses existing validator. The reader must supply complete generation-bound activity and item/point reservations, with no silent defaults or duplicate purposes. Inventory catalog and exact complete category stack matching reuse inventory-planner helpers; no missing/ambiguous or individually tracked stock. Deduct explicit reserves for boosters and points; retain raw Xanax count and reserve for the existing war guard. Require exact current session/gym, fresh home/idle policy, drug restrictions from education/icons/perks, verified effect and timing, and existing scheduler validation including retained deadline/war/cooldown checks. Output is a frozen candidate lifecycle context, not a commit. Five-second guard rechecks exact source and record bytes, owner/epoch and expiry; a future IDB caller must invoke it throughout the write, alongside existing record CAS. No production reader installed; `forProduction` fails closed.

## Limits

Normalized source metadata is not authentication by itself. Actual existing coordinator fields, source completeness, identity/epoch lease, effect and reserve producer mappings still need verified implementation. Source provenance uses a conservative 120-second limit even for slow-changing data, not the ordinary UI TTL. This slice cannot authorize purchases, future resource stock, historical attribution, changed capacity/refill/deadline or live actions. The legacy dormant lifecycle API is unchanged; do not treat the adapter as mandatory enforcement until an approved integration binds it. No new polling, storage writes, credentials, game actions, migration or deployment.

## Validation

199 adapted assertions from the actual new fixture, running actual recovery and inventory modules with a strict assertion/filesystem shim. Two new JS/CJS files parsed. Native checkout DNS failure remains an inherited blocker; no new native/browser/authenticated claim. Prior lifecycle 1,242 adapted assertions not rerun here. Native command: `node docs/tests/training-evidence-adapter.test.cjs` and full `node docs/run-regression.cjs`.

## Next

Bind coordinator-owned normalized producer and epoch lease to reviewed source identities; verify actual selection completeness, resource/perk and reserve mappings, and transaction rechecks before considering production eligibility. Then rehab early-return reconciliation and remaining persistence gates. All release gates remain HOLD.
