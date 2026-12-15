# Main website development — independent thread handoff

Updated 15DEC2026 TCT. Compact continuation record for the main website thread only. Read root AGENTS.md first; canonical repository `vagabond1215/TORN`, scope `docs/`, Pages main branch: https://vagabond1215.github.io/TORN/. Never operate in another repo or independent Faction Ledger / RainMeter Travel Assistant subtrees. Re-read current main and open PRs before changes.

## Parallel work boundaries
- Main website owns general Guide content, UI and ordinary workspace fixes. Current focused branch `feature/war-efficiency-review`, baseline `40d8cd2fc2616a8c9b72d1621bc93ed30539d9ef` (#52 deployment successful).
- Travel research: PR #46 `docs/travel-forecast-research-handoff` (5122e0c), PR #44 `feature/travel-history-capacity` (9fbf5c4). Do not merge, rebase, amend or overwrite from this thread. No travel forecasting backend, foreign stock collection expansion, adaptive retention or hosting migration here.
- Independent treasury/faction integration draft stack #23–27 remains untouched. Existing Guide diagnostics and payout review are not canonical settlement authority.
- Use fresh focused branches from latest main; compare changed paths and base/head before merging. Reconcile overlaps rather than replacing files wholesale. Keep this handoff current in each main-site PR, shared history additive, travel research handoff owned by travel thread. No second conversation has been launched.

## Completed / current
- #42/#45 Racing and shared date/navigation improvements; #47 Attacking core; #48–51 finance ROI, allocation, observation history/risk and decision review; #52 Faction leadership, roster filters and treasury liquidity. #52 Pages verified successful.
- Current segment: War contribution efficiency (retained ranked attempts, hit rate, estimated energy, respect ratios, attribution coverage) and draft profitability (gross input, adjustments, faction/player split, estimated usage, margin and per-eligible-hit). Official payout weights and existing authorization unchanged. No additional API calls. No realized cash totals inferred.
- Validation: 226 adapted model assertions ({"tests/war-intelligence.test.cjs":100,"tests/war-settlement.test.cjs":126}), syntax compiled. Native browser interaction, full Node suite, authenticated data, IndexedDB concurrency/reload outstanding. Prior checkout DNS failure and read-only browser limitation documented; do not claim native acceptance. Stock history accumulates from normal refresh; no fabricated backfill.

## Next actions
1. Verify this PR's merge and Pages result from GitHub. Review War chain milestone attribution against exact observed attack/chain IDs and coverage; no inferred milestone credit or payout changes. Add source-aware member/war historical comparisons as supported. Keep actual sales, usage valuation, draft payouts and verified payments distinct.
2. Crime (known outcome coverage, cash vs item valuations, skill/equipment and progression); do not infer cash from generic Log fields. Durable Log activation and typed financial effect interpretation are gated by log-durable-acceptance.md and log-history-observations-plan.md.
3. Inventory, Jobs/Education, Merits/Stats, Home/supporting tools per main-site-content-ui-plan-20261215.md and main-site-audit-20261215.md.

## Working standard
Compact docked UI, clear freshness/permissions/unknown/zero distinctions, DDMMMYYYY and TCT, responsive dark/light, keyboard controls, scoped preferences, existing API coordinator and archives. No game automation, new third-party access or financial mutation. Tests before merge; cache-bust changed assets, update this handoff, plan, audit and shared handoff. Verify Pages and report blockers accurately.
