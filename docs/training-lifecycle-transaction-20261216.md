# Transactional training creation and manual progression — 16 December 2026 (US Eastern)

**HOLD. Dormant implementation only.** Canonical `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, docs only, parent `de07ae8d0c9d15621534b000dea94ecb95685035`. Continue [atomic retirement](training-retirement-transaction-20261216.md); its original native results and remaining gates are not superseded. Main, #60, #61 and independent projects unchanged. No live account, new API requests, production enrollment, migration, game actions or deployment.

## Completed boundary

- [account-training-lifecycle.js](account-training-lifecycle.js) prepares exactly two reviewed decisions: create a fresh, unstarted session; confirm precisely the next active action. The existing account record, revision manifest, calendar lineage and IndexedDB generation CAS remain the only authority. [account-transaction-store.js](account-transaction-store.js) exposes narrow `createTraining` and `confirmTrainingAction` methods. Existing `readTrainingRetirement` is the dedicated review read for idle, active or held state. No generic write or arbitrary after-snapshot. Ordinary writers still fail closed on session-bearing records.
- Context must be exactly `{playerId,record,journalPending:false,decision}`. Capture the verified owner/connection-epoch lease when the review is made and retain it through commitment; never refresh a lease to reauthorize an old review. The synchronous reader must supply current reviewed context and hold state; no remembered identity or unchecked cached owner is authority. Exact context rechecked after digest work, before put and after request success. Generation and full reviewed record compared inside the IDB transaction. Precommit interruption aborts; acknowledgment only on complete, with committed/current:false if epoch changes after commit. No auto retry.
- Creation decision: `{kind:"create",session}`. Require a valid V1 plan, index zero, empty confirmed prefix, zero confirmed spend, no recovered/confirmation/cooldown/refill/checkpoint/manual evidence or active watcher; reject active/held records, expired deadlines, future or stale start, deleted history, overlapping retained cycle/receipt times and full history/estimate limits. Check an initial minimum archive-byte bound without pruning. Internally create the active discriminator and empty manual map, set notBefore from the first action offset. Started is the existing cycle identity; require it strictly later than all retained history ends and receipt ends. Reuse the prior tombstone ancestry and retain deletion marker on recreation. No historical records or actual costs are fabricated.
- Manual decision: `{kind:"confirm",started,index,action,at,estimatedCost}`. User explicitly attests the entire exact next action, including quantity and Energy; no partial batch, auto-observed confirmation, skipped step or arbitrary replacement. Confirmation timestamps are actual reviewed attestation times, never manufactured from model offsets. They must be at/after session start, strictly increase, respect retained notBefore, known deadline and recorded cooldown constraints, and be no more than five minutes old and not in the future. Start review has the same five-minute limit. This narrow policy is conservative and may reject real late/early or historical actions; those require a separate reconciliation path, never deletion or a timestamp rewrite. It is not an in-game eligibility check or a substitute for fresh scheduler/API evidence. Exact user attestation does not prove a game action happened.
- `training-recovery.js` accepts an optional strict `manualConfirmations` map, indexed by the exact completed prefix: `{at,estimatedCost}`. Estimated cost must be a nonnegative safe integer or null for unknown; gym training can only have zero/null. The map validates against exact completion times, strict monotonicity, total confirmedSpend, lastConfirmed and daily refill evidence. Legacy sessions with no map retain their old validation; progression on them is intentionally blocked pending review. Held sessions cannot be confirmed. Older clients will not understand the new map; do not strip it to make downgrade appear compatible.
- Sum only explicit known manual estimates into confirmedSpend; preserve null per action, never infer actual purchases. Session advance, completion timestamp, exact action evidence, cumulative estimate, projected cooldown/refill metadata and one revision/generation change commit atomically. No rolling or actual-spend receipt is appended during confirmation. Retirement reuses the previous atomic whole-cycle reconciliation (max of known conservative cycle estimate and confirmed estimate sum) and archives the original session bytes including manual map; no double accounting between per-action and cycle receipts. Existing independent expenditure, calendar, lineage, preferences, history and training ledger remain exact during creation/progression.
- Preserve immutable original actions and all prior confirmations. Drop watch/stat checkpoint rather than treating a manual attestation as observed state; derive a conservative drug expiry and booster cap-plus-one-unit upper bound from saved timing, preserve independent spacing, and enforce a midnight boundary for marked refill. Reject repeated UTC-day refill and prior potentially same-day rolling or unattributed cycle receipt. Uncertain or changed cooldown/quantity/energy/war/health evidence belongs in a future reviewed replan/observation path, not guessed settlement. All production scheduling remains unchanged.

## Adapted validation

Direct native checkout attempt: Node v22.16.0 is available, but `git ls-remote https://github.com/vagabond1215/TORN.git refs/heads/codex/account-persistence-safety-1216` failed with DNS resolution error. Exact source read via authenticated GitHub connector. Five changed JS/CJS files compiled using V8 Function. Nine actual fixture bodies passed via strict-adapted assertions/fs and deterministic digest/random substitutes where required; request callbacks are controlled, not actual IDB contention.

