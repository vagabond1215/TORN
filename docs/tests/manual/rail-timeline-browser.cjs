"use strict";

// Real Guide DOM/CSS at loopback, with fixture account data and no API calls.
const assert = require("node:assert/strict");
const { mkdir } = require("node:fs/promises");
const { extname, join, resolve, sep } = require("node:path");
const { chromium } = require("playwright-core");

const origin = "http://127.0.0.1:17879";
const root = resolve(__dirname, "../..");
const snapshot = process.argv[2];
const min = 60000, hour = 60 * min, now = Date.UTC(2026, 10, 30, 17, 59, 59);
const rail = "#guide-right-rail";
const popup = "[data-activity-timeline-popup]";
const pointAt = now + hour;

async function load(context, viewport) {
  const outbound = [], errors = [];
  const mime = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
    ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp", ".png": "image/png" };
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) { outbound.push(url.hostname); await route.abort(); return; }
    const file = resolve(root, "." + decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(root + sep)) { await route.abort(); return; }
    await route.fulfill({ path: file, contentType: mime[extname(file)] }).catch(() => route.fulfill({ status: 404 }));
  });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewportSize(viewport);
  await page.clock.install({ time: now - 1000 });
  await page.clock.pauseAt(now);
  await page.goto(origin + "/#home");
  assert.equal(await page.locator(`${rail} [data-rail-schedule]`).count(), 0);
  await page.evaluate(({ now, min, hour }) => {
    const api = tornGuideApi, state = api.state;
    api.isConnected = () => Boolean(state.identity);
    const point = (id, title, kind, at) => ({ id, title, kind, start: at, end: at });
    const duration = (id, title, kind, start, end) => ({ id, title, kind, start, end, blocking: true });
    const cycle = [["candy", "Candy", { quantity: 49 }], ["refill", "Energy refill", {}], ["train", "Gym training", { energy: 150 }]]
      .map(([action, title, extra], sequence) => ({ ...point(`step-${sequence}`, title, "training", now + hour),
        source: "Active training cycle", action, sequence, cycleKey: "fixture-cycle", programLabel: "Max E", ...extra }));
    const rows = [
      ...cycle, point("arrival", "Arrive in Japan", "travel", now + 4 * hour),
      point("near-expiration", "Minute expires", "personal", now + 1000),
      point("long-range", "Future follow-up", "personal", now + 30 * hour),
      duration("flight", "Fly to Switzerland", "travel", now + 7 * hour, now + 11 * hour),
      duration("clipped", "Long restriction", "health", now - hour, now + 55 * hour),
      { ...duration("chain-cd", "Chain cooldown", "chain", now + 2 * hour, now + 3 * hour), railColor: "chain" },
      { ...point("chain-active", "Chain next-hit deadline", "chain", now + 2 * hour), railAgendaOnly: true },
      point("visit", "Synthetic account one", "personal", now + 7 * hour + min)
    ];
    // Supply synthetic events at the current schedule provider boundary.
    tornCrimeGuide.railSchedule=(_now,snapshot)=>({rows:snapshot?.rows??[],war:null,forecast:false});
    window.railScenario = (owner, concurrent = false) => {
      state.identity = { id: owner, name: "Synthetic " + owner };
      state.data.cooldowns = { booster: owner === 1 ? 28 * 3600 : 0, medical: owner === 1 ? 4 * 3600 : 0,
        drug: owner === 1 ? 5 * 3600 : 0, booster_max: 86400, medical_max: 21600 };
      state.fetchedAt.cooldowns = now;
      tornRightRail.render();
      const dense = concurrent ? Array.from({ length: 8 }, (_, i) =>
        duration(`parallel-${i}`, `Parallel ${i}`, "health", now, now + 8 * hour)) : [];
      tornRightRail.setSchedule(owner === 1 ? [...rows, ...dense] :
        [point("second", "Synthetic account two", "personal", now + hour)], null, api.routeName());
    };
    railScenario(1);
  }, { now, min, hour });
  return { page, outbound, errors };
}

