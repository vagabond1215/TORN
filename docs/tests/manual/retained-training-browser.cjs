"use strict";
// Synthetic travel replay. Only loopback assets and intercepted responses are permitted.
const { chromium } = require("playwright-core"),
  path = require("path"),
  assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../.."),
  origin = "http://127.0.0.1:17879";
const key = "torn-city-guide:training-session:1",
  historyKey = "torn-city-guide:activity-training-history:1",
  spendKey = "torn-city-guide:training-spend:1";
let count = 0;
function check(ok, message) {
  assert.ok(ok, message);
  count++;
}
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    ignoreDefaultArgs: ["--no-sandbox"],
  });
  try {
    const backup = process.argv.includes("--backup");
    let file = null;
    for (const amount of backup ? [80, 80] : [80, 150, 400]) {
      const c = await b.newContext(),
        p = await c.newPage(),
        errors = [];
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => errors.push(e.message));
      await c.route("**/*", (r) => {
        let u = new URL(r.request().url()),
          f = path.resolve(root, "." + decodeURIComponent(u.pathname));
        return u.origin === origin && f.startsWith(root + path.sep)
          ? r.fulfill({ path: f }).catch(() => r.abort())
          : r.abort();
      });
      let requests = [],
        energy = amount,
        owner = 1,
        now = Date.UTC(2026, 11, 16, 20, 6);
      await p.clock.setFixedTime(now);
      await c.route("https://api.torn.com/**", async (r) => {
        let req = r.request(),
          u = new URL(req.url()),
          k = u.pathname.split("/").pop();
        requests.push(req.method() + " " + u.pathname);
        const bar = (current, maximum) => ({
          current,
          maximum,
          increment: 5,
          interval: 600,
          tick_time: 600,
          full_time: 8400,
        });
        const profile = {
          id: owner,
          name: "Synthetic",
          level: 50,
          status: {
            state: "Traveling",
            description: "Traveling to Torn",
            until: now / 1000 + 3960,
          },
        };
        const values = {
          basic: { profile },
          info: { info: { user: { id: owner }, access: {} } },
          profile: { profile },
          bars: {
            bars: {
              energy: bar(energy, 150),
              happy: bar(4000, 5000),
              nerve: bar(20, 60),
              life: bar(500, 500),
            },
          },
          cooldowns: { cooldowns: { drug: 11820, booster: 0, medical: 0 } },
          battlestats: {
            battlestats: {
              strength: 10000,
              defense: 9000,
              speed: 8000,
              dexterity: 7000,
            },
          },
          refills: { refills: { energy_refill_used: true } },
          travel: {
            travel: {
              destination: "Torn",
              departed: now / 1000 - 600,
              timestamp: now / 1000 + 3960,
              time_left: 3960,
              method: "standard",
            },
          },
          icons: { icons: [] },
          races: { races: [] },
        };
        await r
          .fulfill({
            json: values[k] || {},
            headers: { "Access-Control-Allow-Origin": "*" },
          })
          .catch(() => {});
      });

      await p.goto(origin + "/index.html#home", {
        waitUntil: "domcontentloaded",
      });
      const base = {
        version: 1,
        started: now - 7200000,
        lastConfirmed: now - 7200000,
        index: 1,
        completed: { 0: now - 7200000 },
        cycleSpend: 850000,
        confirmedSpend: 850000,
        actions: [
          { type: "xanax", at: 0 },
          { type: "candy", quantity: 10, at: 0 },
          { type: "train", energy: 400, at: 0 },
          { type: "refill", at: 0, midnightRefill: true },
          { type: "train", energy: 150, at: 0 },
          {
            type: "xanax",
            at: 25200,
            waitsBefore: [
              { reason: "Drug cooldown", duration: 25200, end: 25200 },
            ],
          },
          { type: "train", energy: 250, at: 25200 },
        ],
        timing: { xanaxCD: 25200 },
        maxEnergy: 150,
        gym: { energy: 10 },
        statKey: "strength",
        stat: "Strength",
        periods: [],
        label: "Maximum Energy",
      };
      Object.assign(base, {
        source: "optimal-budget",
        budget: 5000000,
        excludeOwned: true,
        drugRisk: true,
        notBefore: 0,
        periods: [1, 7, 28].map((days) => ({
          days,
          gain: null,
          value: null,
          energy: null,
          costs: null,
        })),
        gym: { name: "Fixture gym", energy: 10 },
        timing: {
          xanaxCD: 25200,
          ecstasyCD: 12900,
          candyCD: 1800,
          dvdCD: 21600,
          boosterCap: 86400,
        },
      });
      const sample = (energy) => ({
        energy,
        happy: 4000,
        drug: 0,
        booster: 0,
        stat: 10000,
      });
      for (const [i, step] of base.actions.entries()) {
        const before = [150, 400, 400, 0, 150, 0, 250][i],
          after = [400, 400, 0, 150, 0, 250, 0][i];
        Object.assign(step, {
          before: sample(before),
          after: sample(after),
          end: step.at,
          quantity: step.quantity ?? 1,
          energy: step.energy ?? null,
          reason: null,
        });
      }
      check(
        await p.evaluate((s) => tornTrainingRecovery.validSession(s), base),
        "valid legacy session",
      );
      if (!file) await p.evaluate((s) => {
        localStorage.setItem(
          "torn-city-guide:training-session:1",
          JSON.stringify(s),
        );
        localStorage.setItem(
          "torn-city-guide:training-spend:1",
          JSON.stringify([{ at: s.started, started: s.started, cost: 850000 }]),
        );
      }, base);
      const login = async () => {
        await p.evaluate(async (key) => {
          await tornGuideApi.connect(key);
          await tornGuideApi.loadPage("energy", true);
          location.hash = "tools";
        }, "0000000000000001");
        await p.waitForTimeout(300);
        await p.evaluate(() => (location.hash = "home"));
        await p.waitForSelector(".rec-titlebar");
        await p.waitForTimeout(450);
      };
      await login();
      if (backup) {
        file = await require("../helpers/account-backup-ui-native.cjs")(p, login, file, base);
        check(requests.every(s => s.startsWith("GET ")), "read only");
        check(!errors.length, errors.join(","));
        await c.close();
        continue;
      }
      const read = (k) => p.evaluate((k) => localStorage.getItem(k), k);
      const saved = await read(key),
        spend = await read(spendKey);
      const summary = await p.locator(".growth-replay").textContent();
      const rows = await p.evaluate(() =>
        tornCrimeGuide.railSchedule().rows.filter((x) => x.kind === "training"),
      );
      console.log(
        amount,
        summary,
        rows.map((x) => [x.action, x.energy, new Date(x.start).toISOString()]),
      );
      check(summary.includes("1/7 confirmed"), "confirmed prefix");
      check((await read(key)) === JSON.stringify(base), "session unchanged");
      check(
        rows.filter((x) => x.action === "xanax").length <= 1,
        "no double dose",
      );
      if (amount < 400) {
        check(
          summary.includes((amount === 80 ? 110 : 150) + " E projected"),
          "projection",
        );
        check(!summary.includes("Max candy") && !rows.length, "blocked suffix");
        check(
          !(await p.evaluate(() => tornCrimeGuide.renderCalendar())).includes(
            "Gym training · 400 E",
          ),
          "calendar",
        );
      } else {
        check(
          rows[0]?.start === Date.UTC(2026, 11, 16, 21, 15, 1) &&
            rows[0].quantity === 10,
          "funded candy after return",
        );
        check(
          rows.some((x) => x.action === "train" && x.energy === 400),
          "stacked training",
        );
        check(
          rows.find((x) => x.action === "xanax")?.start ===
            Date.UTC(2026, 11, 17),
          "midnight dose",
        );
      }
      if (amount === 80) {
        await p.reload({ waitUntil: "domcontentloaded" });
        await login();
        check((await read(key)) === saved, "reload");
        const button = p.locator('[data-growth-session="replan"]');
        if (!(await button.isVisible()))
          await p
            .locator("details.rec-tile:has(.growth-replay)>summary")
            .click({ position: { x: 12, y: 12 } });
        p.on("dialog", (d) => d.accept());
        const peer = await c.newPage();
        await peer.goto(origin + "/tests/workspace-layout.html");
        const write = (k, v) =>
          peer.evaluate(
            ([k, v]) =>
              v === null
                ? localStorage.removeItem(k)
                : localStorage.setItem(k, v),
            [k, v],
          );
        await write(key, JSON.stringify({ ...base, index: 2 }));
        await button.click();
        check(
          JSON.parse(await read(key)).index === 2 && !(await read(historyKey)),
          "peer edit protected",
        );
        await write(key, saved);
        const hold = "torn-city-guide:training-session-review:v1:1";
        await write(hold, saved);
        await p.waitForFunction(
          () => !document.querySelector('[data-growth-session="replan"]'),
        );
        check(
          (await read(key)) === saved && !(await read(historyKey)),
          "recovery hold",
        );
        await Promise.all([p.waitForEvent("domcontentloaded"), write(hold, null)]);
        await login();
        if (!(await button.isVisible()))
          await p
            .locator("details.rec-tile:has(.growth-replay)>summary")
            .click({ position: { x: 12, y: 12 } });
        await p.evaluate(() => {
          const old = Storage.prototype.removeItem;
          Storage.prototype.removeItem = function (k) {
            if (k.endsWith("training-session:1")) {
              Storage.prototype.removeItem = old;
              throw Error("Injected failure");
            }
            return old.call(this, k);
          };
        });
        await button.click();
        check((await read(key)) === saved, "interrupted removal");
        check(JSON.parse(await read(historyKey)).length === 1, "archive first");
        await button.click();
        check((await read(key)) === null, "retired");
        const h = JSON.parse(await read(historyKey));
        check(
          await p.evaluate((h) => tornTrainingRecovery.validHistory(h), h),
          "recoverable archive",
        );
        check(
          h.length === 1 &&
            h[0].confirmed[0].type === "xanax" &&
            h[0].completed[0] === base.started &&
            h[0].confirmedSpend === 850000,
          "confirmed history once",
        );
        check((await read(spendKey)) === spend, "spend unchanged");
        await p.reload({ waitUntil: "domcontentloaded" });
        owner = 2;
        await login();
        check(
          !(await read("torn-city-guide:activity-training-history:2")) &&
            (await read(spendKey)) === spend,
          "owner isolation",
        );
      }
      check(
        requests.every((s) => s.startsWith("GET ")),
        "read only",
      );
      check(!errors.length, errors.join(","));
      await c.close();
    }
    console.log("PASS", count, "checks", b.version());
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
