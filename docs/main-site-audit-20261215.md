# Main companion development audit and continuation brief

Audit baseline: 149e8a0aa1891c448cec89e7806d9455366110b2 (main), 15DEC2026 TCT. Scope: docs web companion, not Rainmeter or Faction Ledger standalone implementations. Source inspection of route dispatch and workspace renderers; connected read-only browser text inspected Racing > Garage only. This is an initial source audit, not a complete visual or authenticated test. Do not treat legitimate empty inventory, archive coverage gaps, permission limits, or hidden DOM content as defects.

## Findings and proposed sequence

| Priority | Surface | Evidence / action |
|---|---|---|
| P0 | Shared formatting and route navigation | guide.js has explicit renderers for the main route set; Faction retains a generic header plus logs. Check focus target exists on each route, selected tabs, data refresh scope, responsive overflow, theme and date helpers. money-guide.js history still renders r.day and slices formatted time with slice(11,16), a regression risk after DDMMMYYYY. Replace brittle slicing with dedicated date/time formatting; search all display paths, preserve ISO storage keys. |
| P1 | Racing Garage / Overview | Connected browser shows populated garage with long lists of installed parts; racing-guide.js garage renders nickname + model (duplicates if equal), 11 stat tiles and list per car. Compact car/art/class/active summary, expandable grouped installed upgrades, comparison, removed-car filter, and meaningful next actions. Overview explicitly lacks confirmed class/license/points; verify permitted data before adding. |
| P1 | Attacking > Targets / Equipment & Perks / Overview | attacking-guide.js saved targets are manual player IDs and notes; Overview mainly stats and navigation prose. Build practical user-managed scouting/review and equipment comparison using authorized evidence. Read companion-overlay-roadmap.md; provider access, freshness and consent before integration, no automated targeting/attacks. |
| P1 | Money > Banking / Cash Flow Plan / History | money-guide.js banking is observed balances, maturity and bank link; cashflow is manual weekly projection; history is paged daily balances. Add useful scenario comparisons, compact charts and source-aware cash-flow analysis only where records establish receipts/expenses. Keep realized and valuation distinct, avoid duplicating Stocks. Wallet shortfall advisory. |
| P1 | Faction / War | guide.js Faction uses legacy generic header and faction-log; war-intelligence-ui.js explicitly lacks chain milestone attribution and still uses stacked panels. Review docked navigation, member/combat filters, actionable matchup and verified chain evidence. Keep faction access and ledger/payout accounting boundaries intact; no changes to standalone Faction Ledger. |
| P2 | Checklist / Tools / Stocks / Inventory | roadmap.js stacked beginner milestones, manual daily resets; tools-guide.js stacked headings/device filter/cards; guide-features.js stocks filter/sort panel and inventory category grid. These are populated, not blank. Review compact daily checklist, grouped progression, contextual tool categories, stocks opportunity/holdings presentation, inventory load/freshness and equipment detail. Reuse rather than rebuild working controls. |
| P2 | Events | event-walkthrough.js has detailed Christmas guide but other annual events have short plans. Enrich selectively with verified rules, direct actions, reward examples and useful calculators; no fake data or tabs for symmetry. Trade pages exist for seven event types; foreign stock and historical pricing deferred. |
| P2 | Calendar / Log / Stats / Merits / Education / Jobs / Crime / Faction Management | Dedicated implementations exist, with extensive prior functionality. Enumerate every actual subtab in browser, compare guest/connected/empty/stale/denied data and validate dense tables, forms and action links. Durable Log native acceptance and source coverage remain important; do not bypass staged safety gates. Check Crime income/nerve and actual result coverage; Jobs company catalog/perks, Education planner/prerequisites, Stats training/history, Merits awards/planner. No unsupported claim that these are empty. |

## New-thread execution instructions

Use exact repository vagabond1215/TORN, main, web companion docs only. Read root AGENTS.md, current development-handoff.md and development-roadmap.md (recent entries), this audit, companion-overlay-roadmap.md, and relevant module/fixture files. Refresh main and verify open work before editing. Travel Planner backend/forecasting is parked; read travel-integration-roadmap.md only for constraints, no hosting or Rainmeter changes. 

