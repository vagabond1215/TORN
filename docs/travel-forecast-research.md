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
