# Atomic training-session retirement — 16 December 2026 (US Eastern)

**HOLD. Isolated implementation candidate only.** Canonical repository `vagabond1215/TORN`, branch `codex/account-persistence-safety-1216`, scope `docs/`, parent `5800278b340acb7a169d7dbb5e2f4db5c01c8a87`. Main and independent drafts #60/#61 and other project branches are unchanged. This work does not enroll an account, migrate legacy storage, load a transactional module in index.html, change a production writer or perform gameplay.

## Implementation

- [account-training-retirement.js](account-training-retirement.js) prepares the retirement candidate from an explicit approved, exact owner-bound context `{playerId,record,journalPending:false}`. The caller must retain a verified connection-epoch lease, not a remembered ID or a fresh lease substituted after reconnection. The synchronous context reader must continue to match the original context; a pending recovery journal always blocks.
- [account-transaction-store.js](account-transaction-store.js) adds narrow `readTrainingRetirement` and `retireTraining` methods. There is no arbitrary after-state writer. The existing account database, accounts store, generation and full-record compare-and-swap are reused. Prepare and verify before opening a readwrite transaction; compare the entire reviewed record inside it; revalidate context and epoch before put and after request success. Report committed only on transaction completion, with current:false if the epoch changed after commitment. Never blindly replay an acknowledged or uncertain commit.
- Existing version-one records without training keep their exact shape. A session-bearing prototype record has one additional required field `trainingState:{kind:"active"|"held",stageRaw:null|string}` plus the registry's `training-session-review` value. Active requires stageRaw null; held requires exact original, owner-bound recovery stage bytes whose normalized session equals the logical session bytes. The full state discriminator is compared by generation CAS. Ordinary reads, preference, expense, calendar and rehabilitation writers and legacy review/initialization still refuse session-bearing records. No creation, restore/import, held activation or migration route accepts this shape yet. The native fixture seeds it directly solely to exercise the dormant boundary.
- [training-recovery.js](training-recovery.js) and [account-storage.js](account-storage.js) validate the optional owner-bound `retirement` proof on an Energy review history row. It retains the exact reviewed session bytes, active/held kind and complete held stage envelope. Confirmed prefix, completion timestamps (including legitimate unknown recovered times), confirmedSpend, cycleSpend and original archive end are cross-checked against the proof. The old history shape remains accepted. Inconsistent legacy archive or stage evidence, dual states, missing or malformed proof, a held stage restored after retirement, and a nonzero confirmedSpend without any confirmed action are refused.
- In one candidate: preserve all earlier history, append the archive or enrich an exact matching interrupted legacy Energy-review archive without altering its original values/end; append one applicable conservative estimate only if needed; remove the logical session and its state discriminator; record a deletion marker and immediate descendant tombstone; advance only affected history/estimate revisions; retain exact unrelated records, revisions and calendar lineage. Generation increases once.
- Budget policy matches the existing conservative reservation: after at least one confirmed action, max(cycleSpend or 0, confirmedSpend). These are training expenditure estimates, not verified purchases. Unknown cycleSpend stays null in the archive; an independently retained nonzero confirmedSpend may support a conservative estimate. Free, wholly unknown or unstarted cycles add no receipt. A preexisting matching whole-cycle receipt is retained byte-for-byte, including timestamp. An incompatible receipt for the same start is a conflict, never a refund, overwrite or second charge. The activity-spend ledger is untouched.
- Whole-cycle and rolling receipt interval overlaps and potential same-day refill collisions fail closed. Unknown recovered refill timing spans the possible UTC days; an older whole-cycle row lacks per-action attribution, so a potential same-day refill is treated as ambiguous. This can conservatively hold legitimate non-overlapping activity, requiring a later reviewed attribution policy. No guessed costs, action completion, missing timestamps or implicit purchase/refund inference.
- Archive limit 30 cycles, training ledger limit 2,000, registry section/bundle bounds and revision/deletion-marker limits still apply. No truncation, evictions or reconstruction of deleted histories. The exact proof increases archive size, so a byte limit can be reached before 30 cycles. Reviewed archival and portable evidence retention must be designed before activation.

## Validation from this thread