Perform a systematic route/subtab audit with native browser interaction when available. Record content status (complete/thin/missing/formatting/blocked by data) and actionable defects, not source size or screenshot guesswork. If browser is read-only, report limitations and use deterministic fixtures; never claim visual/native tests not performed. Start with shared date/focus regression and Racing Garage/Overview, then advance by severity and observed user value. Implement actual improvements, do not merely add a roadmap or ask for confirmation at each step. Maintain compact docked titlebar/page tabs, restrained Torn-style visuals, meaningful art, concise labels, expandable secondary detail, dark/light and responsive layout, DDMMMYYYY and TCT/local settings. Preserve account preferences, data provenance, local storage, recovery/consent, permission boundaries, API TTLs and existing functionality. No fake numbers, speculative live data, API keys in repo or game automation. No hosting migration.

Use the current model selection available in the new thread (GPT-6.2 High thinking if offered for audit/implementation; choose higher effort for persistence/accounting changes). Run native docs/run-regression.cjs where feasible, targeted fixtures and live browser acceptance; describe exact limitations. Use focused PRs, cache-bust edited scripts/styles, merge only reviewed/tested changes, check GitHub Pages status, update handoff/audit as work progresses. No edits to other repos or independent subtrees. 


## Follow-up segment (15DEC2026 TCT)
- Confirmed Money History ISO day / fixed-offset time defect; addressed with shared UTC date/time display functions. Regression fixture checks exact history cells, midnight and afternoon times, and unchanged internal day keys.
- Added defensive route focus fallback for missing headings. Route-by-route keyboard testing remains outstanding.
- Connected read-only Racing Garage text confirmed active/removed vehicles, duplicate names and numerous installed parts. Compact summaries, grouped parts, optional removed vehicles, comparison and existing-tab action links implemented. Artwork and live driver class/points remain unverified; no unsupported data added.
- Adapted date, Money and Racing fixtures passed 83 assertions; syntax compilation passed. Native checkout unavailable (DNS), full suite, native visual/interaction and post-deploy verification remain open. Other routes not yet comprehensively audited. Do not conflate fixture coverage with authenticated acceptance.


### Racing content and UI follow-up (15DEC2026 TCT)
Detailed plan: [main-site-content-ui-plan-20261215.md](main-site-content-ui-plan-20261215.md). Progression now separates manual current point scenario from lifetime planning; class advice collapsible. Tracks cross-references active owned models and catalog-confirmed critical parts, existing scoped refresh reused. History adds filtered track/model performance groups with unknown-outcome exclusions, raw lap units and partial skill. 72 adapted assertions passed; native visual, keyboard, full regression and actual live data acceptance remain open. Artwork and live driver class/points not guessed. Next Attacking, then remaining plan priorities.


### Attacking content/UI segment (15DEC2026 TCT)
Implemented searchable account-local target review directory, exact-ID retained encounter links, source-aware readiness guidance, reported equipment ratings and filtered opponent comparisons. Existing data/access paths preserved. 55 adapted assertions passed. Authenticated gear fields, interactive layout, storage concurrency and provider integrations remain outstanding; no third-party requests or game automation. Next Finances (Money, Banking, Cash Flow, History, Stocks).


### Finance ROI and risk/reward segment (15DEC2026 TCT)
Bank quote and ROI comparison, protected funding capacity, next-block stock yield and price stress, cash/item/passive/unpriced separation, manual multiweek cash flow implemented. 59 adapted assertions passed; actual rates, fees, historical stock risk and realized cash not inferred. Native acceptance and history visualization outstanding.


### Finance allocation and history follow-up (15DEC2026 TCT)
Capital allocation and protected funding totals, break-even and bank-comparison price movement, conditional passive valuation, reinvestment illustration and observed-day history chart/filter implemented. 89 adapted assertions passed; native acceptance pending. Historical stock risk and realized receipts remain blocked by evidence, not inferred from balances.


### Stock risk evidence and concentration (15DEC2026 TCT)
Implemented bounded stock-specific archive using existing catalog refresh, sample-based risk with coverage/minimum count, and complete-portfolio concentration. 114 adapted assertions passed. Native storage, authenticated and visual acceptance pending; actual historical results depend on future successful observations, not retrospective backfill. No actual income attribution inferred.


