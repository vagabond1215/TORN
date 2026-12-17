# Protected transactional inventory reserve targets — 17 December 2026

**Dormant first slice; release HOLD.** Parent 3730d5ee425ccd5e7f74553f272782841f53fe36; docs/ only.

## Contract

New protected registry section inventory-reserve-targets stores version 1 and exact typed target rows, with known purposes, positive safe integer item IDs/counts, unique pairs, bounded length and overflow validation. It is deliberately not mergePreference eligible. The existing separate workspace is not silently migrated. Dedicated prepareInventoryReserves/editInventoryReserves accepts exact owner-bound reviewed idle account, explicit approval and a guarded reader of record, journal and legacy bytes. First import derives only targets from exact legacy workspace, rejects absence or malformed data, preserves legacy bytes. Explicit initialize-empty requires absent legacy and authority; explicit replacement requires existing authority, including deliberate empty list, no deletion. No active/held training edit; no resurrection of tombstone or generic after-bundle writer. Canonical sorted rows, preserve unrelated sections/revisions, markers and calendar lineage, advance generation, validate manifest and candidate, CAS exact record in IDB transaction, recheck context before put and on success. Completion acknowledgement remains separate from current epoch. Legacy bytes are checked during reviewed operation but localStorage cannot be atomically locked with IDB; no cutover claim.

Producer reads protected targets from same account generation when present; requires workspace:null in that case, rejects tombstone and legacy override. The prior legacy-only producer slice is still available for dormant compatibility/tests when no protected record exists; it does not establish durable authority. No production reader, writers, migration, polling or deployment are enabled. Actual domain coverage is still a host contract; complete authenticated source and reservation provenance not established.

## Validation

105 adapted assertions, inventory authority 45, reservation producer 60, five JS/CJS parses. Initial test passed a fixed guard instead of a live predicate for post-commit epoch rotation; corrected fixture and reran. Actual test bodies via strict assertion/filesystem shim, deterministic digest/revision/token substitutes and controlled database callbacks. Not native Node/browser, true IndexedDB contention, authenticated account, full regression or migration acceptance. Inherited DNS checkout blocker. Native: node docs/tests/account-inventory-reserves.test.cjs; node docs/tests/training-reservation-producer.test.cjs; node docs/run-regression.cjs.

## Next

Establish authenticated domain coverage and faction scope, use durable-only snapshot on the guarded scheduling path; ensure transaction rechecks and native contention tests. No release until full native/authenticated acceptance and explicit approval.
