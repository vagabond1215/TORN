# Companion producer platform and transport design gate

Scope: vagabond1215/TORN, main, docs/ only. Baseline 9df5004b. Architecture recommendation and test work order, not an approved production cutover. Existing userscript installation and behavior remain unchanged.

## Evidence and constraints

The isolated producer store passed the 2026-11-30 Chrome two-tab, restart, quota, and logical-limit tests. That validates transactional state on one origin, not storage owned by Tampermonkey, Torn PDA, or a browser extension. The live script still uses GM storage and a DOM snapshot bridge. The Guide's current verified owner is a necessary constraint; a page-supplied player ID is not authentication. No API keys, cookies, credentials, new API selections, remote uploads, autonomous capture, or gameplay actions.

Platform documentation reviewed 2026-11-30:

- [Chrome storage and cookies](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies): extension contexts can use their own IndexedDB; content-script web storage belongs to the host page. Candidate: an optional extension service worker as producer authority. Not an endorsement of a new required installation.
- [Chrome messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging) and [extension security](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure): validate sender and input, treat content-script messages as untrusted. No public message may authorize irreversible operations.
- [Tampermonkey value API](https://www.tampermonkey.net/documentation.php?locale=en&q=GM_values): get/set, bulk operations and change listeners are documented; no conditional compare-and-swap transaction is documented. A bulk write or remote change notification is not proof of atomic read/compare/write.
- [Torn PDA native storage](https://github.com/Manuito83/torn-pda/blob/master/userscripts/TornPDA_Storage.md): asynchronous app-backed per-script storage, 10 MB default adjustable quota, usage reporting and batched set with quota refusal. Namespacing is not a security sandbox. A conditional transaction is not documented. Confirm installed version and actual behavior; do not assume parity with desktop GM or browser IndexedDB. App cache clearing, uninstall and whole-device recovery are distinct events.

## Platform choices

| Candidate | Role | Gate |
| --- | --- | --- |
| Chrome/Edge optional MV3 extension | Producer-owned IndexedDB and privileged command boundary | Verify isolation, lifecycle, actual browser compatibility, and user-approved enrollment. No manifest distributed or permission expansion until reviewed. |
| Existing GM script | Preserve current compatibility; evaluate read-only reviewed export | No durable authoritative producer writes using get/set alone. Do not claim unlimited or lossless legacy capture. |
| Torn PDA | Evaluate native script storage and manual transfer fallback | Confirm conditional write or proven single-writer mechanism across tabs and restarts. Namespace/quota alone insufficient. Default quota may be lower than prototype bounds. |
| Explicit local file | Portable recovery/transfer candidate for platforms without trusted direct transport | Separately review source-specific codec, picker and exact import; never treat manual download or a file as permission to prune. |

A portable path that does not depend on an extension is desirable. Existing Guide-side unified encrypted archive codec/readback is not a producer export codec; do not silently reuse its format for a different source authority. Do not require a new extension or obsolete current scripts as part of the capability probe.

## Trust model and provisional command boundary

- Prefer extension-owned UI for enrollment, consent and reviewed operations. Verify installed script/extension context, exact allowed host/path, top-level document and sender/session lifecycle. Bind owner through a separately reviewed proof of Guide's verified account and explicit user approval; do not pass the API key. DOM-derived identities and observations remain untrusted inputs, not a proof of account ownership. The mechanism for independently validating the owner without increasing API exposure remains unresolved.
- Producer authority internally validates and builds transitions; reuse the existing record validators and bounded staged observation protocol. Do not accept caller-supplied next state, arbitrary destination URLs, storage keys, network actions or generic privileged commands.
- Separate commands: review/status, approved start/pause, capture from approved focused own-log document, and explicit bounded transfer preview. Any state change uses exact reviewed record/generation within the authoritative transaction. Session authorization expires on navigation, owner/epoch change, reload, worker restart or cancel. A disconnected or uncertain request requires review, not automatic retry.
- For the first transport proof, export only synthetic, bounded batches and keep every producer row. Test a privileged channel with sender metadata and a private connection-bound request ticket; reject unknown versions, malformed, oversized, foreign, stale and replayed requests. The public Guide DOM may display data only after its own authorization and must not control producer mutations.
- A Guide-side read transaction proves presence only at that instant. A message carrying its result, even signed or MACed after accepting untrusted page data, is not independently trustworthy. An authenticated transport cannot repair untrusted destination evidence. Keep transfer marking and release disabled until a separately verified destination/acknowledgment boundary exists. No API key, passphrase, or reusable privileged secret in DOM messages, files, diagnostics or commits.

## Migration and purge design prerequisites

Maintain separate versioned producer namespace and reviewed exact legacy source snapshot. Preserve original GM/PDA data. A newer owner record never silently falls back to legacy after deletion, unavailable storage, downgrade or failed migration. A missing installation marker can be indistinguishable from first use after total erasure: require explicit enrollment/recovery review; do not assert that local storage alone can detect all resets.

Propose a producer incarnation ID and monotonically advanced consent/purge generations, plus Guide companion archive incarnation and purge lineage, independently stored at authoritative boundaries. These are design fields, not current schema. Bind transfer review to both exact states, selected canonical IDs and source observation provenance; any changed lineage invalidates pending requests. Retain tombstone/generation history for any future explicit purge. Define behavior for historical rows with no trustworthy pre/post-purge provenance; keep them quarantined for review, not automatically resurrected. Old code cannot be forced to obey new fences. Isolate legacy data and report divergence; never overwrite it or merge it silently. No deletion API in this design phase.

## Next executable validation

1. Desktop: build a disposable unpacked MV3 capability probe under docs/tests/manual only, using a synthetic isolated extension namespace and loopback fixture origins. No actual Torn access, new production manifests, live script changes, persistent user data or permissions beyond the disposable probe. Demonstrate storage belonging to the extension rather than the pages, shared authority across two origins/tabs, transactional CAS and service-worker suspension/restart; reject messages from foreign origins, frames, spoofed owner, unknown command, stale/replayed ticket, lost consent and document changes. Measure bounded transfer sizes, quota and interruption; verify both stores retain exact prior records after failures. Do not claim trusted acknowledgment.
2. Torn PDA: document installed-version capabilities and native test prerequisites. Use a separate disposable script namespace with synthetic values only; do not delete arbitrary keys or change installed Companion. Check async storage, actual quota, independent tabs, conditional-write support, crash/restart and script isolation. If unavailable or not safely verifiable, record blocked; no simulated result as native evidence. No API key placeholder or network call.
3. Keep account V4/V5 transaction and migration fencing independent. Next protected account implementation remains isolated ordinary calendar mutations and reviewed cutover design; the reproduced legacy race prevents activation.

Record actual platform and browser versions, commands, exact evidence, limitations and any defects in the native report and plans. All protected persistence, producer integration, durable acknowledgment, record eviction, automatic collection and gameplay automation remain gated.
