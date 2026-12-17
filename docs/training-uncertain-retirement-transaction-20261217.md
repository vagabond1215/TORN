# Explicit uncertain historical retirement — 17 December 2026

> Current successor: [held-origin owned-resource scheduler](training-held-resource-transaction-20261217.md) and [continuation](main-site-persistence-continuation-20261217.md). Historical checkpoint below.

**HOLD. Dormant candidate.** Repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, parent `96501876f24dc9193eef305f41634d3d33c258ac`, scope `docs/`. Current work order: [continuation](main-site-persistence-continuation-20261217.md).

## Implemented boundary

- New `retireUncertainTraining` uses the existing exact approved retirement context, owner/epoch, recovery-journal and full-record generation CAS; adds decision `{kind:"archiveUncertain",started,index,at,reason,category,attestedUnresolved:true}`. No gameplay, no new API read, no production activation. Explicit decision only; not auto-retirement. Reason nonempty bounded, exact cycle/index/category, review follows retained evidence and restoration, within 120s at prepare/commit. No timestamp is asserted for an uncertain action.
- Categories are internally determined: legacy-unattributed for nontransactional saved prefix or retained legacy watch/stat evidence; unresolved-resource for typed retained resource evidence; unresolved-baseline for typed pending baseline; mixed-prefix for typed session with at least two remaining actions including non-gym action. Priority in that order; not arbitrary caller flags. Untouched legacy and fully attributed completed sessions have no such category. This disposition is a deliberately narrow retirement alternative, not a general mixed-action recovery or reconstruction.
- Exact original session bytes, held stage envelope (if held), review decision and all original unresolved observations retained in archive retirement proof. Typed confirmed prefix remains unchanged; legacy unattributed prefix is NOT projected as typed confirmed actions, timestamps or confirmed expenditure (archive confirmed [], completed {}, confirmedSpend 0); original claimed progress and spend remain intact in sessionRaw. Archive reservedSpend remains original cycle estimate. Existing estimate reserve policy remains: nonzero saved index conservatively reserves max(saved cycle estimate, saved confirmed estimate), never a verified purchase. Matching prior receipt preserved, conflicting/overlapping receipts fail closed. No new receipt for zero index. No expense inference or retroactive rewrite. Existing standard retirement remains backward compatible, including its legacy projection; future production routing must use explicit uncertain disposition when attribution cannot be established. No in-place resumption, promotion or clearing.
- Disposition archives cannot silently enrich an existing same-cycle legacy archive. Archive validator checks category, original exact owner/session/stage, chronology, projection, review time and ending time. Existing section byte limits, revision ancestry, unrelated exact bytes, ledger bounds, session deletion tombstone and retirement atomicity preserved. Rejected stale/hold/quota/epoch/conflict leaves original intact. Archive is durable within candidate IDB only; portable recovery remains future work.
- Later transactional refill review/confirmation conservatively refuses every UTC day intersecting disposition archive from original started through ended. Existing unresolved resource archive rule retained. Manual rolling estimate writer now rejects overlap with disposition/unresolved-resource archive or possible same-day refill, and deleted training history. Explicit manual activity expense remains independent. This is a conservative attribution guard, not full cross-generation ledger reconciliation or old-client protection.
- No multi-consumable action completion inference, quantity reconstruction, true event timing, cost attribution, automatic resolution, held-origin paid scheduling or authenticated source adapter. Legacy generic retirement still available for compatibility; no live UI switched. Never describe saved legacy claims as verified gameplay.

## Validation

Native attempt this turn: Node v22.16.0; git ls-remote failed DNS ("Could not resolve host: github.com"). Exact staged sources via authenticated GitHub connector; eight changed JS/CJS files compiled in V8 Function. Nine actual fixture bodies passed adapted strict assertion/fs harness with deterministic digest/random substitutes as applicable. These are not actual browser/IDB or native Node regression results.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 922 |
| account-training-retirement | 132 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 1446 |

64 additional assertions at this checkpoint (one midnight-sensitive assertion conditional); original fixtures retained. Cover exact legacy raw and held stage, no promoted prefix, typed mixed prefix and pending baseline, explicit unresolved-resource disposition, tamper/category/owner/time/review checks, reserve/receipt compatibility, later rolling estimate conflict, controlled hold/quota/stale CAS. Native `--uncertain-retirement` added for active/held legacy, race, interrupt, reopen and exact archive; compiled only, not executed. Initial test insertion anchor mismatch did not mutate branch; corrected and reran relevant fixtures.

## Next bounded work

Extend held-origin resource eligibility with exact provenance and conservative cooldown/resource reservations, starting with one owned-resource action after a compatible held recovery. Inspect heldRecovery validation and historical scheduler reverse reconstruction, preserve original stage/prefix and every prior review, refuse ambiguous disposition or baseline and unsupported legacy attribution. Do not promote unresolved mixed prefixes or clear evidence; those remain explicitly archived or held pending separately justified evidence policy. Then bounded multi-resource plan review, rehab early-return, portable transactional backup, durable migration authority, old-client isolation, explicit activation/rollback. Trusted production adapter, native/browser/authenticated acceptance and integration remain HOLD.


### Held-origin owned-resource eligibility · 17 December 2026

See [held resource scheduler contract](training-held-resource-transaction-20261217.md) and [current continuation](main-site-persistence-continuation-20261217.md). Separate resource review after compatible or gym-only changed-state release, exact original backup/review and reconstructed cooldown floors; 1,732 adapted assertions, native probe unexecuted. Next: bounded multi-consumable advisory suffix planning without authorizing the tail. All activation and independent PR gates remain HOLD.
