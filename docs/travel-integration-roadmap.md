# Web companion travel integration plan

Reference only: RainMeter Projects/Travel Assistant, repository commit 847f55456aa327a0b42ceda8791d34dc476368db. The existing Rainmeter project is not modified. Its current acceptance status does not transfer automatically to the web companion.

## Current web behavior
- All item-specific event shopping recommendations require a full user-confirmed load. No partial loads to satisfy a shortage or fit a budget. An event shortage identifies a candidate, excess quantity is explicit and may be kept or sold. Event priority ranks actual missing units filled per minute; net-worth focus uses estimated full-load market-cost savings, not realized profit. Existing protected commitments, cash reserve and growth checks remain.
- Static destination/shop costs and modeled flight durations remain estimates. No stock-at-arrival prediction is implemented yet. Do not represent a reference price as observed stock or a flight as guaranteed profitable.
- User-confirmed capacity remains the source of truth until live capacity resolution is ported and validated.

## Reusable source material (Rainmeter subtree)
| Reference | Web integration |
|---|---|
| config/countries.json | Eleven destinations, provider codes, four flight modes, durations, costs and base capacities. Preserve verified dates and distinguish free modes from unresolved business ticket cost. |
| config/travel-modes.json, config/travel-perks.json | Mode eligibility, faction excursion and travel-cost perks, job perks and category-specific capacity. |
| @Resources/Scripts/CurrentCapacity.ps1, TravelProfile.ps1, TravelContext.ps1 | Port as pure JS logic with fixture parity; keep general and flower/plushie capacity separate, account for unknown perks and current flight state. |
| config/providers.json, docs/PROVIDER_DISCOVERY.md | Prometheus structured stock primary, YATA fallback; validate browser CORS, permission, rate limits and payloads before enabling. Weav3r external verification only unless a suitable structured contract is verified. DroqsDB and historical endpoints are candidates, not enabled sources. |
| config/foreign-item-categories.json, foreign-market-overrides.json, LocalCatalog.ps1, ItemMetadata.ps1 | Country + item ID market identity, category mapping, removed relationships, broad catalog. Keep observation, active, eligible and visible sets separate. |
| OpportunityState.ps1, ResalePriority.ps1, ResaleQueue.ps1, OptimalRoute.ps1 | Full-load economics, domestic listing reference, sale fee, trip time, per-hour comparison. Port logic and tests rather than Rainmeter's UI. Do not revive the retired single OPTIMAL card. |
| CycleAnalytics.ps1, CycleAnchorReconciler.ps1, WindowPlan.ps1, WindowPlanRefiner.ps1 | Observe actual restock/sellout bounds, freshness and current-cycle/Safe/Best timing. |
| StochasticForecast.ps1, StochasticCalibration.ps1, MultiCycleChanceBridge.ps1 | Shadow-only multi-cycle forecasting and calibration; narrow production bridge only after parity and calibration. Never present a predicted transition as observed. |

## Staged implementation
1. Shared travel data/model: import reviewed, public configuration into docs or a build-time generated artifact, add provenance and parity tests, avoid duplicate hardcoded tables. Keep Rainmeter runtime data and secrets private. Do not read local settings.
2. Capacity, fare and itinerary engine: resolve live travel mode, luggage, job, faction, category bonuses, event modifiers, energy room, next protected training/war/race/manual commitment. Expose full-load economics, return deadline and estimated cash to Home, Events, Calendar and future Travel workspace.
3. Live foreign stock: verify documented structured endpoints, use provider timestamps and deduplication; preserve a five-minute current-stock freshness boundary from the existing project. Read-only fetch on foreground refresh with at least provider minimum poll interval; do not share Torn keys with third-party feeds. If browser CORS prevents direct access, choose an opt-in userscript adapter with narrowly scoped grants or a future hosted read-only service. No hidden scraping or automation of purchases/flight.
4. Full-load selection: if a single desired item cannot fill a load, consider verified same-destination alternatives, category-specific capacity, total cash, and expected net sale margin. Use exact total quantities, no partial-trip fallback. Distinguish current stock from likelihood at arrival. No stock guarantee; abstain when evidence is inadequate.
5. Durable stock history and restock forecasts: static GitHub Pages cannot continuously collect data while closed. Use bounded browser history (IndexedDB) for foreground observations, a verified historical API, or an explicit hosted collector if continuous history is desired. Keep source time, censored depletion, transition bounds and country:item identities. Existing repository seed observations/cycles files are empty; the empirical dataset described in FORECASTING_FINDINGS.md is a local runtime archive, not accessible through this checkout. Do not synthesize training history.
6. Dedicated Travel page and shared event recommendations: current stock, full-load costs, net profit, profit/hour, recommended leave/arrival/return windows, freshness and chance of a full load. Reuse existing UPCOMING / PROFIT / PROFIT/HR concept rather than duplicating separate engines. Link from Actions and scheduling, no automated flight or purchases.
7. Validation: replay Rainmeter deterministic fixtures in JS, prospective no-future-leakage forecasting, independent confidence calibration, verify provider contract and browser behavior, confirm no interference with training/war deadlines. Keep existing Rainmeter installation independently usable.

## Evidence and limits
The Rainmeter implementation status (2026-09-02) describes stochastic-v1.1 as shadow-only except a restricted earliest-arrival multi-cycle fallback. The forecasting findings (2026-08-25) report 34,704 local observations and 2,896 completed-cycle records; the rolling median-8 restock baseline outperformed tested regressions, while availability-duration models require calibration. These are prior project findings, not a fresh evaluation. Browser transport/provider availability, data rights and runtime parity must be verified separately.
