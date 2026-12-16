# Main-site arrival forecast adapter contract (V1)

Scope: docs/ only. Implementation checkpoint [a0b91e9](https://github.com/vagabond1215/TORN/commit/a0b91e90bee3c5f30cfa67ff61a96b17267496b5), draft PR #61. This is an internal pure contract, not a public API or approved production provider.

## Trust boundary

- `tornTravelForecast.forActions(snapshot, context)` uses an immutable empty production calibration registry. No runtime feed, account profile builder, persistence, polling or third-party transport is enabled. Actions invokes it with a null snapshot and current account/mode/clock; missing evidence is explicit, not zero stock. Direct raw candidate injection into actionModel was removed.
- `adapt(snapshot, context, policy)` is the pure testable contract. Only reviewed application code may supply policy and independent context. Never construct either from the untrusted forecast envelope, query parameters, localStorage, imported backups or third-party self-assertions. A future integration needs source identity/authenticity, permissions, CORS, rate limits, provider payload and prospective calibration review before editing the production registry.
- Synthetic policy in tests is never shipped as live eligibility. A qualified contract row is an input to shared policy, not authorization to travel or a guarantee of successful purchase.

## Contract fields

All times are UTC Unix milliseconds; currency fields are integer Torn dollars unless explicitly stated.

| Input | Required evidence |
| --- | --- |
| Envelope | schemaVersion 1, owner (positive account ID), producer, modelVersion, calibrationVersion, generatedAt, validThrough, rows (max 64) |
| Row | id, marketKey country:itemId, country, itemId, mode, quantity 1–99, source, sourceTimestamp, departureAt, arrivalAt, purchaseAt, returnBy, validThrough, kind watch/calibrated, fullLoadChance (null for watch, finite 0–1 for calibrated), successNet and failureNet for qualification |
| Reviewed policy | exact producer/modelVersion/calibrationVersion, status approved, validThrough, maxHorizonMs, exact marketKey/quantity/source scopes (max 64 per entry) |
| Independent context | now, owner, selected mode, profile owned by account (observedAt and validThrough plus route eligibility and capacity inputs for travel-model.js), marketEvidence (max 64 normalized stock/category/resalePrice/priceObservedAt/taxBps records), fundingContext and fundingSettings |

Use stock rows from the existing fresh country selection, not an incomplete country payload. Provide independently verified item category, recent resale price and tax assumption; reference prices alone cannot satisfy a live approval review. Mode/profile evidence must cover return and capacity evidence must cover purchase; the caller owns these validity assertions and must verify them. Adapter rejects source observations, profile or price evidence older than five minutes, future evidence, expired departure or contradictory modeled economics. It requires exact travel-model itinerary (3% buffer per leg, 120-second shopping stop); probability scope covers modeled purchase time. Free Business eligibility can be represented by the travel model, but existing main-site Actions still excludes Business pending a verified live contract. Distinct duplicate rows with the same market/mode/departure, or repeated row IDs, are all rejected.

Expected net is p times modeled success net plus (1-p) times no-purchase failure net (negative fare, zero for free modes). No partial purchase, sale certainty, extra loss, resale volatility or racing skill opportunity cost is modeled. Funding uses existing opportunity-funding advisory, not an eligibility override. A live cash/reserve producer and qualified-trip funding/provenance display are still required.

## Outputs and integration

- Overall status unavailable/invalid/stale/watch-only/qualified; per-row status/reason, candidates array containing only qualified rows. Mixed snapshots can contain a valid candidate plus rejected rows; overall qualified does not validate the rejected rows.
- Candidate includes the existing opportunityDecision fields plus exact market/quantity/mode, arrival and purchase times, provenance and funding. Evaluator retains existing risk floor, minimum expected trip profit, elapsed-hour rank, hard commitments, protected Xanax delay, Energy, war, race and recovery constraints. Future departure windows outside the evaluator's immediate one-minute window are not promoted.
- No observed stock value or historical restock statistic is mapped to fullLoadChance. Watch-only evidence is not passed as a candidate. Primary and secondary Actions remain timing/review-only in production. A future live producer must also address forecast expiry/reassessment and explicit funding/provenance presentation before activation.

## Validation

At implementation checkpoint a0b91e90bee3c5f30cfa67ff61a96b17267496b5, four suites executed from committed source in a connector-adapted CommonJS/assert harness: travel-core 181, travel-history 38, travel-forecast-adapter 68, activity-opportunity-arbitration 71 = 358 assertions passed. The adapter test exercises actual normalized stock/route/economics and extracted opportunityDecision; actionModel wiring is checked by source assertions, not a full browser invocation. The harness supplies require, fs reads, path joins, console and an injected require for the scheduler's date-format fallback. New and changed JS parsed. Native commands to run: `node docs/tests/travel-core.test.cjs`, `node docs/tests/travel-history.test.cjs`, `node docs/tests/travel-forecast-adapter.test.cjs`, `node docs/tests/activity-opportunity-arbitration.test.cjs`. Native Node, full regression suite, browser/authenticated account tests, live provider/transport, real forecast calibration and performance remain unverified. No push/PR workflow runs were returned for implementation checkpoint; no CI pass is claimed.

Next independent slice: racing eligibility and duration evidence, progression/skill value review, then combined rehab and merchandise only with safe timing and qualified evidence. Keep PRs #44/#46/#60 and faction #23–27 untouched. No merge or deployment.
