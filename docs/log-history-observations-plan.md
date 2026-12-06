# Staged historical observations (L4 foundation)

This is a non-production, read-only prerequisite. The durable archive, host and authenticated Torn API gates remain open. Do not load this module in the Guide or replace any existing consumer.

## Evidence contract

- Explicit exact owner-bound combined archive review; existing bounded preview reads both sources and rechecks counters, cursor, record validity and revision. Guard throughout, final exact metadata check. Snapshot only, no continuing authorization or live data.
- Requested UTC date range inclusive, maximum 366 days; observation timestamps and last API check are distinct.
- Per-source stored counts and earliest/latest observed event timestamps. Empty day means zero stored observations, **not** zero activity; actual count remains null.
- API type ID + exact category + exact title grouped descriptively, not inferred meaning. Companion observed multiplicity remains separate. No cross-source deduplication or summed unique count.
- Coverage reports API terminal hint, known gap, pending catchup, backfill, blocked state and date range relative to anchors/head check. Even inside anchor bounds an interval is unverified; Companion coverage is unknown. No lifetime completeness, rates, missing events or inferred money.
- Do not compute actual money, energy, nerve, XP or stat gains from the lexical numeric allowlist. Type/field interpretation needs authenticated samples and exact semantics, units, sign, owner and version. Real zero is distinct from absent fields.

## Future consumer boundaries (after native/authenticated acceptance)

| Consumer | Proposed observation use | Must not replace or infer |
| --- | --- | --- |
| Crime | Reviewed observed outcome-type counts with validated exact semantics | Existing crime history, CE/NNB or success rates from incomplete data |
| Attacking | Verified activity type observations, bounded dates | Attack report, actual results or respect without matching verified evidence |
| Racing | Verified race-related observations | Racing history, skill or payouts without documented type fields |
| Money | Only independently verified transaction evidence, with stable effect identity and explicit ledger contract | Market value as cash, ambiguous amounts, cross-source double-counting |
| Stats | Verified gym-related observations with explicit units and missing fields | Stat snapshots, optimizer inputs or inferred gains |
| Training | Read-only observation cross-checks, never automatic consumption or settlement | Existing plans, execution records, schedules, manual approvals |

Integration requires independent typed interpreter fixtures, reviewed same-account snapshot freshness and provenance, explicit coverage labels, stable replay identity, and regression of the existing consumer. No automatic fetch, history replacement, inferred finance, or production activation is authorized.

## Validation

`node docs/tests/log-history-observations.test.cjs` exercises the real preview and record validators with a simulated store. Native browser, quota and live API acceptance remain separate.