### Finance decision review (15DEC2026 TCT)
Implemented review prompts and ranked investment comparison modes, explicit budget confirmation, freshness-gated funding fit, bank state and reserve shortfall. 139 adapted assertions passed; native acceptance pending. Actual income and expenses deferred by documented Log evidence gates, not silently treated as zero. Next Faction/War.


### Faction leadership and treasury segment (15DEC2026 TCT)
Implemented Overview, readiness evidence counts, combined roster filters, current scope and existing ledger liquidity diagnostics. 112 adapted assertions passed; authenticated/native validation pending. Member status is not combat readiness; treasury values are observations and local planning only. Next War contributions and profitability.


### War efficiency and profitability (15DEC2026 TCT)
Observed faction efficiency and draft per-hit/usage/margin review implemented; 226 adapted assertions passed. Actual realized profit and milestone attribution remain unverified. Native acceptance pending. Dedicated main-site thread handoff created.


### War milestone evidence and selected historical review (15DEC2026 TCT)
Implemented provisional milestone-counter and chain-window association, conflict and coverage labels, and selected completed report versus observed member contributions. 257 adapted assertions passed; official chain bonus attribution and actual realized profit remain gated. Native acceptance pending.


### Crime shared focus and scenario economics (15DEC2026 TCT)
Baseline c344fba096024f63cd292decae159b82a7c7a7d2; #54 Pages successful. Existing global Focus/Interests/Jail Risk/Financial Risk/OD Risk reused; Overview/Planning goal mapping, qualitative risk scope, recent Nerve and commitment review, account-local manual cash/item economics and observed success share/Nerve coverage. Home crime review honors explicit crime/completion focus or Crime/OC interest, status and recovery hold; explicit override above Jail Risk labeled. No new endpoints, no travel/consumable implementation change beyond manual crime review. 78 adapted assertions ({"tests/crime-workspace.test.cjs":40,"tests/action-prompter.test.cjs":38}); native/full suite/authenticated validation pending. No actual financial Log or critical-failure inference. Next named scenario comparisons and progression/unique evidence, coordinate scheduling with parallel travel thread.


### Crime comparisons and Nerve headroom (15DEC2026 TCT)
Baseline fe722648514055ed53e2fa2de66234e0aba26fc4; #55 Pages successful. Three crime-category manual batch slots (legacy slot 1 preserved, operation-based per-slot update), cash/total/downside item valuation ranking, separate Nerve headroom scenario with recent observed bar, explicit duration/reserve, floor/ceil tick uncertainty and protected-commitment notes; no flight scheduling or automatic action. Progression filters use existing Jail Risk, preserve unknown skills/uniques, show remaining reference count only. 98 adapted assertions ({"tests/crime-workspace.test.cjs":60,"tests/action-prompter.test.cjs":38}), source syntax compiled; native/full suite/authenticated validation pending. No new endpoints; no verified actual profitability, CE or critical-failure inference. Next equipment cost/benefits, event/merit/job/education ties, then Inventory. Coordinate cross-activity optimization with travel thread, no travel branch edits.


### Crime resource efficiency and progression benefits (15DEC2026 TCT)
Baseline 3ad6d51ab4953077736fc2b00975d4803332d393; #56 Pages successful. Crime Planning equipment filters by crime, existing Jail Risk, confirmed missing, unknown/retained or below reference skill. Per-item cost and status only, no aggregate required-purchase assumption. Account-local manual equipment incremental net cash payback and consumable cost per nominal/usable Nerve, potential wasted Nerve and entered cooldown; no automatic approval or event multiplier. Progression benefits link exact PSY3690 completion when catalog matched, reported Crime Progression merit, Federal Judge and faction/OC references, existing recurring alcohol/Cannabis event catalog. Existing safeguards and API demand unchanged. 163 adapted assertions ({"tests/crime-workspace.test.cjs":75,"tests/action-prompter.test.cjs":38,"tests/crime-inventory-ownership.test.cjs":50}), source syntax compiled; native/full suite/authenticated acceptance outstanding. No verified actual profit or hidden CE inference. Next Inventory completeness and purchasing review; coordinate scheduler integration with travel thread.


