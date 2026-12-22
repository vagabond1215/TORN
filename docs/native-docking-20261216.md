# Center selector native validation · 16 December 2026

PR #60 at 2208f2664380d55219dd04731df714d053693e49 against main 3da23aaa01ef2ef60b7e93d3ed9aeb7971e4eaf4. Windows, Node 24.14.1, Chrome 159.0.8154.107 headless, Playwright Core 1.65.1. Synthetic isolated contexts, no real credentials.

## Docking

Open tests/center-selector-docking.browser.html with the real stylesheet. All 25 checks passed across light/dark, 350/900 px fixtures and Tools. tests/workspace-layout.html passed 46/46. In the complete site, connect an intercepted fixture user, navigate Tools → Home, resize in this order, toggle Reports, open Customize, close it, expose a synthetic center reference, then visit Tools and return. Measured CSS pixel positions at 900 px viewport height follow.

| Width | Quick Access bottom and Home off top | Reports bottom and Home on top | Expanded bottom and selector top | Reference bottom → selector top | Tools top → Home top |
|---|---|---|---|---|---|
|1440|72|108|325.34|141.19 → 153.19|72 → 108|
|820|72|108|394.53|141.19 → 153.19|72 → 108|
|390|72|108|671.28|141.19 → 153.19|72 → 108|
|320|72|108|775.06|141.19 → 153.19|72 → 108|
|1280|72|108|359.94|141.19 → 153.19|72 → 108|

Quick Access occupied y=36–72. Both selectors were 36 px high with rgb(56, 63, 68) background. The separate reference retained 12 px panel spacing. At 320 px the six toggles use a 416 px internal horizontal strip within a 286 px selector. Screenshots of all six states at 1440 and 390 saved locally. Real external report content and every possible workspace were outside this synthetic check.

## Regression hold

Run `node docs/run-regression.cjs`. 106/106 syntax, 141/148 files passed, no files skipped. Separate counting rerun recorded 7,414 strict assertion method calls in passing files and 61 in failing files. Callable assertions and custom checks are excluded. Seven failures in tests/*.test.cjs are faction-withdrawal-visibility, independent-workspace-persistence, log-host, player-transaction-history, stat-history, war-draft-ui and war-payout-render. No docking runtime failure reproduced.

Run each docs/tests/manual/*.cjs with Node, plus account-transaction-tabs with --lifecycle, --restart, --quota, --rehab and --rehab-completion and log-companion-staging-tabs with --presence. 10/13 invocations passed. account-cross-tab had 3/20 clean trials, log-host-native lacked date-format, rail-timeline-browser lacked injected cycle data. Default transactional 20/20. Complete Guide's five variants passed. Standalone account capture, rehab journal, disclosure, archive and collector reported PASS. Two-page owned Log exercised contention and one saved tick. No authenticated or BFCache acceptance claimed.

Keep draft pending regression resolution and integration review. No activation, merge or deployment.

## Mobile correction and integrated rerun

Screenshots exposed overlapping Refresh and TCT text outside the isolated selector fixture. At 6af519cb833ed906f3246da769a6a4a7cf5554a0 the full clock wraps below 481 px and Refresh stacks below 371 px. Run `node docs/tests/manual/center-header-browser.cjs` for 27/27 checks at nine widths from 320 to 1440. The intercepted Guide at 320 px has 15.38 px between Refresh and the clock and at 390 px has 30.28 px. Quick Access still ends at y=72. The separate docking fixture still passes 25/25. Full Node rerun retained the seven failures above.

Local integration bf999d8ef3e61f7675a7b684a0b74e2c7e2d9082 with #61 1b9455d54d5e0b3afcffff51c1d27ff70fb770bd matched 30/30 header and selector measurements and passed 37/37 travel checks. 107/107 syntax, 154/158 files. Faction withdrawal, transaction history, war draft and payout fixtures remain red. Four append-only documentation conflicts and the stylesheet query in index.html were resolved only in the temporary checkout. Preserve both histories and supply a fresh stylesheet version when integrating. The PR branches remain independent. Keep both drafts on hold for those failures, legacy cross-tab safety and connected-account validation.
