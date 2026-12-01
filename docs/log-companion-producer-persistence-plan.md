# Isolated Companion producer persistence plan

Scope: vagabond1215/TORN, main, docs/ only. Baseline f60b883. Production activation forbidden.

## Boundary

The legacy userscript uses synchronous GM_getValue/GM_setValue, with no proven atomic cross-tab compare-and-swap. Torn PDA async storage compatibility is also unverified. Do not treat a pair of GM reads/writes, a page DOM event, a public player ID or a Guide-side presence observation as a trusted producer acknowledgment. Same-origin IndexedDB can model an atomic boundary, but its origin-specific storage does not establish trusted cross-origin delivery or extension isolation. Do not load this prototype from index.html or torn-companion.user.js.

## Implemented isolated contract

- Separate V1 IndexedDB database, one owner-keyed record containing version, generation, mode and validated bounded stage. No legacy storage mutation or automatic migration.
- Reviewed start or pause increments generation and retains every observation. Start requires explicit approval, a verified synchronous guard and exact reviewed state; absent state is explicit, not automatic fallback.
- Capture uses an opaque in-memory lease tied to one connection, owner, generation and original guard. A new connection or reload never resumes from stored running mode. Internally derive candidates using existing staging normalization, compare exact reviewed state in the transaction and only acknowledge on transaction completion. Stale contenders stop, no automatic retry. Check guard on request callbacks; abortPending/close/versionchange revoke leases.
- On logical capacity refusal atomically store limit mode and retain the prior stage. On quota, invalid packet, interruption or authorization failure revoke ephemeral permission; disk failure may prevent writing a durable stop marker. Stored running mode is descriptive only, never consent to restart. If commit completed before guard loss, report committed but not current; require new review.
- No persisted transferred flags, deletion or release, no source/API mutations. Preserve every staged row including repeated occurrence prefixes. Prototype logical limit remains 20,000 rows / 32 MiB estimated stage bytes, not a browser storage guarantee. The complete per-owner record is rewritten, so measure real large-state performance and quota before extending.

## Future dependencies

1. Native same-origin Chrome acceptance passed on 2026-11-30 with two independent tabs and synthetic data. Exact-state races, clean restart, quota, interruption, versionchange, corruption and both logical limits were exercised. Near-capacity writes took 404–420 ms for the final batches and 352–472 ms for limit writes in this run. [Native results](native-validation-2026-11-27.md#b-isolated-producer-persistence)
2. Identify supported producer-owned transactional storage and authenticated transport for desktop extension and Torn PDA; explicitly review sandbox/origin and manager isolation. If no safe boundary exists, stop rather than using non-atomic GM writes. A public-ID DOM bridge cannot grant authority. No credentials in fixtures.
3. Define reviewed migration from retained legacy observations, detect old-writer divergence, consent lifecycle and purge lineage. Missing/erased database must not trigger silent legacy fallback. No deletion of legacy rows.
4. Trusted transfer acknowledgment must bind exact selected canonical identities, producer generation, destination state and purge lineage. Direct presence is only a point-in-time observation; do not infer trusted cross-origin acknowledgment from it.
5. Only after these gates consider persistent transfer markers and UI integration. Release/eviction requires a separate reviewed policy and independently verified backup/readback, with transactional generation checks. No automatic release or gameplay automation.

See [native work order](log-local-backup-native-acceptance.md#native-acceptance-isolated-producer-persistence).


### Producer platform and transport design gate (2026-11-30)
Verified Codex checkpoint `9df5004b` on main: 11 docs-only changes, successful Pages deployment, 50 syntax/52 regression files/5 HTML fixtures passed; native producer and Timeline acceptance recorded in the native report. Legacy capture race reproduced 18/20; protected activation remains blocked. Added [platform and transport design gate](log-companion-transport-plan.md) with documented Chrome extension-owned IndexedDB candidate, existing GM compatibility, Torn PDA native storage assessment, manual file alternative, provisional trust/consent boundary and migration/purge prerequisites. Native desktop capability probe is next; PDA installed-device evidence remains separate. No new required installation, no production manifest or runtime mutation; no credential sharing, API requests, automatic collection, acknowledgment or release. Owner proof and independently trustworthy destination evidence remain unresolved. Account V4/V5 isolated transaction work can proceed independently.