Direct Git checkout in the Linux environment failed DNS resolution for github.com. Source was fetched by the authenticated GitHub connector at the exact parent or staged tree; JavaScript syntax was compiled through V8 Function, not `node --check` from a checkout. Six changed JS/CJS files compiled. Eight targeted actual fixture bodies passed in the adapted JS harness: 465 strict-adapted assertions. The harness provides file reads, assertions, and deterministic digest/random substitutes where applicable; controlled request callbacks simulate transactional failure boundaries, not real IndexedDB or Chrome. No existing fixture assertion was removed. An initial harness attempt omitted guide.js; after supplying the actual file the training recovery fixture completed.

| Fixture | Adapted assertions |
|---|---:|
| account-training-retirement | 73 |
| account-transaction-store | 22 |
| account-expense-transaction | 21 |
| account-calendar-transaction | 36 |
| account-storage | 54 |
| account-revisions | 91 |
| account-ledger-preservation | 54 |
| training-recovery | 114 |

The new fixture covers paid, free, unknown, confirmed-spend floor, unstarted/partial/complete, existing receipt, conflicting and overlapping estimates, same-day refill, exact archived evidence, held unknown timestamps, wrong-owner archive proof, malformed prefix, deleted history, capacity, review/epoch/journal refusal, unrelated revision/lineage preservation, stale/repeated retirement, controlled precommit hold/epoch abort, simulated quota failure and committed-but-not-current result. No live account data was used.

## Native acceptance (not executed here)

Run from the canonical checkout, on this branch:

```sh
node docs/tests/account-training-retirement.test.cjs
node docs/run-regression.cjs
node docs/tests/manual/account-training-retirement-tabs.cjs 10
node docs/tests/manual/account-training-retirement-tabs.cjs 100
node docs/tests/manual/account-training-retirement-tabs.cjs --quota
```

The new standalone native probe uses the same disposable loopback/Chrome/Playwright pattern as existing transaction probes. It seeds synthetic active and held records, performs separate-tab competing retirements, verifies exactly one winner and one stale contender, exact generation and archive/ledger/lineage, ordinary-read refusal before retirement, owner isolation, hold/epoch/close interruption, same-owner reconnect, stale replay, reopen, and post-commit epoch reporting. The optional quota stage uses a large confirmed synthetic prefix and CDP quota override; actual browser quota behavior is not yet established. Syntax compilation only for this probe. Existing native results on the parent remain historical; do not replace them with adapted results. Re-run previous native stress/calendar/migration/rehab and retained-training browser/backup probes in a later comprehensive Codex pass. No authenticated validation.

## Remaining safety gates and next executable work

Do not activate. The existing logical portable session section deliberately collapses runnable/held state; this isolated record adds the discriminator but does not solve portable backup/import/restore of transactional state. Old builds will refuse the extended archive proof rather than understand it. Existing historical archive/backup values remain readable by the new validator; forward/downgrade and authenticated export of the new state/archives need explicit compatibility and lineage review. Do not strip proof to force compatibility.

Next bounded segment: reviewed transactional session creation and exact active-session progression. Design creation from a verified owner/generation, ensure session ID/start cannot collide with retired history/receipts, validate immutable prefix and monotonic exact confirmation times, preserve held state and do not expose a generic session write. Build manual progression and exact receipt settlement before observed action progression and replan. A new active state must fence unrelated writers or explicitly support them through reviewed domain operations. Held restore/activation and lineage-aware backup/recovery are separate gates. Keep the current prototype disconnected. Then integrate early-return rehab evidence, durable migration state, old-client isolation, activation/rollback rehearsal and comprehensive native and authenticated acceptance. Legacy cross-tab fork, inherited four faction/war regressions, authenticated account and inventory Restock, actual UI contention, older/suspended clients, rollback and combined #60/#61/persistence acceptance all remain release blockers.


### Reviewed transactional training creation and manual progression · 16 December 2026

See [training lifecycle transaction](training-lifecycle-transaction-20261216.md) for the new dormant create/confirm authority, exact prefix and estimate evidence, cooldown/refill restrictions, retirement integration, 563 adapted assertions across nine fixtures and the unexecuted native lifecycle probe. This supersedes the earlier statement that no isolated creation route exists, not the production activation gates. Next: reviewed observed progression, attribution and replan; no production changes or independent PR updates.