| Fixture | Adapted assertions |
|---|---:|
| account-training-lifecycle | 98 |
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |
| Total | 563 |

New fixture covers idle create, immutable action/prefix, unknown/known estimates, exact initial and descendant revision, tombstone recreation, paid/unknown final settlement, malformed/expired review, owner/generation/hold/epoch, timing and drug/booster limits, same-day refill and prior rolling/cycle attribution, capacity, duplicate/stale requests, simulated quota, interrupted write and committed-but-not-current behavior. No existing tests or safety assertions removed. All native results on the previous parent are historical, not evidence for this commit.

## Native acceptance commands (not executed)

```sh
node docs/tests/account-training-lifecycle.test.cjs
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs --lifecycle 10
node docs/tests/manual/account-training-retirement-tabs.cjs --lifecycle 100
node docs/tests/manual/account-training-retirement-tabs.cjs 100
node docs/tests/manual/account-training-retirement-tabs.cjs --quota
```

The extended native probe preserves earlier modes and adds a lifecycle stage using synthetic legacy-source initialization, separate same-origin pages, real IDB creation/confirmation races, exactly one winner and one stale result, same-owner lease invalidation, hold/epoch/close abort, post-commit epoch change, exact prefix/estimates, retirement and reopen. Lifecycle quota is covered only by controlled callback simulation in this segment; the existing quota stage exercises retirement in actual Chrome when run. No native browser or authenticated run is claimed.

## Remaining limitations and next executable work

Archive capacity preflight is a minimum bound; later confirmation and exact retirement can still reach section/bundle byte limits. No production use until reviewed archival policy exists. Manual timing bounds are a deliberately narrow storage decision, not live gameplay safety; before wiring, require current scheduler policy, precise actual user attestation, quantity review, verified connection scope, and conservative evidence for Energy, cooldown, refill and deadlines. The UI must show confirmed-but-unknown estimates distinctly from actual purchases. Portable active/held state and the expanded map require reviewed export/import/restore and compatibility handling. Old-client isolation, durable migration and reverse migration remain unsolved. Production activation separately requires explicit approval.

Next bounded work: implement reviewed observed action progression using existing watch/checkpoint evidence policy without invented timestamps or replacing manual confirmations; define compatible per-action provenance and exact duplicate/overlap attribution across manual, observed and recovered prefixes. Avoid treating unverified Max Candy as exact consumption. Then implement generation-bound Review/replan, cancellation/retirement and held-session recovery, transactional rehab early-return, portable lineage-aware recovery and durable migration. Keep independent PRs untouched. Native full suite, legacy localStorage fork, four inherited faction/war failures, authenticated account/inventory Restock, actual UI writer contention, older/suspended clients, combined validation and rollback remain HOLD gates.


### Reviewed observed progression · 16 December 2026

See [transactional observed training progression](training-observed-transaction-20261216.md) for the persisted baseline, paired evidence and mixed prefix authority, unknown event time, receipt attribution and 635 adapted assertions across nine fixtures. The native observed mode is unexecuted. Legacy recovered checkpoint/replan remains pending; all activation and independent PR gates remain HOLD.