async function geometry(page, label) {
  const result = await page.locator(`${rail} .rail-time-scroll`).evaluate(scroller => {
    const canvas = scroller.querySelector(".rail-time-canvas"), rect = canvas.getBoundingClientRect();
    const [left, right] = [...canvas.querySelectorAll(".rail-time-ruler")];
    const ticks = ruler => [...ruler.querySelectorAll(".rail-time-tick")].map(tick => ({
      at: tick.dataset.tickAt, width: tick.getBoundingClientRect().width, top: tick.getBoundingClientRect().top }));
    const bars = [...canvas.querySelectorAll(".rail-time-bar")].map(bar => bar.getBoundingClientRect()).sort((a, b) => a.x - b.x);
    const bounds = canvas.querySelector(".rail-time-plot").getBoundingClientRect();
    const center = (bounds.left + bounds.right) / 2;
    const cycle = canvas.querySelector(".rail-cycle-label");
    const tree = cycle.closest(".rail-event-tree"), side = cycle.closest(".rail-tree-branch").classList.contains("is-left") ? "left" : "right";
    const cycleGuide = canvas.querySelector(`.rail-edge-hash.is-${side}[data-guide-at="${tree.dataset.railAt}"]`);
    const gain = canvas.querySelector(".rail-time-bar.rail-color-booster");
    const gainRect = gain.getBoundingClientRect();
    const styles = getComputedStyle(gain), fill = parseFloat(styles.getPropertyValue("--cap-fill"));
    const threshold = [...canvas.querySelectorAll('[data-guide-roles~="threshold"]')];
    const guides = [...canvas.querySelectorAll(".rail-edge-hash")];
    const contained = (inner, outer) => inner.width > 0 && inner.left >= outer.left && inner.right <= outer.right;
    const flagFits = selector => {
      const flag = canvas.querySelector(selector);
      return flag?.naturalWidth > 0 && contained(flag.getBoundingClientRect(), flag.closest("button").getBoundingClientRect());
    };
    return { width: scroller.clientWidth, overflow: scroller.scrollWidth - scroller.clientWidth,
      lanes: Number(canvas.dataset.durationLanes), narrowest: Math.min(...bars.map(bar => bar.width)),
      ticksMatch: JSON.stringify(ticks(left)) === JSON.stringify(ticks(right)),
      tickWidths: [...new Set(ticks(left).map(tick => tick.width))].sort((a, b) => a - b),
      rulerFit: left.getBoundingClientRect().left === rect.left && right.getBoundingClientRect().right === rect.right,
      aligned: guides.every(guide => {
        const line = guide.getBoundingClientRect(), isLeft = guide.classList.contains("is-left");
        return line.height === 1 && (isLeft ? Math.abs(line.left - rect.left) < 0.05 && line.right < center :
          Math.abs(line.right - rect.right) < 0.05 && line.left > center) && bars.every(bar =>
          isLeft ? line.right <= bar.left : line.left >= bar.right);
      }),
      hasStart: !!canvas.querySelector('[data-guide-roles~="start"]'),
      hasEnd: !!canvas.querySelector('[data-guide-roles~="end"]'),
      clipped: !!canvas.querySelector('[data-guide-roles~="clipped-end"][data-clipped="true"]'),
      thresholdFits: threshold.length === 1 && Math.abs(threshold[0].getBoundingClientRect().top - (gainRect.top + gainRect.height * fill / 100)) < 0.08,
      fill, gradient: styles.backgroundImage.startsWith("linear-gradient"),
      labelVertical: getComputedStyle(gain.querySelector(".rail-duration-label")).writingMode === "vertical-rl",
      durFlag: flagFits('.rail-time-bar img[alt="Switzerland"]'),
      pointFlag: flagFits('.rail-tree-action img[alt="Japan"]'),
      hiddenDurLabels: [...canvas.querySelectorAll(".rail-duration-label")].filter(el => getComputedStyle(el).display === "none").length,
      cycleTextFit: [...canvas.querySelectorAll(".rail-cycle-label .rail-cycle-line")].every(line => line.scrollWidth <= line.clientWidth),
      cycleBelowGuide: cycle.getBoundingClientRect().top >= cycleGuide.getBoundingClientRect().bottom,
      midnightDates: [...canvas.querySelectorAll(".rail-time-tick small")].map(el => el.textContent),
      theme: document.documentElement.dataset.theme, background: getComputedStyle(scroller).backgroundColor };
  });
  console.log(label, JSON.stringify(result));
  assert.ok(result.overflow <= 1 && result.ticksMatch && result.rulerFit && result.aligned);
  assert.deepEqual(result.tickWidths, [3, 5, 8]);
  assert.ok(result.hasStart && result.hasEnd && result.clipped && result.thresholdFits);
  assert.ok(result.gradient && result.fill > 0 && result.fill < 100 && result.labelVertical);
  assert.ok(result.pointFlag && result.cycleBelowGuide);
  assert.deepEqual(result.midnightDates, ["01DEC2026", "01DEC2026"]);
  return result;
}

