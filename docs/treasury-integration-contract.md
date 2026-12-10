# Treasury integration and legacy interface retirement

Decision (2026-12-09 US Eastern): the standalone published faction balance/treasury interface will be dissolved in favor of the integrated Guide/Companion. This contract spans docs/ and Faction Ledger/ only. It does not change production services or data. Existing subtree safety rules remain mandatory.

## Target architecture
- Guide Faction Management is the single member/treasury UI: balances, accounts, budget, distributions, transaction review/corrections, war/OC and Armory evidence, reporting, recovery and shared status.
- Companion is the single eventual installed observation bridge, with local-only as default and explicitly consented scoped remote collection. Ordinary observation permission is not treasury authorization.
- Reuse the existing Faction Ledger Worker/D1 backend as canonical shared persistence, initially in place. The old dashboard and legacy Treasury Bridge are transitional clients, not separate long-term products. Keep D1 bindings/migration history and Blood Coven tenant 52984 intact; preserve member IDs, durable event keys, ordering, atomic derived effects, audit and access controls. No new parallel canonical ledger.
- Local Guide journals remain local drafts/attributions until an authorized, validated import or approval protocol assigns canonical identities. Do not push an entire local backup as authoritative server state.
- Static GitHub Pages remains the presentation layer, not the secrets/database host. Backend hosting may remain distinct even when the visible site retires.

## Current contract inventory (source inspected)
| Existing backend route | Migration requirement |
| --- | --- |
| /api/budget GET/POST | Leader-gated budget/earmark operations; provide explicit scoped Guide session and revisions/idempotency before remote mutations. |
| /api/member-balance GET/POST | Member verification, own balance and payout/preferences paths; preserve member identity and role distinctions. |
| /api/script-sync GET | Own member balance only; not a general shared faction snapshot. |
| /api/torn-browser GET/POST | Treasury snapshot and scoped observation import; retain replay authority, batch limits, dedupe and acknowledgement semantics. |
| /api/access GET/POST | Treasury access management; never infer leader authority from Guide login. |
| /api/torn | Inspect contract before migration; do not expose additional credentials or proxy scopes by default. |

Existing cross-origin service authorization needs explicit design and tests, including origin allowlist, short-lived/revocable scope-specific sessions and membership revalidation. Existing script-token issuance has no expiry per prior shared-sync plan; recheck before release. Never use client-supplied faction identity as authority. Do not open generic CORS, forward/store keys silently, or treat browser assertions as verified financial evidence.

## Consolidation gate before sync
Use one normalized evidence projection for stable identity, duplicate/conflicting rows, review/linked state, confidence, provenance, and separate observed vault/member changes versus classified faction effect. A confirmed link can become contested when a competing retained leg appears: all consumers must show the same conflict, withhold inferred effects, and keep original review/correction history. A raw unclassified debit is not recognized faction income. Avoid moving cash date to the debit date in reporting. Maintain parser as raw evidence; policy belongs in shared projection. Reuse across Ledger, Player Accounts, Reports and war attribution; no automatic posting.

Centralize scoped storage keys and common writer lock, including settlement/alias/baseline paths. Make reads pure, use explicit migration/writes, preserve v1-v5 journal/backup and existing account backup contracts. Preserve partial coverage and missing-data semantics; no deletion of disabled persistence/Log prototypes before dependency analysis.

## Cutover phases
1. Validate existing stack and repair accounting/persistence disagreement. Preserve native regression and browser acceptance evidence.
2. Map legacy UI functions, permissions, data and history against Guide equivalents. Define explicit missing capabilities (distribution policies, member payout requests/preferences, treasury leader access, Armory/OC/war canonical histories). Treat API routes and original database as existing service contracts, not disposable code.
3. Add scoped, read-only backend connection with consent and tenant isolation, negative auth tests and no production write activation. Compare canonical snapshots with Guide display; separate server and local revision states.
4. Add authorized write/observation contracts, expected revisions, idempotency keys, conflict previews, per-role authorization, transaction atomicity and fenced sync jobs. Reconcile local drafts and historical imports explicitly. Test two synthetic tenants, retries, stale sessions, cross-device conflicts, failed writes, and rollback using disposable D1 only.
5. Migrate old bridge users via versioned consent and stable event dedupe; preserve existing legacy queue until acknowledgement or explicit safe recovery. No dual posting. Reconcile balance/account totals, histories, outstanding payouts and observations; export/rehearse restoration before any production cutover.
6. After user acceptance, redirect/retire old dashboard and bridge distribution without breaking the service API, preserving old data and rollback. Never remove production hosting/binding or D1 merely to retire the front end. If API hosting must change, treat it as a separate explicit production migration with backup and rollback rehearsal.

## Non-goals / current blockers
No live sync, automatic gameplay, production D1 migration, public sharing of private data, arbitrary-faction enablement, silent migration, or durable Log gate changes. Native regression, browser/IndexedDB/crypto and authenticated acceptance are not interchangeable. Until parity and production readiness are proved, legacy UI remains available and Guide local-only.
