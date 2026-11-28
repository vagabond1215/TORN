"use strict";

// Isolated Chrome acceptance. Run with Playwright Core available to Node.
const assert = require("node:assert/strict");
const { createHash, randomUUID } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const { createServer } = require("node:http");
const { join } = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { chromium } = require("playwright-core");

const scripts = ["log-records", "log-coverage", "log-archive", "log-export-preview", "log-companion-staging"];
const paths = new Set(scripts.map(name => "/" + name + ".js"));
const server = createServer(async (request, response) => {
  if (request.url === "/") {
    response.writeHead(200, { "Content-Type": "text/html" }).end("<!doctype html><title>Companion Log acceptance</title>");
    return;
  }
  if (!paths.has(request.url)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const source = await readFile(join(__dirname, "../..", request.url.slice(1)));
    response.writeHead(200, { "Content-Type": "text/javascript" }).end(source);
  } catch {
    response.writeHead(500).end();
  }
});

async function probe(context, origin) {
  const tabs = await Promise.all([context.newPage(), context.newPage()]);
  const name = "torn-companion-staging-test:" + randomUUID(), at = Date.now();
  await Promise.all(tabs.map(async tab => {
    await tab.goto(origin);
    for (const script of scripts) await tab.addScriptTag({ url: origin + script + ".js" });
    await tab.evaluate(async ({ name, at }) => {
      if (!isSecureContext || !crypto.subtle) throw Error("Native secure-context crypto unavailable");
      const staging = tornCompanionLogStaging, owner = "1", yes = () => true;
      const archive = await tornLogArchive.open({ name });
      const packet = rows => ({ version: 1, playerId: owner, capturedAt: at, rows });
      const review = () => archive.reviewSources(owner, yes);
      const repeat = { at, text: "Repeated observation" };
      const unicode = { at, text: "Unicode \u03a9 observation" };
      const capture = (state, rows) => staging.capture(state, owner, packet(rows), true, yes, at);
      window.fixture = {
        staging, archive, owner, yes, review, packet, capture, at, repeat, unicode,
        state: staging.create(owner),
        import: (before, packet) => archive.importCompanion(owner, before, packet, true, yes, { now: at }),
        rawWrite: row => new Promise((resolve, reject) => {
          const open = indexedDB.open(name);
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result, tx = db.transaction("records", "readwrite");
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onabort = () => { db.close(); reject(tx.error); };
            tx.objectStore("records").put(row);
          };
        })
      };
    }, { name, at });
  }));
  const [source, reader] = tabs;
  const first = await source.evaluate(async () => {
    const f = fixture;
    f.state = (await f.capture(f.state, [f.repeat, f.unicode, f.repeat])).state;
    const replay = await f.capture(f.state, [f.unicode, f.repeat, f.repeat]);
    const smaller = await f.capture(f.state, [f.repeat]);
    if (replay.status !== "unchanged" || smaller.status !== "unchanged") throw Error("Replay changed multiplicity");
    return f.state;
  });
  const hash = createHash("sha256").update(JSON.stringify(["1", at, "Repeated observation"])).digest("hex");
  assert.deepEqual(first.entries.filter(entry => entry.row.text === "Repeated observation").map(entry => entry.row.sourceId), [hash + ":0001", hash + ":0002"]);

  const prepare = () => source.evaluate(async () => {
    const f = fixture;
    const transfer = await f.staging.prepare(f.state, f.owner, true, f.yes, f.at);
    f.ticket = transfer.ticket;
    return { packet: transfer.packet, pending: transfer.pending, count: transfer.count };
  });
  const review = () => reader.evaluate(() => fixture.review());
  const confirm = (before, mode) => source.evaluate(({ before, mode }) => {
    const f = fixture;
    let live = true;
    const guard = () => live;
    const store = mode === "cancel" || mode === "epoch" ? {
      ...f.archive,
      reviewSources: async (...args) => {
        const result = await f.archive.reviewSources(...args);
        if (mode === "cancel") f.staging.cancel(f.ticket);
        else live = false;
        return result;
      }
    } : f.archive;
    const state = mode === "stage" ? { ...f.state, revision: f.state.revision + 1 } : f.state;
    return f.staging.confirm(f.ticket, state, store, mode === "foreign" ? "2" : f.owner, before, mode !== "consent", guard);
  }, { before, mode });
  const raceImport = async (before, packet) => {
    const outcomes = await Promise.all(tabs.map(tab => tab.evaluate(({ before, packet }) => fixture.import(before, packet), { before, packet })));
    assert.deepEqual(outcomes.map(result => result.status).sort(), ["committed", "stale"]);
  };
  const retain = async (result, before, marked) => {
    assert.equal(result.status, "verified-candidate");
    assert.equal(result.releaseAllowed, false);
    assert.equal(result.marked, marked);
    assert.deepEqual(result.before, before);
    assert.deepEqual(result.state.entries.map(entry => entry.row), before.entries.map(entry => entry.row));
    assert.deepEqual(await source.evaluate(() => fixture.state), before);
    await source.evaluate(state => { fixture.state = state; }, result.state);
  };

  const initial = await prepare(), empty = await review();
  await assert.rejects(() => confirm(empty), /not durably present/);
  await raceImport(empty, initial.packet);
  const imported = await review();
  await assert.rejects(() => confirm(empty), /Archive changed/);
  for (const [mode, reason] of [
    ["stage", /Stale/], ["foreign", /Invalid companion staging state|foreign/i],
    ["consent", /Explicit/], ["epoch", /authorization/], ["cancel", /authorization/]
  ]) {
    await prepare();
    await assert.rejects(() => confirm(imported, mode), reason);
  }
  await prepare();
  const canonical = first.entries.find(entry => entry.row.text.includes("Unicode")).row;
  // Deliberately seed a same-length conflicting record at the existing key.
  const changed = { ...canonical, text: canonical.text.replace("observation", "Observation") };
  await reader.evaluate(row => fixture.rawWrite(row), changed);
  await assert.rejects(() => confirm(imported), /not durably present/);
  assert.equal((await reader.evaluate(({ imported, packet }) => fixture.import(imported, packet), { imported, packet: initial.packet })).status, "conflict");
  await reader.evaluate(row => fixture.rawWrite(row), canonical);
  const pending = source.evaluate(before => {
    const f = fixture;
    const store = {
      ...f.archive,
      readCompanionPage: async (...args) => {
        const page = await f.archive.readCompanionPage(...args);
        await new Promise(resolve => { window.resumeConfirmation = resolve; });
        return page;
      }
    };
    return f.staging.confirm(f.ticket, f.state, store, f.owner, before, true, f.yes);
  }, imported);
  pending.catch(() => {});
  await source.waitForFunction(() => !!window.resumeConfirmation);
  try { await reader.evaluate(() => fixture.archive.invalidate(fixture.owner, fixture.yes)); }
  finally { await source.evaluate(() => window.resumeConfirmation()); }
  await assert.rejects(() => pending, /Archive changed/);
  await retain(await confirm(await review()), first, 3);
  await assert.rejects(() => source.evaluate(changed => {
    const f = fixture, state = structuredClone(f.state);
    state.entries.find(entry => entry.row.sourceId === changed.sourceId).row = changed;
    return f.capture(state, [f.unicode]);
  }, changed), /identity conflict/);
  console.log("PASS native SHA-256 ordinals, replay, foreign/consent/epoch/cancellation fencing and canonical conflict");

  let state = await source.evaluate(async () => {
    const f = fixture;
    f.state = (await f.capture(f.state, Array(2000).fill(f.repeat))).state;
    f.state = (await f.capture(f.state, [{ at: f.at, text: "Extra observation" }])).state;
    return f.state;
  });
  assert.equal(state.entries.length, 2002);
  let fullPrefix = false;
  for (let batch = 0; batch < 2; batch++) {
    const transfer = await prepare();
    assert.ok(transfer.count <= 2000);
    if (transfer.count === 2000) {
      assert.equal(transfer.pending, 1998);
      assert.ok(transfer.packet.rows.every(row => row.text === "Repeated observation"));
      fullPrefix = true;
    }
    await raceImport(await review(), transfer.packet);
    const next = await confirm(await review());
    await retain(next, state, transfer.pending);
    state = next.state;
  }
  assert.ok(fullPrefix && state.entries.every(entry => entry.transferred));
  assert.equal((await review()).companion.count, 2002);
  console.log("PASS two independent tabs transferred and confirmed all 2,002 canonical rows with the full occurrence prefix");

  const apiState = await reader.evaluate(async () => {
    const f = fixture, prior = await f.archive.state(f.owner, f.yes);
    const consent = await f.archive.setConsent(f.owner, prior, true, f.yes);
    if (consent.status !== "committed") throw Error("API fixture consent was refused");
    const ticket = await f.archive.begin(f.owner, f.yes, f.at);
    return f.archive.commit(ticket, {
      log: [{
        id: "synthetic-api-row", timestamp: Math.floor(f.at / 1000),
        details: { id: 1, category: "Fixture", title: "API observation" }, data: {}, params: {}
      }],
      _metadata: { links: { prev: null, next: null } }
    }, f.yes, f.at);
  });
  assert.equal(apiState.status, "committed");
  const beforeFailure = await review();
  assert.equal(beforeFailure.api.count, 1);
  const nextPacket = await source.evaluate(() => fixture.packet(Array(2000).fill({ at: fixture.at, text: "Interrupted batch" })));
  const verifiedPrefix = await reader.evaluate(() => fixture.archive.readCompanionPage(fixture.owner, fixture.yes, { limit: 2 }));
  const verifiedApi = await reader.evaluate(() => fixture.archive.readPage(fixture.owner, fixture.yes));
  const devtools = await context.newCDPSession(source);
  const securityOrigin = new URL(origin).origin;
  try {
    await devtools.send("Storage.overrideQuotaForOrigin", { origin: securityOrigin, quotaSize: 1 });
    const usage = await devtools.send("Storage.getUsageAndQuota", { origin: securityOrigin });
    assert.equal(usage.overrideActive, true);
    assert.equal(usage.quota, 1);
    // Give Chromium's earlier quota estimate time to expire.
    await delay(31000);
    await assert.rejects(() => source.evaluate(({ beforeFailure, nextPacket }) => fixture.import(beforeFailure, nextPacket), { beforeFailure, nextPacket }), /QuotaExceededError/i);
    assert.deepEqual(await review(), beforeFailure);
  } finally {
    try { await devtools.send("Storage.overrideQuotaForOrigin", { origin: securityOrigin }); }
    finally { await devtools.detach(); }
  }
  await assert.rejects(() => source.evaluate(async ({ beforeFailure, nextPacket }) => {
    const original = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args) {
      const request = original.apply(this, args);
      if (this.name === "records") request.addEventListener("success", () => fixture.archive.abortPending(), { once: true });
      return request;
    };
    try { return await fixture.import(beforeFailure, nextPacket); }
    finally { IDBObjectStore.prototype.add = original; }
  }, { beforeFailure, nextPacket }), /abort/i);
  assert.deepEqual(await review(), beforeFailure);
  assert.deepEqual(await reader.evaluate(() => fixture.archive.readCompanionPage(fixture.owner, fixture.yes, { limit: 2 })), verifiedPrefix);
  assert.deepEqual(await reader.evaluate(() => fixture.archive.readPage(fixture.owner, fixture.yes)), verifiedApi);
  assert.deepEqual(await source.evaluate(() => fixture.state), state);
  const canonicalRows = await reader.evaluate(async () => {
    const f = fixture;
    const snapshot = await tornLogExportPreview.prepareUnified(f.archive, f.owner, await f.review(), true, f.yes);
    return snapshot.chunks.filter(chunk => chunk.source === "companion-log")
      .flatMap(chunk => chunk.records).sort((a, b) => a.sourceId.localeCompare(b.sourceId));
  });
  assert.deepEqual(canonicalRows, state.entries.map(entry => entry.row));
  console.log("PASS browser quota and controlled native transaction abort preserved both archive source states and staged rows");

  const limits = await source.evaluate(async () => {
    const f = fixture, s = f.staging, counts = [];
    for (const length of [32, 1200]) {
      const row = group => ({ at: f.at, text: ("Capacity group " + group + " ").padEnd(length, "x") });
      const one = await f.capture(s.create(f.owner), [row(0)]);
      const firstBytes = 2 * JSON.stringify(one.state.entries[0]).length;
      let state = s.create(f.owner), used = 0;
      for (let group = 1; state.entries.length < s.MAX_ROWS && used + firstBytes <= s.MAX_BYTES; group++) {
        const room = Math.min(2000, s.MAX_ROWS - state.entries.length);
        let amount = 0;
        while (amount < room) {
          // The numeric occurrence grows in width. The source ID suffix stays padded.
          const bytes = firstBytes + 2 * (String(amount + 1).length - 1);
          if (used + bytes > s.MAX_BYTES) break;
          used += bytes;
          amount++;
        }
        const batch = await f.capture(state, Array(amount).fill(row(group)));
        if (batch.status !== "staged") throw Error("Limit fixture completed early");
        state = batch.state;
      }
      const refused = await f.capture(state, [row(0)]);
      if (refused.status !== "limit" || refused.added !== 0 || JSON.stringify(refused.state) !== JSON.stringify(state)) {
        throw Error("Capacity refusal changed the prior staged state");
      }
      const measured = state.entries.reduce((n, entry) => n + 2 * JSON.stringify(entry).length, 0);
      if (measured !== used) throw Error("Limit fixture byte estimate differs from serialized state");
      counts.push({ rows: state.entries.length, bytes: measured });
    }
    return counts;
  });
  console.log("PASS exact staging refusal at row and byte ceilings", JSON.stringify(limits));
  await Promise.all(tabs.map(tab => tab.evaluate(() => fixture.archive.close())));
}

async function main() {
  let browser;
  try {
    await new Promise((resolve, reject) => server.listen(0, "127.0.0.1", resolve).once("error", reject));
    const origin = "http://127.0.0.1:" + server.address().port + "/";
    browser = await chromium.launch({ channel: "chrome", ignoreDefaultArgs: ["--no-sandbox"] });
    console.log("Chrome", browser.version(), "runner PID", process.pid, "port", server.address().port);
    const context = await browser.newContext();
    try { await probe(context, origin); }
    finally { await context.close(); }
  } finally {
    try { await browser?.close(); }
    finally { await new Promise(resolve => server.close(resolve)); }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
