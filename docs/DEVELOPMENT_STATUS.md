# Guide and Companion: current development status

Repository: [vagabond1215/TORN](https://github.com/vagabond1215/TORN). Updated 2026-12-09 (US Eastern).
Read root AGENTS.md, then [NEXT_CODEX_RUN.md](NEXT_CODEX_RUN.md). For treasury integration only, the user explicitly spans docs/ and Faction Ledger/; the latter's AGENTS.md data invariants still apply. Travel Assistant and other project areas remain independent.

## Product decision
The Guide and its Companion will replace the separately published Faction Ledger treasury/balance UI and its independent Treasury Bridge. One user-facing product, not two competing dashboards. Preserve the existing canonical Worker/D1 service, tenant data, migrations and durable-effect protections through transition; UI retirement is not permission to delete or migrate production D1. The existing service is pre-production per its instructions, and arbitrary-faction authorization remains gated. No new remote access or writes enabled by this decision.

## Verified repository baseline
- main: df323e19f6c2581aece2af8f99eef41e98e12c31; configured public Guide URL documented in root README. Actual Pages settings not independently verified.
- Draft #23 (linked reconciliation) -> #24 (war evidence) -> #25 (reports) -> #26 (financial backup), combined tip a82dc68f20b84a8f4fe1a52d20ee75e23f2024fa. These are implemented on branches, not deployed.
- consolidation/guide-treasury-integration starts at that tip. A native Guide regression CI workflow was added; use actual results, not adapted fixture counts, as acceptance evidence.
- Durable Log host remains compile-time disabled. Guide Companion is local-only. Shared faction model is an unloaded prototype, not a server implementation.

## Current priorities
1. Native integration regression and browser acceptance; repair failures without weakening assertions or changing unrelated projects.
2. Unified financial evidence/effects projection across Ledger, Player Accounts, Reports, war evidence; preserve immutable raw observations and review history.
3. Unified persistence boundaries and common validated primitives; no indiscriminate merge of account/faction storage, preserve both backup formats and migration compatibility.
4. Consolidate documentation, module boundaries, and repository hygiene.
5. Incremental backend integration with explicit scoped authorization and verified read-only first; reconcile existing data and perform reversible cutover.
6. Retire legacy dashboard and bridge only after parity, acceptance and rollback rehearsal.

See [treasury-integration-contract.md](treasury-integration-contract.md) for transition gates. The large [development-handoff.md](development-handoff.md) and [development-roadmap.md](development-roadmap.md) are historical evidence/planning, not competing current assignments. Preserve their history; use this status and the single active next-run file first.