async function desktop(context) {
  const { page, outbound, errors } = await load(context, { width: 1050, height: 900 });
  const widget = page.locator(rail);
  const cycle = widget.getByRole("button", { name: /^Training Cycle · Max E/ });
  const dialog = widget.locator(popup);
  await widget.locator('[data-rail-hours="12"]').click();
  const dark = await geometry(page, "1050px viewport, dark");
  if (snapshot) await widget.locator(".rail-timers").screenshot({ path: join(snapshot, "timeline-narrow-dark.png") });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => tornGuidePreferences.set("theme", "light"));
  const light = await geometry(page, "1440px viewport, light");
  assert.ok(light.width > dark.width && dark.theme === "dark" && light.theme === "light" && dark.background !== light.background);
  assert.ok(dark.cycleTextFit && light.cycleTextFit && dark.durFlag && light.durFlag);
  if (snapshot) await widget.locator(".rail-timers").screenshot({ path: join(snapshot, "timeline-expanded-light.png") });

  await widget.locator(".rail-time-scroll").focus();
  await page.keyboard.press("Tab");
  assert.equal(await widget.locator(".rail-time-bar:focus").count(), 1);
  await cycle.focus();
  await page.keyboard.press("Enter");
  assert.equal(await dialog.isVisible(), true);
  assert.deepEqual(await dialog.locator(".rail-popup-action span").allTextContents(),
    ["Use 49 Candy", "Refill Energy with Points", "Train · 150 E"]);
  assert.match(await dialog.textContent(), /Max E/);
  if (snapshot) await page.screenshot({ path: join(snapshot, "timeline-keyboard-popup.png") });
  await page.clock.runFor(2000);
  assert.equal(await dialog.isVisible(), true);
  assert.equal(await widget.getByRole("button", { name: /^Minute expires/ }).count(), 1);
  await page.keyboard.press("Escape");
  assert.equal(await dialog.isVisible(), false);
  assert.equal(await cycle.evaluate(button => button === document.activeElement), true);
  await widget.locator('[data-rail-view="timeline"]').focus();
  await page.clock.runFor(1000);
  assert.equal(await widget.getByRole("button", { name: /^Minute expires/ }).count(), 0);
  assert.equal(await widget.locator(`[data-rail-at="${pointAt}"] .rail-cycle-label`).count(), 1);
  for (const hours of [24, 36]) {
    await widget.locator(`[data-rail-hours="${hours}"]`).click();
    assert.equal(await widget.locator(".rail-time-scroll").getAttribute("data-hours"), String(hours));
  }
  await widget.locator('[data-rail-hours="48"]').click();
  await widget.locator(".rail-time-scroll").evaluate(el => { el.scrollTop = 140; });
  const tick = widget.locator('.rail-time-ruler.is-left [data-tick-at="' + (Math.ceil(now / hour) * hour + hour) + '"]');
  const tickY = await tick.evaluate(el => el.getBoundingClientRect().top);
  await page.clock.runFor(61000);
  assert.equal(await widget.locator(".rail-time-scroll").evaluate(el => el.scrollTop), 140);
  assert.ok(await tick.evaluate(el => el.getBoundingClientRect().top) < tickY);
  assert.equal(await widget.getByRole("button", { name: /Chain next-hit deadline/ }).count(), 0);

  await widget.locator('[data-rail-view="agenda"]').click();
  await widget.locator('[data-rail-days="1"]').click();
  assert.equal(await widget.getByRole("button", { name: /Chain next-hit deadline/ }).count(), 1);
  assert.equal(await widget.getByRole("button", { name: /Future follow-up/ }).count(), 0);
  await widget.locator('[data-rail-days="2"]').click();
  assert.equal(await widget.getByRole("button", { name: /Future follow-up/ }).count(), 1);
  assert.equal(await widget.getByRole("button", { name: /Candy/ }).count(), 1);
  await page.evaluate(() => {
    tornGuideApi.state.identity = { id: 2, name: "Synthetic 2" };
    tornRightRail.render();
  });
  assert.equal(await widget.getByRole("button", { name: /Synthetic account one/ }).count(), 0);
  await page.evaluate(() => railScenario(2));
  assert.equal(await widget.locator('[data-rail-view="timeline"]').getAttribute("aria-pressed"), "true");
  assert.equal(await widget.locator('[data-rail-hours="24"]').getAttribute("aria-pressed"), "true");
  assert.equal(await widget.getByRole("button", { name: /Synthetic account two/ }).count(), 1);
  await page.evaluate(() => railScenario(1));
  assert.equal(await widget.locator('[data-rail-days="2"]').getAttribute("aria-pressed"), "true");
  await widget.locator('[data-rail-view="timeline"]').click();
  assert.equal(await widget.locator('[data-rail-hours="48"]').getAttribute("aria-pressed"), "true");

  const { arrival, departure, reserved } = await page.evaluate(() => {
    const now = Date.now(), s = tornActivityScheduler.settings();
    const rehab = tornActivityScheduler.rehabWindow({ now, health: { level: "preferred", penalty: 4 },
      manual: [], travelAvailable: true, s });
    const rows = tornActivityScheduler.schedule({ now, rehab, manual: [] });
    const proposal = rows.find(event => event.id === "rehab-proposal");
    tornRightRail.setSchedule(rows, null, tornGuideApi.routeName());
    return { arrival: proposal.arrival, departure: proposal.returnStart, reserved: proposal.end - proposal.tripEnd };
  });
  assert.equal(departure - arrival, 2 * min);
  assert.ok(reserved > 0);
  await widget.locator('[data-rail-hours="12"]').click();
  assert.equal(await widget.locator(`.rail-edge-hash.is-left[data-guide-at="${arrival}"][data-guide-roles~="end"]`).count(), 1);
  assert.equal(await widget.locator(`.rail-edge-hash.is-left[data-guide-at="${departure}"][data-guide-roles~="start"]`).count(), 1);
  assert.equal(await widget.locator(`[data-rail-at="${arrival + min}"] .rail-tree-branch.is-right`).count(), 1);
  await widget.getByRole("button", { name: /^Rehab & stock up/ }).click();
  assert.match(await dialog.textContent(), /Scheduling reservation until/);
  assert.deepEqual(outbound, []);
  assert.deepEqual(errors, []);
  console.log("PASS keyboard and minute redraw, Agenda ranges, account-scoped data/preferences and two-minute Switzerland itinerary with separate reservation");
}

