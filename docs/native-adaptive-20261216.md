# Native adaptive training audit · 16 December 2026

**Hold both drafts.** No deployment, main update, activation of protected storage, live travel producer, authenticated Torn session or gameplay. Synthetic Windows Chrome 159.0.8154.107, Playwright Core 1.65.1 installed outside the repo, Node 24.14.1. Canonical origin vagabond1215/TORN. Main 3da23aaa01ef2ef60b7e93d3ed9aeb7971e4eaf4. Independent projects untouched.

## Executions

| Checkout | Exact tested SHA | Syntax | Native test files | Strict calls in passing files / in failed files |
|---|---|---:|---:|---:|
| #60 initial | 2208f2664380d55219dd04731df714d053693e49 | 106/106 | 141/148 | 7414 / 61 |
| #61 initial | 17f725ca443373accd7b2d37e3866b99fb552d1e | 107/107 | 149/158 | 8144 / 86 |
| #61 corrected | 1b9455d54d5e0b3afcffff51c1d27ff70fb770bd | 107/107 | 154/158 | 8279 / 6 |
| #60 corrected | 6af519cb833ed906f3246da769a6a4a7cf5554a0 | 106/106 | 141/148 | 7414 / 61 |
| Local integration | bf999d8ef3e61f7675a7b684a0b74e2c7e2d9082 | 107/107 | 154/158 | 8279 / 6 |

Run `node docs/run-regression.cjs`. No files skipped. The runner counts files. For separate counts a temporary Node preload wrapped strict assertion methods, forwarding each original call and recording invocation counts by process exit. Counts exclude direct callable assertions and custom checks. Failed-file calls include the failing assertion where reached. No adapted harness figures included. Initial runs also executed without the preload.

Both inputs failed faction-withdrawal-visibility (deposit visible), independent-workspace-persistence (missing model and outdated target edits), log-host (tick sequence), player-transaction-history (date dependency in VM), stat-history (date format), war-draft-ui (missing dataset) and war-payout-render (date dependency in VM). #61 also failed live-candy-batch (missing bar evidence) and training-build-display (paused Build tab and execution mode). Repaired the five non-faction fixtures on #61. The four faction/war fixtures remain red and need a separately scoped review. No changes made to faction projects. An intermediate duplicate test binding in 76bb9c309eae371998f156bfdebbad8f940513a8 was corrected before final reruns.

## December 16 replay

Run `node docs/tests/manual/retained-training-browser.cjs` with playwright-core resolvable. 37 checks passed on #61 and combined. Isolated actual Guide, intercepted GETs, fixed TCT clock and valid V1 session. Unrelated API responses are incomplete by design. At 20:06 a Maximum Energy plan has one confirmed Xanax of seven actions, return 21:12, expiry 23:23, natural cap 150 and a midnight refill ahead of a saved seven-hour cooldown.

* 80 E → 110 projected, 150 E → 150. Neither publishes the blocked Candy/train suffix to the shared schedule. Calendar excludes 400 E. Training explains the shortfall. Home Actions prioritizes the return. Restock has no verified inventory in this replay. A funded live shopping list remains unverified.
* 400 observed E → Candy ×10 and 400 E at 21:15:01, refill and 150 E at midnight, then one Xanax and 250 E. The retained refill accounts for 37 minutes after cooldown. No restarted wait to 07:00. The direct-dose and manual-wait cases are in retained-drug-wait.test.cjs (34 calls).
* Review and replan explicitly retires the suffix after confirmation and returns to ordinary recommendation gates. It saves the confirmed prefix, times and confirmed spend to bounded account history before removal. Existing matching spend stays intact. Otherwise a partially completed cycle reserves the larger of the estimated cycle cost and confirmed spend. An incompatible or full archive blocks removal. Replanning does not automatically start a replacement or guarantee an immediately available recommendation. Older builds may reject the new Energy review history reason.
* Verified reload, competing edit rejection, recovery hold, failed removal after archive, idempotent retry, unchanged spend, second account isolation and no non-GET gameplay calls. Cached, errored, future and stale bars and invalid gym multiples tested in retained-training-energy.test.cjs (28 calls). No polling loop or new transport added. No sustained request-frequency benchmark.
* Native focused calls include adaptive training 334, arbitration 71, activity scheduler 111, reassessment 46, post-travel 10, early rehab return 55, rolling accounting 52 and racing opportunities/progression 46/32. War, addiction, rehab, travel and racing boundaries have synthetic regression coverage. A full connected-account journey through all restrictions is outstanding.

## Native browser matrix

Run all scripts in docs/tests/manual with Node. Run account-transaction-tabs.cjs again with --lifecycle, --quota, --restart, --rehab and --rehab-completion and log-companion-staging-tabs.cjs with --presence. Both initial heads passed 20/20 default transactional trials and all five modes, Companion producer, staging and presence. Legacy account-cross-tab.cjs had only 2/20 clean trials on #61 and 3/20 on #60. This remains a release blocker. A stale-edit guard and retry-safe archive cannot guarantee atomicity across simultaneous localStorage writers.

Initial #61 passed 9/13 manual invocations and #60 passed 10/13. Both failed legacy contention, the staged log host missing its date dependency, and the Timeline probe supplying synthetic rows through an obsolete boundary. Complete Guide timed out waiting for saved status once on #61, then passed all five modes twice. Treat this as intermittent. Corrected log-host-native passed, including native IndexedDB, encrypted export and purge. No BFCache restoration observed. Timeline probe now supplies fixture events through the schedule snapshot, with separate real scheduling in the training browser replay. It exposed 5 px overflow at 1050 px. The revised date ruler passed keyboard, touch, popup, account, dense layout and rehab timing checks with zero measured overflow. Remaining manual scripts were not repeated on every integrated revision.

Serve docs on isolated loopback and open each tests/*.browser.html plus workspace-layout.html. Guarded account capture, rehab journal, disclosure, archive and collector reported pass. Owned Log used two pages, ownership contention and a saved synthetic tick. Host exercised via log-host-native. Workspace 46/46, docking 25/25 where present. No unexecuted HTML fixture. Full human acceptance of all owned Log operations remains separate.

## Integration

Local only. Combine both histories on a disposable branch. Preserve both append-only sets in development-handoff.md, main-site-audit-20261215.md, main-site-content-ui-plan-20261215.md and main-site-thread-handoff.md. Resolve the index.html stylesheet query with a fresh combined token. Keep both script versions. Neither PR contains the other. Recheck conflicts against current heads before merge. See native-docking-20261216.md on #60 for measurements. #61 alone retained the original Home gap (38.39 px with Reports off at 1440). The joint build restored docking at 1440, 820, 390, 320 and 1280 px. The separate header test covers nine widths. External logo and unsupported API selections in local screenshots are fixture limitations.
