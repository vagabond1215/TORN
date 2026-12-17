# Narrow perk, education and drug policy mapping — 17 December 2026

**Dormant partial binding; release HOLD.** Parent d54d53f30bd774ca5ccbaaeb66e5bea07465ec45; docs/ only.

## Implemented

Add education, icons and perks to existing coordinator receipt allowlist. Explicit current:null with valid completed IDs permits the education component; an active or elapsed-but-unconfirmed course needs exact individually observed Restraint protection, not job ownership. Individually observed icons require an explicit parsed addiction penalty below 5%; absent icon is unknown, not zero. Conflicting or malformed values reject; multiple reported values use the highest. The evidence adapter also requires explicit retained Focus OD risk medium/high and a valid retained addiction restriction threshold; the stricter of 5% and the configured threshold wins. No permissive UI defaults. This is planning policy, not real-world medical advice or an assertion that in-game use cannot cause overdose.

The item-specific perk mapping requires individually observed groups matching existing calculator group names, a consistent explicit cooldown cap, exact catalog identity and, for boosters, an explicit supported base effect. Recognize exact Fast Metabolism, Professional Metabolism, Indecent, Restraint, and matching Self Control Is For Losers book/icon; reject conflicting recognized modifiers, unknown relevant text, generic or mismatched reading evidence, unsupported books and boosted candy effects. An exact matching faction maximum-cooldown statement is only corroboration of explicit cap. Combined evidence uses the oldest source timestamp; no catalog/effect or cooldown fallback. This is a narrow parser of repo-supported forms, not complete real API coverage. Unrelated free-text perks are not semantically certified; authenticated completeness and modifier vocabulary must be validated before activation. The conservative cooldown floor and existing supported scheduler item identities still apply. No extra requests to force individual receipts.

## Validation

308 adapted assertions: coordinator 100, evidence adapter 208. Four modified JS/CJS files parsed. Actual test bodies using synthetic source data and strict assertion/filesystem shim; no authenticated source, native Node/browser, full regression or live writer acceptance. Prior lifecycle count not rerun. Native checkout DNS blocker inherited. Native commands: node docs/tests/training-coordinator-evidence.test.cjs; node docs/tests/training-evidence-adapter.test.cjs; node docs/run-regression.cjs.

## Next

Establish complete account/generation-bound activity, item and point reservation producer, verify faction scope and actual source shapes, then connect the full guarded transactional review. Do not enable production or change API request cadence. Rehab early-return and later persistence gates remain pending.
