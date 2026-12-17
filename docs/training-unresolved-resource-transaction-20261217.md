# Persistent unresolved historical resources — 17 December 2026

> Current successor: [explicit uncertain retirement](training-uncertain-retirement-transaction-20261217.md) and [continuation](main-site-persistence-continuation-20261217.md). Historical checkpoint below.

**HOLD. Dormant transaction candidate only.** Repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, scope `docs/`, parent `c3be2e4c163bbd4a1aab5e7831f8fb4890f9d800`. See [current continuation](main-site-persistence-continuation-20261217.md) for branch boundaries and forward sequence.

## Implemented boundary

- New `retainUnresolvedTrainingResource` operation, decision `{kind:"unresolvedResource",started,index,action,at,reason,category,sample,post}`, requires explicit approval, exact reviewed record/context, current verified owner/epoch, clear recovery journal and existing latest resource-backed scheduler review at the exact current action. No legacy adoption, held release, independent baseline clearing or fabricated completion. Uses existing full-record generation CAS and exact revision ancestry, with rechecks at transaction boundary. This is an explicit retention choice, not an automatic write on matcher failure.
- Append up to four typed `unresolvedResources` entries at the same current index and exact original scheduler review timestamp. Categories: uncertain-actions, resource-mismatch, state-mismatch, timing-gap, missing-resource; nonempty review reason, unknown actualQuantities/estimatedCost. Original before observation/resource evidence remains in the immutable scheduler review. Each fresh coherent account observation is owner/stat-bound, strictly after the prior review watermark, after original saved floor and all prior before-resource timestamps. Review timestamp follows all post channels. Optional post-resource snapshot must identify the same owner/item/category/action (or points for refill) and be within five seconds of the post channels; missing-resource requires null post. Stock/points delta, state and deadline need not match the projected action, because these entries assert no execution. No automatic rejection-to-confirmation conversion. Review/commit freshness <=120s. Long and crossed-UTC-day gaps are allowed for documenting uncertainty, not for confirming it. Source labels are not proof of API authenticity.
- Confirmed prefix/index, completion times, manual/observed/checkpoint attribution, saved cooldown/refill bounds, plan/deadline, confirmed spend/reserve, unrelated records, ledger and calendar lineage unchanged. Advance only review watermark and session revision/generation. No inferred quantity, time, cost, purchase, refund or receipt. No pruning or overwrite of earlier evidence, even when full. Archive/record size limits remain.
- Any unresolved resource entry blocks every progression/replan/observation/recovery mutation except another exact unresolved review. Held-origin release rejects such records; no implicit clearing. Existing ordinary writers cannot consume the session-bearing record. The storage discriminator remains active for the isolated schema; it is not runnable authorization. Explicit reviewed retirement retains exact session evidence, only previously confirmed prefix in confirmed history, and existing cycle estimate policy. Zero confirmed actions produce no estimate receipt (known projected reserve stays in archive); nonzero prefix uses existing conservative reserve, not actual spend. Archive end cannot precede unresolved review watermark.
- Subsequent transactional refill review/confirmation conservatively rejects a UTC day overlapping archived unresolved evidence from original before sample through latest unresolved review, regardless of intended resource. No invented refill day or actual charge. Existing ledger/history capacity/overlap rules still apply. This protects refill attribution within that interval, not every possible historical action or future legacy writer.
- This is deliberately a retention-and-retirement boundary. No in-place resolution or clearing, no mixed historical prefix inference, no broader hold on every legacy cost/resource path. Future resolution must keep original evidence and separately reconcile conflicting histories and resource reservations; cannot simply remove the array. Production adapter and migration/old-client fencing remain mandatory.

## Validation

Actual native checkout attempted: Node v22.16.0; git ls-remote failed "Could not resolve host: github.com". Exact staged source fetched via authenticated connector. Five changed JS/CJS files compiled in V8 Function. Nine actual fixture bodies passed adapted strict assertion/fs harness with deterministic digest/random substitutes as applicable. Controlled callbacks are not actual browser contention.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 917 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 1382 |

56 additional assertions cover exact unchanged state, malformed evidence/owner/category/chronology, blocked progression paths, append-only bounded review chain, retirement of unconfirmed ambiguity, no fabricated receipt, same-day subsequent refill conflict, hold/epoch/quota/stale CAS. Initial fixture compile failed due to duplicate local identifier; renamed fixture variable and reran successfully. No previous assertions removed. Native `--unresolved-resources` mode adds ambiguous candy review, competing requests, hold/epoch/close, reopen, progression block and retirement with earlier confirmed prefix. Syntax-checked only; not run in Chrome. Native tests for all preceding stages remain outstanding.

## Next bounded work

Separate explicit resolution policy for mixed historical prefixes and legacy attribution: preserve unresolved evidence and original confirmed prefix, distinguish attestation from heuristic signals, use bounded non-overlapping evidence windows and conservative resource accounting, never fabricate actual cost or quantities. No silent reactivation. Extend held-origin/multi-consumable eligibility only after evidence/cooldown provenance and policy gates. Then rehab early-return transaction, portable transactional backup, durable migration authority, older-client isolation, production activation/rollback. Full native/authenticated acceptance remains a release gate.


### Explicit uncertain historical retirement · 17 December 2026

See [uncertain retirement contract](training-uncertain-retirement-transaction-20261217.md) and [current continuation](main-site-persistence-continuation-20261217.md). Explicit archival disposition preserves exact mixed/legacy evidence without promoting unattributed legacy claims. Conservative reserves, refill and rolling-estimate guards; 1,446 adapted assertions, native probe unexecuted. Next: bounded held-origin resource eligibility. General mixed historical completion inference and live activation remain HOLD.
