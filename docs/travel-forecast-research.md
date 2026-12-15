# Travel forecast research and thread handoff

Date: 2026-12-15 UTC. Scope: TORN City Guide `docs/` travel only. No Rainmeter, Faction Ledger, existing UI, scheduler or hosting changes.

## Resume checkpoint
- [PR 43](https://github.com/vagabond1215/TORN/pull/43) merged at 90516b8; standalone config/model/stock/history modules.
- [PR 44](https://github.com/vagabond1215/TORN/pull/44) open, ready for review at 9fbf5c402ad6fcd9d7a61d542784b5564bdb8adc. Expands load thresholds to 1–99 and isolates providers. Prior connector JS test run reported 181 core + 242 history assertions passing, not native Node/browser.
- Next: independent research/backtesting harness before opportunity engine. Do not enable live collection or calibrated probabilities yet.

## Source manifest (verified from uploaded JSON in current session)
TornW3B / Weav3r historical chart endpoint discovered in browser Network Fetch/XHR. Japan Xanax: https://weav3r.dev/api/travel-stock/history?country=jap&itemId=206&range=30d . Cherry Blossom: same endpoint itemId=277; both received flower exports are ~24h even though 30d requested in conversation. Direct programmatic access, terms, redistribution permission, CORS and polling limits not verified. Raw snapshots not committed; retain originals locally and reacquire with permission. No keys/cookies needed in handoff.

| snapshot (UTC time in upload name) | SHA-256 | bytes | first / last stock observation UTC |
|---|---|---:|---|
| Pasted text(20261215-064844).txt | 8c0b8e7b650d054b9e1b32f7f44617720d8ed2155b83201dfd9d50bff6723071 | 11245421 | 2026-11-15 06:16:04 / 2026-12-15 06:15:02 |
| Pasted text(20261215-065002).txt | 67b534f45df3cedad5fd3e5e30f149aea7a3e1239b6f594f3f7d91e3a18c6716 | 132777 | 2026-12-14 06:40:06 / 2026-12-15 06:40:04 |
| Pasted text(20261215-065133).txt | 1268bdfc5d430699f040f163db4629287341cb8f6c92b0e97121ac48fcdca191 | 132969 | 2026-12-14 06:46:02 / 2026-12-15 06:48:02 |

Schema: root analysis.stockTimeline [{time,quantity}], costHistory [{time,cost}], restockEvents, depletionEvents, aggregate statistics. Do NOT train on aggregate fields calculated at export time. No source ID per stock observation; never infer provider identity from order. Original files are ChatGPT uploads, not repository files. Latest flower snapshot overlaps prior one; do not treat them as independent days.

## Verified descriptive counts
| metric | Xanax 30d | Flower first | Flower latest |
|---|---:|---:|---:|
| raw stock rows | 74597 | 1154 | 1156 |
| unique timestamps | 41341 | 1154 | 1156 |
| conflicting timestamps (distinct quantities) | 1021 | 0 | 0 |
| unambiguous timestamps | 40320 | 1154 | 1156 |
| unambiguous quantity >=28 | 855 | 976 | 971 |
| sampled full-load availability % | 2.1205 | 84.5754 | 83.9965 |
| cost rows | 26334 | 1 | 1 |
| provider restock markers | 46 | 4 | 4 |
| provider depletion markers | 38 | 5 | 5 |

Counts recomputed by parsing all three originals, grouping stock rows by exact timestamp, rejecting groups with >1 distinct quantity, counting groups with quantity >=28. Sampling rates are not time-weighted availability or forecast success. Source aggregate Xanax cadence 120 min, 81 samples, confidence 0.419753; flower 60 min, 107 samples, confidence 0.869159. Those fields describe provider analysis, not independently validated accuracy. Flower price constant 500. Browser snapshot displayed Xanax ~1 minute sellout and flower 163 minutes; descriptive projections only.

## Prior thread experiment reports (historical claims, NOT independently reproduced)
Preserve these numbers for continuity, but do not use as release evidence: earlier responses did not retain executable code, prediction rows or tool execution logs. Reproduce from originals with explicit rules before trusting. Prior audit reported 151 zero-involving conflicts, median gap 60s, max gap 15m, 15 clean availability cycles (upper bounds ~1.2–4m), 25 clean replenishment delays, median 117.4m. Clean subset likely biased.

A: next recorded restock; 8 initial intervals, 37 walk-forward predictions. MAE / RMSE minutes / within 6m counts:
| model | MAE | RMSE | within 6 |
|---|---:|---:|---:|
| fixed 120m |765.6|1194.7|2|
| rolling median 8 |709.9|1002.6|0|
| rolling mean 8 |735.3|965.0|1|
| expanding median |641.3|1000.5|0|
| regularized regression |679.2|1028.6|0|

B: anchor to observed sellout, 25 qualifying delays, 17 holdouts; midpoint scoring:
| model | MAE minutes | within 6m | within 1m |
|---|---:|---:|---:|
| fixed 120m |11.00|5/17|0/17|
| rolling median 8 |12.38|5/17|1/17|
| rolling mean 8 |15.06|9/17|1/17|
| expanding median |11.88|6/17|0/17|

C: rolling linear depletion on first flower export, 30m lookback, >=8 observations, no upward stock or gaps >5m, 15m minimum departure spacing, 28-item target. Arrival inferred from agreeing bracketing observations. Reported results:
| mode | flight min | eligible | recommended | success among recommended | failed among recommended | overall accuracy % |
|---|---:|---:|---:|---:|---:|---:|
| business |64|64|50|48|2|90.63|
| WLT |107|63|43|38|5|73.02|
| airstrip |149|62|36|30|6|59.68|
| standard |213|58|23|17|6|39.66|

Prior thread reported only two eligible Xanax regression tests per mode, no positive predictions. These are hypotheses for reproduction; do not claim actual trip success. Overlapping test windows share cycles. Previous flower metrics not applicable to latest export.

## Engineering implications and acceptance criteria
- Observed flower anomaly 2026-12-14 13:34:02 quantity 8687, 13:35:04 zero, 13:37:02 quantity 8590. Quarantine ambiguous transitions; do not retrospectively remove genuine brief stockouts or use future observations as features. A zero is not automatically a reliable sellout, especially in mixed-source history.
- Duplicate timestamps collapse only when quantities agree; conflicting timestamps break continuity. Missing is unknown, not zero. Observation gaps >5m break clean-cycle learning. Preserve retrieval and source observation times separately when available; historical export lacks retrieval times and source identity, so do not promote into production source-bound reducer.
- Use interval-censored restock, depletion and load-threshold crossings. A 1–6m stock window may disappear between samples. Do not treat consecutive recorded restock markers as exact cycle cadence; missed events inflate intervals. Sellout-to-restock duration is different from restock-to-restock.
- Fast market: empirical restock-delay distribution, multiple future cycles, departure lead time, waiting tolerance and uncertainty. Slow market: compare rolling regression, robust/weighted slopes, survival model and hybrid. Select by out-of-sample market behavior, not item name.
- Build standalone offline harness accepting saved JSON; export manifest, cleaning audit, per-prediction rows and metrics JSON. No network or storage side effects. Test chronology, duplicates, conflicts, gaps, ambiguous outcomes, no future leakage, censored cycles and insufficient evidence.
- Replay at actual departure horizon for each mode, normal/book Japan minutes 213/160,149/112,107/80,64/48. Include purchase buffer, return deadline, capacity 1–99, unknown arrivals, precision/recall, coverage, failed trips, profit/hour, timing MAE/RMSE/bias, sample sizes and confidence intervals clustered by cycle/day. Compare against unconditional baseline and persistence; report abstentions separately.
- Acquire truly 30-day flower export and more markets if permitted; target >=100 clean cycles where feasible, separate model selection and final chronological test. Investigate price-dependent depletion using time-aligned price evidence only; constant flower cost cannot establish effect.
- Keep forecast watch-only until prospective calibration and live transport are verified. No automatic polling, credentials, UI/scheduler integration or changes to other projects in research stage.


## Full 30-day Cherry Blossom follow-up (executed Python audit)
Upload Pasted text(20261215-065420).txt, 8487350 bytes, SHA-256 1f6a19338d91952255dfaef9b3171400910d92a8bab1adc65f52fe06adf38c69. Observation span 2026-11-15T06:50:05Z to 2026-12-15T06:50:02Z. Provider reports 107 cycles, 309 minute mean time to deplete, 9693 mean restock quantity, 60-minute cadence (107 samples, confidence .869159); 126 restock and 108 depletion markers. These are provider statistics, not measured forecast accuracy. Constant price $500.

Python parsed entire JSON and grouped exact timestamps into distinct quantity sets. 74617 raw stock rows, 41351 unique timestamps, 10357 conflicting timestamps, 30994 unambiguous, 24512 unambiguous >=28 (79.0863% of unambiguous timestamps); median unique timestamp gap 1 minute, maximum 15.0167 minutes. Conflicts represent 25.05% of unique timestamps, so dropping them can bias availability. Do not combine this overlapping export with the two 24h snapshots as independent samples.

Strict exploratory replay executed in Python: sort all unique timestamps, map conflicting quantities to -1 (barrier). For each eligible timestamp >=15 minutes after previous eligible departure, take trailing 30 minutes inclusive, require >=8 points, all quantities >=28, no positive jumps and no gaps >5 minutes. Fit ordinary least squares quantity vs minutes relative to departure; predict >=28 at horizon. Outcome is an agreeing threshold classification at the two adjacent observations bracketing the target, both unambiguous and <=5 minutes apart; otherwise unknown. Exclude targets beyond export. No price, flight buffers or waiting modeled. No model selection or calibrated probability. Results:
| mode | horizon min | TP | FP | TN | FN | unknown |
|---|---:|---:|---:|---:|---:|---:|
| Business |64|8|1|1|0|3|
| WLT |107|5|1|0|1|6|
| Airstrip |149|6|0|0|1|6|
| Standard |213|4|2|0|1|6|

Only 13 in-range eligible departure attempts per horizon, despite 30 days of data, because strict conflict and monotonicity rules severely restrict coverage. Precision among known recommended outcomes: 8/9, 5/6, 6/6, 4/6 respectively; do not interpret as production accuracy. Next evaluate uncertainty bands using per-timestamp min/max and consensus threshold classification; retain conflict flags and source ambiguity, never invent provider IDs. Compare coverage and accuracy against this strict baseline using fixed chronological holdouts. 


## Revised reconciliation policy (user direction, 2026-12-15)
Supersedes strict rejection of every conflicting timestamp as the preferred research approach; retain strict replay as comparison baseline only. Compatible overlapping observations corroborate approximate stock (independent provider identity not established). E.g. 7700 and 7642 average to 7671, spread 0.76% of mean. Collapse identical values, average compatible distinct quantities without overweighting repeated identical rows, retain raw values/count/range and quality flag. Compare large discrepancies against causal local depletion fit and elapsed time; test tolerance settings on chronological development data, not final test set. No fixed percentage threshold approved yet. Near carrying threshold retain uncertainty even if relative spread small. Zero vs positive is a state conflict, not a quantity to blindly average. Quarantine isolated implausible observations, recover otherwise usable segments, and distinguish incomplete/censored cycles from irreparably corrupted ones. Missing stock is unknown, not zero. Do not exclude genuine short cycles, unusual restock timing or genuine upward jumps solely because they violate expected cadence. Mark missing start/end boundaries as censored; use for compatible tasks but not exact complete-cycle durations. Exclude cycles from specific training targets only when boundary/state cannot be established or evidence is irreconcilable. Future surrounding observations may adjudicate retrospective labels, never serve as features at earlier forecast issuance. Keep online provisional decisions distinct from offline adjudication. Compare strict, compatible averaging, robust trend reconciliation and threshold-consensus methods on same chronological holdouts; report retained observations/cycles, abstentions, unknown labels, precision/recall, timing error, full-load trip success and sensitivity to thresholds. No implementation or new empirical run in this documentation update.


## Six-horizon frozen-origin replay (executed 2026-12-15)
Inputs: 30-day Xanax 064844 and flower 065420 uploads above. Exploratory event reconstruction: group exact timestamp distinct quantities; average all positive values (even large discrepancies; compatibility tolerance not yet implemented); all-zero group = zero; mixed zero/positive = unknown. Unknown or gap >5m interrupts zero run. Count next positive following >=5m elapsed since first continuous zero, adjacent observations <=5m apart; event midpoint between last zero and first positive. No full positive-cycle validation or causal trend adjudication yet. 218 Xanax and 103 flower observed transitions; mixed-state timestamps 151 and 78. Inter-event median 130.04 and 389.53 minutes. Events may miss true cycles; short zero runs omitted. Forecast origin uses midpoint approximation rather than first-positive issue time; refine next replay.
At each origin after 8 prior intervals, freeze training and project six subsequent event timestamps. Median and mean repeat fixed interval; OLS regresses interval on index 0..7 and extrapolates indices 8..13, floor 1 minute per interval. Error = predicted minus observed midpoint, minutes; negative early. 204 and 89 overlapping origins, no independent final holdout. No purchasing-success interpretation.
Arrays indexed horizons 1..6:
| market/model | MAE | signed mean error | population error SD | within ±6m (%) |
|---|---|---|---|---|
| Xanax median |82.9,153.6,211,260.7,313.6,370.3|-54.9,-105,-150.8,-196.7,-246.1,-296.1|182.7,276.1,316.6,349.6,396.3,456.9|23,11.3,5.9,5.4,3.4,2.5|
| Xanax mean |107.4,185.2,237.8,287.5,344.3,414|-1.8,1.2,8.4,15.7,19.4,22.5|185.9,289.4,348.6,405.1,478.3,570.9|5.9,3.4,2.9,1,1.5,2|
| Xanax trend |123.9,229.7,336.6,450.7,569.9,713.3|-2.3,1.3,11.7,25.5,40.2,59.1|209.8,372.8,522,679.8,861.5,1077.6|6.4,2.9,2,1,1,0.5|
| Flower median |131.1,217.8,304.2,371.4,427.6,489.4|-34.9,-73.2,-107.8,-143.8,-179.4,-213.9|199.9,279.5,370.6,448.6,524.4,595.2|10.1,2.2,0,0,0,1.1|
| Flower mean |141.3,230.3,311.4,390.4,461.8,541.8|-4.2,-11.8,-15.7,-21.1,-26,-29.7|206,297.4,404.6,500.2,595.3,690.9|4.5,3.4,0,0,1.1,0|
| Flower trend |172.1,309.6,456.9,613.5,774.4,999.3|-2.9,-8.9,-10.5,-11.4,-8.7,-1|242.4,396.8,586.1,790.6,1021.1,1289.6|7.9,0,3.4,1.1,2.2,1.1|
Median lowest MAE across all horizons; mean lower bias but greater dispersion. Missing events and censoring may inflate errors; don't correct median bias blindly. Next compare separately modeled in-stock duration and sellout-to-restock delay, fixed flight-horizon availability, and rolling re-issuance after observed events. Evaluate uncertainty, not exact cycle count alone. 


## Component replay, executed in Python (2026-12-15)
Runnable source: [research/travel-cycle-replay.py](research/travel-cycle-replay.py). Run locally with Python 3: `python docs/research/travel-cycle-replay.py path/to/xanax-30d.json path/to/blossom-30d.json`. Uses only standard library. Inputs are the original 064844 and 065420 exports; no network. Source groups distinct quantities at exact timestamp; positive groups treated as in stock, mixed zero/positive unknown, gaps >5m break continuity; qualifying restock follows >=5m observed zero. This experiment uses state only, so averaging positive values is immaterial. Component samples are admitted only after their terminating observation is known. Forecast issued at first positive observation, score against future transition midpoint. Same origins per training window for all four models; window 5 also requires eight historical component samples as warmup. No independent final holdout; overlapping origins and censored/missed cycles. No anomaly adjudication or purchasing-success interpretation.
Xanax: 218 reconstructed restocks, 146 bounded in-stock durations, 120 bounded replenishment delays. Flower: 103, 58, 64. Eight-sample windows: 196 and 84 eligible origins.
Eight-sample MAE / signed bias / population SD arrays, minutes horizons 1–6:
| Market/model | MAE | Bias | SD |
|---|---|---|---|
| Xanax whole median |70.7,134.5,191.5,241.6,296.3,352.3|-43.3,-87.6,-132.5,-177.3,-225.8,-274.8|148.2,223.5,275,316.3,373.3,431.8|
| Xanax whole mean |92,164.2,218.5,265.9,320.6,381.2|2,3,3.5,3.9,.8,-3|153.6,237.6,303.4,361.8,437.5,520.4|
| Xanax split median |64.7,125,184.7,244.3,306.8,369.1|-56.8,-114.6,-173,-231.4,-293.3,-355.9|144.2,211.9,258.6,296.5,347.6,398.5|
| Xanax split mean |66.6,126,180.7,233.2,287.9,341.6|-50.7,-102.5,-154.9,-207.1,-263.1,-319.6|142.9,208.6,252,286.1,334.5,382.8|
| Flower whole median |127.9,219.1,308.4,376.2,429.2,488.7|-32.8,-65.4,-99.8,-134.7,-165.9,-196.4|195.7,283.1,378.7,458.4,534.9,607.4|
| Flower whole mean |137.7,233.7,320.9,402.7,473.5,555.2|-2.3,-4.3,-8.2,-12.5,-13.2,-13.1|202,301,413.3,511,607.3,705.8|
| Flower split median |126.2,220.7,309.8,385.2,448.3,511.2|-66.4,-132.4,-200.4,-268.8,-333.5,-397.5|192.5,273.8,355.2,419.2,474.6,527.8|
| Flower split mean |127.1,223.5,311.8,384.3,440.4,509.2|-66.1,-131.9,-199.7,-267.8,-332.3,-396.1|195.4,282,368.9,438.7,501.7,566|

Window sensitivity (sixth-horizon MAE; same origins within each row, NOT across windows):
| Market/window | origins | whole median | whole mean | split median | split mean |
|---|---:|---:|---:|---:|---:|
| Xanax 5 |196|362.7|372.3|371.3|344.9|
| Xanax 8 |196|352.3|381.2|369.1|341.6|
| Xanax 10 |193|351.6|363|372.7|344.3|
| Xanax 20 |178|365.8|322|386.9|360.4|
| Xanax 40 |145|420.5|370.2|452.9|420.2|
| Flower 5 |84|525.5|572.5|538.1|554.9|
| Flower 8 |84|488.7|555.2|511.2|509.2|
| Flower 10 |80|471.5|556.1|509.8|518|
| Flower 20 |65|438.5|511.1|438.9|466.4|
| Flower 40 |32|442.3|416.9|472.4|486.8|

Split models offer modest next-restock improvement and lower dispersion, but more early bias, likely partly selection/censoring: bounded components omit missing cycles and long uncertain intervals, whereas observed inter-event intervals include them. Do not infer causality or blindly bias-correct. Next compare models at fixed flight horizons, re-anchor to observed sellout, and test candidate windows on common chronological origins with separate final holdout. Report unknowns/coverage. Script prints all horizon results for all windows; per-prediction machine-readable output remains TODO. Prior research reports retained for continuity, not release evidence. No production runtime changes.


## Travel decision objective (user direction, 2026-12-15)
Supersedes exact multi-cycle timing accuracy as primary optimization objective; retain timing benchmarks for diagnosis. Long-stock items: use observed sellout as anchor for normal replenishment window, then estimate duration above required load threshold and conservative arrival window. Optimize sufficient stock at arrival through user-specified 15-second purchase window, not exact restock time. Short-stock items (e.g. Japan Xanax): speculative interception within uncertain restock window; recommend only with viable alternative stock in same destination at projected arrival. Treat primary as upside over a viable fallback trip; do not assume waiting abroad or extend return deadline. Rank fallback by net profit, affordability, capacity, eligibility and arrival availability; allow configurable minimum acceptable fallback profit/hour and risk tolerance (defaults not yet selected). No guaranteed stock from current snapshot. Evaluate joint primary/fallback outcomes using synchronized historical timestamps, not independent marginal probabilities. If primary unavailable, use best eligible available fallback; avoid double-counting capacity/profit. Track primary full load, fallback full load, partial load, no purchase, unknown, net profit/elapsed hour and deadline compliance separately. Long/short classification learned per market from availability duration relative to flight horizon and purchase window, not hard-coded item names. Historical minute-level samples cannot validate 15-second uninterrupted availability; report proxy outcomes and ambiguity, require finer prospective evidence for calibration. Purchase window is user requirement, not independently verified game rule. No automatic purchase or live polling, no production implementation in this update. Next replay fixed flight horizons with same-destination fallback histories; Japan Xanax and Cherry Blossom overlapping 30d exports are initial paired case. Compare fallback-only, primary-only and opportunistic fallback-backed strategies on identical origins and available historical price evidence; absent historical resale quotes, report stock outcomes separately or clearly labeled fixed-price scenarios.


## Multi-objective travel planner (user direction, 2026-12-15)
User requires multiple modes based on objectives, risk and associated trip settings: maximum profit/high risk, stable consistent income, specific-item buying, event-oriented object collection, etc. Proposed extensible presets (not final approved defaults): maximum profit, balanced profit, stable income, specific item, event collection, collection completion, personal supplies, time efficiency, custom. Model objective independently from risk and trip constraints. Risk profiles conservative/moderate/aggressive; optional speculative/no-fallback override proposed, disabled by default and requires explicit opt-in (not yet approved; prior fallback-required policy remains default). Never let a preset bypass hard constraints: affordability, eligibility, capacity, selected travel methods/destinations, protected return deadline, event eligibility/timing, user exclusions. User-specified 15-second purchase window remains default decision target; minute-level history supports proxies only.
Proposed settings: maximum cash exposed, minimum acceptable fallback net profit/hour, primary/fallback policy, allowed waiting, maximum trip duration, return deadline, selected targets and remaining quantities, event/collection progress, preferred flight modes, permitted destinations, tax/fare assumptions, maximum uncertainty and evidence maturity. Distinguish mandatory constraints from soft ranking preferences. Preserve current availability versus projected arrival availability, unknowns and uncertainty.
Objective-specific rankings: profit modes net profit per elapsed hour with downside/coverage and fallback outcomes; stable income prioritize reliable full loads and conservative profit floor before upside; specific item prioritize target quantity and acquisition cost/time, no automatic substitution without permission; event collection prioritize eligible event progress per elapsed time before deadline, not ordinary resale profit; set completion prioritize missing items and marginal completed sets, avoid redundant items unless requested; personal supplies prioritize procurement cost/quantity; time efficiency prioritize feasible return and time-normalized objective. Custom combines explicit priorities with visible tradeoffs. Event rules require verified repository event metadata or explicit user inputs; do not invent bonuses or assume foreign stock applies to every event.
Suggested UI: objective preset selector, independent risk selector, compact common trip settings and conditional objective-specific controls, advanced constraints collapsed; recommendation explains why, primary target, fallback, arrival window, cash, net profit, target/event progress, confidence/unknowns and return time. Use separate goal metrics instead of one opaque global score. Backtest each strategy on identical chronological origins with objective-specific success, fallback/full/partial/empty outcomes, abstentions, costs, elapsed time, deadline violations and uncertainty. Do not publish calibrated probabilities until supported. No new empirical test or runtime change in this requirements update.


## Paired full-load proxy replay (2026-12-15, executed Python)
Source hashes verified against the original full 30-day uploads 064844 and 065420 above. Executable: [research/travel-paired-replay.py](research/travel-paired-replay.py), commit 1d45bf5. Run with Python 3 and arguments Xanax export, blossom export, output JSON path. Produces per-departure labels and counts; raw third-party observations not committed. Executed equivalent code in local container; committed variant renames misleading outcome "empty" to "neither-full" and accepts output path. Exact committed variant not independently executed. All horizons use 28-item requirement and 15-minute UTC grid within overlap; horizon-specific end censoring. Group distinct quantities per timestamp, preserve min/max, no assumption of independent sources. For arrival t through t+15s require all observations from last strictly before t through first at/after t+15s to agree on >=28 or <28, no adjacent gap >300s; otherwise unknown. Current-fallback gate uses latest blossom group <=departure, age <=300s, lower bound >=28. Outcomes: primary=Xanax sufficient; fallback=Xanax insufficient and blossom sufficient; combined-only=Xanax unknown and blossom sufficient; neither-full=both insufficient (may still have partial stock); unknown=no established full-load alternative and at least one unknown. All are proxies, not transactions or proof of uninterrupted stock. No buffers, prices, eligibility, forecasts, wait or risk rules applied. No holdout tuning. Current gate is a persistence baseline, not a forecast or targeted Xanax departure strategy.
| Flight min | All fallback | All combined-only | All primary | All unknown | All neither-full | Gated fallback | Gated combined-only | Gated primary | Gated unknown | Gated neither-full |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|48|2239|66|86|71|412|1918|54|75|44|328|
|64|2241|64|88|69|411|1816|50|80|61|411|
|80|2236|67|85|72|412|1800|59|77|69|412|
|107|2243|59|89|73|406|1804|52|81|72|406|
|112|2240|71|87|58|414|1805|60|80|56|414|
|149|2248|60|96|61|403|1815|49|87|60|402|
|160|2252|62|92|56|405|1820|51|83|54|404|
|213|2229|65|86|71|412|1812|51|78|69|398|
Combined full-load proxy count = primary+fallback+combined-only. Divide by all evaluated departures including unknown for conservative descriptive coverage; do not call calibrated probability. Primary counts are confirmed proxy successes only. Fallback-only exact rates recoverable from per-departure labels; not all primary successes imply blossom insufficiency. Do not interpret incremental primary count as improvement in combined availability. Gating on current blossom availability alone is weak at long horizons. Next compare actual sellout-anchored window and speculative interception gating on same origins, include synchronized fallback-only counts and conditional success/coverage, then chronological holdout. Historical samples cannot resolve intra-minute Xanax windows.
Regression baseline: exact PR46 head f9f9588 fetched six suites and eight modules, connector JS with strict equality/deep equality adapter, awaited exported async core test promise. 181 core, 38 history, 22 strategy, 14 sequence, 16 forecast, 18 opportunities = 289 assertions passed. Native Node/browser not run on repository source. PR44 still open at 9fbf5c4; 1–99 threshold expansion not included. PR46 reports mergeable=false; inspect conflicts/rebase deliberately before integration. No main/deployment changes.
