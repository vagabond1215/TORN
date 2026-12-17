# Protected manual activity commitment authority — 17 December 2026

**Dormant first slice; release HOLD.** Parent 4e95cdf6c18c0cd478c71036b0e40eb8d38e48ee; docs/ only.

## Contract

Add protected activity-commitment-review section and dedicated prepareActivityCommitments/reviewActivityCommitments transaction. Explicit approved full review of Crime, Events and General, including explicit empty claims, exact unique IDs, item IDs or points, positive bounded quantities and expiry no more than 24 hours. Reject omission, tombstone, invalid workspace, unknown claim shape, active/held edit, missing protected inventory authority, journal or stale reviewed record. Preserve unrelated revisions and lineage, exact full-record CAS with epoch/context checks before put and on success. No generic preference merge. Review basis contains all non-session/non-review revision identities and SHA-256 digest of exact owner-scoped seasonal workspace raw bytes (explicit null if reviewed absent); raw workspace is not persisted. The host must read actual owner key torn-guide:workspace:v1:events:<id>, not a normalized UI default. Legacy localStorage is not atomic with IDB, so rechecks are not a cutover guarantee. No forecasts, event supply targets or assumed purchases automatically become claims. Manual reviewed commitments are not authenticated API facts, and user attestation cannot establish all external activity by itself. Any change in reviewed basis invalidates eligibility; short expiry limits reliance. Training session creation/review revisions excluded from basis to permit a later active training review; other changes conservatively invalidate it.

Coverage producer recognizes valid durable reviewed claims for the remaining domains, checks the current event workspace and manifest basis, validates claimed item identity against fresh catalog and retains manual provenance in diagnostics. It emits exact reservation-compatible coverage only when all nine domains complete; rechecks live lease, record and workspace bytes. Manual review freshness derives from explicit expiry and current reread, not fabricated API timestamp. Composed with existing reservation producer in synthetic fixture. Calendar still canonical for intervals. No live UI, writer, polling, migration, storage cutover or game action enabled. Actual authenticated API/faction/OC shapes, complete host authority and older-client isolation remain unverified; production remains disabled.

## Validation

145 adapted assertions: manual authority 44, activity coverage 56, inventory authority 45; six JS/CJS syntax parses. Actual fixture bodies via strict assertion/filesystem shim, deterministic digest/revision substitutes and controlled database callbacks. Not native Node/browser, real IndexedDB contention, authenticated API or full regression. Inherited DNS checkout blocker. Native: node docs/tests/account-activity-commitments.test.cjs; node docs/tests/training-activity-coverage.test.cjs; node docs/tests/account-inventory-reserves.test.cjs; node docs/run-regression.cjs.

## Next

Guarded durable-only composition of coordinator, activity coverage, reservation and evidence adapter with exact transaction CAS, explicit manual-vs-API provenance, faction scope/actual endpoint verification, source consistency and expiry tests. Native and authenticated acceptance remain required; no deployment or activation.