### Inventory activity reserves and restocking (15DEC2026 TCT)
Baseline d8e87b71d4ba1cbd1335fc8fe53c72331e6bbdc2; #57 Pages successful. Existing inventory category tiles/disclosures/gear and on-demand requests retained. New account-local additive item/purpose reserve planner for ordinary catalog stacks; exact ID/category and complete recent observation required, duplicate/individual/ambiguous quantities unknown. Independent per-item restock/above-reserve/stack valuation only with recent catalog, combined totals suppressed for unknown inputs; reviewed Money funding capacity read-only, no purchases, sale approval, or scheduler changes. 26 adapted assertions passed; source syntax compiled, native/full suite/authenticated acceptance pending. No new API requests. Next inventory search/coverage and resource planning usability, then Jobs/Education. Parallel travel untouched.


### Inventory search, evidence and reserve usability (15DEC2026 TCT)
Baseline 2d21919a65158bdd48c11f6017fbb42b47802964; #58 Pages successful. Inventory adds search over loaded item names/exact IDs and observed row state, category coverage and conservative recent complete ordinary stack catalog subtotals (priced subset labeled; no net worth or gear valuation), direct reserve edit/cancel and name/shortage/cost/shared-focus sort, per-category TTL. No bulk requests, purchase/sale authorization or scheduler changes. 45 adapted focused assertions passed, syntax compiled; native/full suite/authenticated acceptance pending. Next consumption forecast and collection/equipment review, then Jobs/Education; parallel travel untouched.

### Adaptive live training opportunities (16DEC2026 TCT)
Baseline 3da23aaa01ef2ef60b7e93d3ed9aeb7971e4eaf4; main Guide docs/ only, independent of PR #60 and travel research. First implementation slice: live Maximum Energy no longer requires the old multi-Xanax template. Separate immediate Xanax, refill, candy and Xanax+candy candidates compete with natural and structured jumps under existing build, budget, inventory, risk, war and deadline checks. Wait only before an immediate batch, never deliberately past a full natural bar. Natural training can display the next action without a persisted Start/session; paid batches retain existing short tracked confirmations for expenditure/recovery, and the Steps tab is reserved for structured execution in the normal active view. Keep existing custom/legacy sessions and comparison templates; allow Candy Training label in existing V1 validation, no new schema version. Forecast still uses bounded pairwise segment search, conservative fixed quarter-hour safety margin, and existing source/refresh cadence; arbitrary hybrid search, measured candy duration, automatic rolling forecast on all live events, and scheduling refinements remain follow-up. No game automation or new API endpoints. Native full/browser/account verification and deployment pending; do not merge before review.

Follow-up verification: 24 adaptive and 65 existing live optimizer assertions executed against repository sources using an adapted Node-style fixture harness; changed JS parsed. Synthetic capped-energy/cooldown, ready Xanax, ready refill, held candy with drug restriction, keyboard selection and calendar grouping checked. The reset wait now compares with actual first lost regeneration tick instead of assuming full bar loses Energy immediately. Native browser, full Node suite, realistic long-horizon performance, connected-account and deployment checks still pending.

### Adaptive candy execution window (16DEC2026 TCT)
Immediate live candy batches now use quantity-based safety: assumed 2s/item + 15s for gym interaction + 10s margin, not measured player speed. Available slots and held stock determine the estimate, with the final-item-at-cap rule preserved. A small batch that fits the remaining quarter-hour proceeds without the previous fixed four-minute wait; larger batches wait past reset only when the delay fits before lost natural regeneration and the activity cutoff. Otherwise the optimizer can choose natural training. Tracked immediate candy actions and recovery replay use the same timing function; legacy structured jumps and Stats comparison templates retain their old reset policy. Estimated duration is a readiness/cutoff guard, not time advanced in gain simulations; real consumption and latency are not measured. No new API requests or storage fields. 122 adapted assertions passed across adaptive, live optimizer and compact summary tests; JS parsed. Full Node/browser/account validation, measured timing, hybrid search and paid accounting remain pending.