async function touch(context) {
  const { page, outbound, errors } = await load(context, { width: 390, height: 844 });
  const widget = page.locator(rail), dialog = widget.locator(popup);
  await widget.locator('[data-rail-hours="12"]').tap();
  const narrow = await geometry(page, "390px touch viewport, dark");
  assert.ok(narrow.cycleTextFit && narrow.durFlag);
  await widget.getByRole("button", { name: /^Training Cycle · Max E/ }).tap();
  assert.equal(await dialog.isVisible(), true);
  assert.match(await dialog.textContent(), /Use 49 Candy/);
  await widget.locator('[data-rail-section="timers"] summary').first().tap({ position: { x: 2, y: 2 } });
  assert.equal(await dialog.isVisible(), false);
  if (!await widget.locator('[data-rail-section="timers"]').evaluate(el => el.open)) {
    await widget.locator('[data-rail-section="timers"] summary').first().tap();
  }
  await page.setViewportSize({ width: 320, height: 780 });
  await page.evaluate(() => railScenario(1, true));
  const dense = await geometry(page, "320px touch viewport, dense dark");
  assert.ok(dense.lanes >= 12 && dense.narrowest < 9 && dense.hiddenDurLabels > 0);
  if (snapshot) await widget.locator(".rail-timers").screenshot({ path: join(snapshot, "timeline-dense-touch.png") });
  await page.evaluate(() => tornGuidePreferences.set("theme", "light"));
  const denseLight = await geometry(page, "320px touch viewport, dense light");
  assert.equal(denseLight.theme, "light");
  await widget.getByRole("button", { name: /^Fly to Switzerland/ }).tap();
  assert.equal(await dialog.isVisible(), true);
  assert.equal(await dialog.getByRole("img", { name: "Switzerland" }).isVisible(), true);
  assert.match(await dialog.textContent(), /00:59–04:59 TCT/);
  assert.deepEqual(outbound, []);
  assert.deepEqual(errors, []);
  console.log("PASS Chrome touch tap popup and dismiss, rulers and duration lanes at mobile widths");
}

async function main() {
  if (snapshot) await mkdir(snapshot, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", ignoreDefaultArgs: ["--no-sandbox"] });
  try {
    console.log("Timeline runner", process.pid, "Chrome", browser.version());
    for (const [probe, options] of [[desktop, {}], [touch, { hasTouch: true, isMobile: true }]]) {
      const context = await browser.newContext(options);
      try { await probe(context); }
      finally { await context.close(); }
    }
  } finally { await browser.close(); console.log("Closed owned Timeline Chrome"); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
