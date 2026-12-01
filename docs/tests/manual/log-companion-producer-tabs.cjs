"use strict";

// Native Chrome acceptance. Requires Playwright Core and installed Chrome.
const assert = require("node:assert/strict");
const { createHash, randomBytes, randomUUID } = require("node:crypto");
const { mkdtemp, readFile, rm } = require("node:fs/promises");
const { createServer } = require("node:http");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { chromium } = require("playwright-core");

const scripts = ["log-records", "log-coverage", "log-archive", "log-export-preview",
  "log-companion-staging", "log-companion-producer-store"];
const server = createServer(async (request, response) => {
  if (request.url === "/") {
    const html = "<!doctype html><title>Producer persistence acceptance</title>" +
      scripts.map(name => `<script src="/${name}.js" defer></script>`).join("");
    response.writeHead(200, { "Content-Type": "text/html" }).end(html);
  } else if (scripts.some(name => request.url === `/${name}.js`)) {
    try {
      const source = await readFile(join(__dirname, "../..", request.url.slice(1)));
      response.writeHead(200, { "Content-Type": "text/javascript" }).end(source);
    } catch { response.writeHead(500).end(); }
  } else response.writeHead(404).end();
});

const owner = "1", foreign = "2", at = Date.now();
const name = "torn-producer-acceptance:" + randomUUID();
const repeated = "Synthetic repeated observation Ω";
const chrome = { channel: "chrome", ignoreDefaultArgs: ["--no-sandbox"] };

async function load(tab, origin) {
  await tab.goto(origin);
  await tab.evaluate(async ({ name, owner, at }) => {
    if (!isSecureContext || !crypto.subtle || !indexedDB) throw Error("Native storage or crypto unavailable");
    const store = await tornCompanionProducerStore.open({ name });
    const yes = () => true;
    const packet = (texts, playerId = owner) => ({ version: 1, playerId, capturedAt: at,
      rows: texts.map(text => ({ at, text })) });
    const f = window.producerFixture = {
      name, owner, at, store, yes, packet, authorized: true,
      review: (id = owner) => store.review(id, yes),
      start: async (reviewed, approved = true, id = owner) => {
        const { lease, ...result } = await store.start(id, reviewed, approved, () => f.authorized);
        f.lease = lease;
        return { ...result, hasLease: !!lease };
      },
      capture: (reviewed, texts, id = owner) => store.capture(f.lease, reviewed, packet(texts, id), at),
      pause: reviewed => store.pause(owner, reviewed, true, yes),
      rawWrite: record => new Promise((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result, tx = db.transaction("producers", "readwrite");
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onabort = () => { db.close(); reject(tx.error); };
          tx.objectStore("producers").put(record);
        };
      })
    };
  }, { name, owner, at });
}

const review = (tab, id = owner) => tab.evaluate(id => producerFixture.review(id), id);
const start = (tab, before, approved = true, id = owner) =>
  tab.evaluate(args => producerFixture.start(...args), [before, approved, id]);
const capture = (tab, before, texts, id = owner) =>
  tab.evaluate(args => producerFixture.capture(...args), [before, texts, id]);
const noLease = (tab, before) => assert.rejects(() => capture(tab, before, ["Unauthorized retry"]), /start required/);

async function racePause(writer, peer, prior) {
  // Hold capture at native SHA-256 completion until the other tab commits pause.
  await writer.evaluate(prior => new Promise((resolve, reject) => {
    const native = SubtleCrypto.prototype.digest;
    SubtleCrypto.prototype.digest = async function (...args) {
      const hash = await native.apply(this, args);
      await new Promise(release => { window.releaseProducerCapture = release; resolve(); });
      return hash;
    };
    window.pendingProducerCapture = producerFixture.capture(prior, ["Competing capture"])
      .finally(() => { SubtleCrypto.prototype.digest = native; });
    window.pendingProducerCapture.catch(reject);
  }), prior);
  let paused;
  try { paused = await peer.evaluate(before => producerFixture.pause(before), prior); }
  finally { await writer.evaluate(() => window.releaseProducerCapture()); }
  assert.equal((await writer.evaluate(() => window.pendingProducerCapture)).status, "stale");
  return paused;
}

async function probeWrites(a, b) {
  assert.equal(await review(a), null);
  await assert.rejects(() => start(a, null, false), /Explicit/);
  const starts = await Promise.all([start(a, null), start(b, null)]);
  assert.deepEqual(starts.map(result => result.status).sort(), ["committed", "stale"]);
  const winner = starts.findIndex(result => result.hasLease);
  assert.ok(winner >= 0);
  const [writer, peer] = winner === 0 ? [a, b] : [b, a];
  const initial = starts[winner].record;
  await noLease(peer, initial);
  const captured = await capture(writer, initial, [repeated, "Separate row", repeated]);
  assert.equal(captured.status, "committed");
  assert.equal(captured.added, 3);
  const first = captured.record;
  const hash = createHash("sha256").update(JSON.stringify([owner, at, repeated])).digest("hex");
  assert.deepEqual(first.stage.entries.filter(entry => entry.row.text === repeated).map(entry => entry.row.sourceId),
    [`${hash}:0001`, `${hash}:0002`]);
  assert.ok(first.stage.entries.every(entry => entry.transferred === false));
  const replay = await capture(writer, first, ["Separate row", repeated]);
  assert.equal(replay.status, "unchanged");
  assert.deepEqual(replay.record, first);
  assert.equal(await review(peer, foreign), null);
  const other = (await start(peer, null, true, foreign)).record;
  const otherRecord = (await capture(peer, other, ["Second owner observation"], foreign)).record;
  await assert.rejects(() => capture(peer, otherRecord, ["Cross-owner observation"]), /foreign/);
  assert.deepEqual(await review(peer, foreign), otherRecord);
  assert.deepEqual(await review(peer), first);

  const changed = structuredClone(first);
  changed.stage.entries[0].row.observedAt++;
  assert.equal((await start(peer, changed)).status, "stale");
  assert.equal((await peer.evaluate(before => producerFixture.pause(before), changed)).status, "stale");
  assert.equal((await capture(writer, changed, ["Stale exact bytes"])).status, "stale");
  await noLease(writer, first);
  assert.deepEqual(await review(peer), first);

  const prior = (await start(writer, first)).record;
  const paused = await racePause(writer, peer, prior);
  assert.equal(paused.status, "committed");
  assert.equal(paused.record.mode, "paused");
  assert.equal(paused.record.generation, prior.generation + 1);
  assert.deepEqual(paused.record.stage, first.stage);
  await noLease(writer, paused.record);
  assert.deepEqual(await review(writer), paused.record);
  const corrupt = structuredClone(paused.record);
  corrupt.stage.entries[0].transferred = true;
  await peer.evaluate(record => producerFixture.rawWrite(record), corrupt);
  try {
    await assert.rejects(() => review(writer), /Untrusted/);
    await assert.rejects(() => start(writer, paused.record), /Untrusted/);
  } finally { await peer.evaluate(record => producerFixture.rawWrite(record), paused.record); }
  assert.deepEqual(await review(peer), paused.record);
  console.log("PASS competing starts and capture/pause, exact-byte CAS, native SHA-256 and occurrence prefixes, owner isolation, stale generation and stored marker refusal");
  return paused.record;
}

async function probeBoundaries(a, b, before) {
  for (const action of ["digest", "get", "put", "complete", "abort", "close"]) {
    await a.evaluate(() => { producerFixture.authorized = true; });
    const fresh = (await start(a, before)).record;
    const result = a.evaluate(async ({ fresh, action }) => {
      const f = producerFixture, db = IDBDatabase.prototype, store = IDBObjectStore.prototype;
      const subtle = SubtleCrypto.prototype;
      const methods = { transaction: db.transaction, get: store.get, put: store.put, digest: subtle.digest };
      let fired = false;
      const interrupt = () => {
        fired = true;
        if (action === "abort") f.store.abortPending();
        else if (action === "close") f.store.close();
        else f.authorized = false;
      };
      if (action === "digest") subtle.digest = async function (...args) {
        const hash = await methods.digest.apply(this, args);
        interrupt();
        return hash;
      };
      else if (action === "complete") db.transaction = function (...args) {
        const tx = methods.transaction.apply(this, args);
        tx.addEventListener("complete", interrupt, { once: true });
        return tx;
      };
      else {
        const method = action === "get" ? "get" : "put";
        store[method] = function (...args) {
          const request = methods[method].apply(this, args);
          request.addEventListener("success", interrupt, { once: true });
          return request;
        };
      }
      try { return await f.capture(fresh, [`Boundary ${action}`]); }
      finally {
        Object.assign(db, { transaction: methods.transaction });
        Object.assign(store, { get: methods.get, put: methods.put });
        Object.assign(subtle, { digest: methods.digest });
        if (!fired) throw Error("Expected native callback did not fire: " + action);
      }
    }, { fresh, action });
    if (action === "complete") {
      const committed = await result;
      assert.equal(committed.status, "committed");
      assert.equal(committed.current, false);
      assert.equal(committed.record.stage.entries.length, fresh.stage.entries.length + 1);
      assert.deepEqual(committed.record.stage.entries.filter(entry => entry.row.text !== "Boundary complete"), fresh.stage.entries);
      before = committed.record;
    } else {
      await assert.rejects(result, /authorization|aborted/i);
      before = fresh;
    }
    assert.deepEqual(await review(b), before);
    await noLease(a, before);
  }
  console.log("PASS native digest/get/put authorization loss and post-put abort/close preserved exact stage; completed write reported committed with no current lease");
  return before;
}

async function probeQuota(context, a, b, origin, before) {
  const fresh = (await start(a, before)).record;
  const session = await context.newCDPSession(a), securityOrigin = new URL(origin).origin;
  const texts = Array.from({ length: 220 }, () => randomBytes(860).toString("base64"));
  try {
    await session.send("Storage.overrideQuotaForOrigin", { origin: securityOrigin, quotaSize: 4096 });
    const usage = await session.send("Storage.getUsageAndQuota", { origin: securityOrigin });
    assert.equal(usage.quota, 4096);
    assert.equal(usage.overrideActive, true);
    // Chrome caches the IndexedDB quota calculation for about 30 seconds.
    await delay(31000);
    await assert.rejects(() => capture(a, fresh, texts), /QuotaExceededError/i);
    assert.deepEqual(await review(b), fresh);
    await noLease(a, fresh);
  } finally {
    try { await session.send("Storage.overrideQuotaForOrigin", { origin: securityOrigin }); }
    finally { await session.detach(); }
  }
  console.log("PASS Chrome-enforced quota rejection preserved exact prior state and revoked capture consent");
  return fresh;
}

async function probeLimits(a, b) {
  for (const [id, width] of [["10", 32], ["11", 1200]]) {
    const result = await a.evaluate(async ({ id, width }) => {
      const f = producerFixture, s = tornCompanionLogStaging;
      const row = group => (`Capacity group ${String(group).padStart(2, "0")} `).padEnd(width, "x");
      const sample = await s.capture(s.create(id), id, f.packet([row(0)], id), true, f.yes, f.at);
      const one = s.validate(sample.state, id);
      let record = (await f.start(null, true, id)).record, bytes = 0, group = 0;
      const timings = [];
      while (record.stage.entries.length < s.MAX_ROWS && bytes + one <= s.MAX_BYTES) {
        const room = Math.min(2000, s.MAX_ROWS - record.stage.entries.length);
        let count = 0;
        while (count < room) {
          const cost = one + 2 * (String(count + 1).length - 1);
          if (bytes + cost > s.MAX_BYTES) break;
          bytes += cost;
          count++;
        }
        const start = performance.now();
        const out = await f.capture(record, Array(count).fill(row(++group)), id);
        const ms = performance.now() - start;
        if (out.status !== "committed" || out.added !== count) throw Error("Capacity population refused");
        record = out.record;
        timings.push({ rows: record.stage.entries.length, added: count, ms: Math.round(ms) });
      }
      if (s.validate(record.stage, id) !== bytes) throw Error("Incorrect measured stage size");
      const prior = record;
      const limitStart = performance.now();
      const limited = await f.capture(prior, [row(0)], id);
      const limitMs = Math.round(performance.now() - limitStart);
      if (limited.status !== "limit" || limited.added !== 0 || limited.record.mode !== "limit" ||
          limited.record.generation !== prior.generation + 1 || JSON.stringify(limited.record.stage) !== JSON.stringify(prior.stage)) {
        throw Error("Logical capacity refusal changed staged observations");
      }
      try {
        await f.capture(limited.record, [row(0)], id);
        throw Error("Limit left capture consent active");
      } catch (error) { if (!/start required/.test(error.message)) throw error; }
      const digest = async state => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",
        new TextEncoder().encode(JSON.stringify(state))))).join(",");
      return { rows: prior.stage.entries.length, bytes, one, timings: timings.slice(-3), limitMs,
        fingerprint: await digest(limited.record) };
    }, { id, width });
    if (width === 32) assert.equal(result.rows, 20000);
    else {
      assert.ok(result.rows < 20000);
      assert.ok(result.bytes <= 32 * 1024 ** 2 && result.bytes + result.one > 32 * 1024 ** 2);
    }
    const persisted = await b.evaluate(async id => {
      const record = await producerFixture.review(id);
      return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",
        new TextEncoder().encode(JSON.stringify(record))))).join(",");
    }, id);
    assert.equal(persisted, result.fingerprint);
    const { fingerprint, ...metrics } = result;
    console.log(`PASS ${width === 32 ? "row" : "byte"} capacity, second-tab full-state readback`, JSON.stringify(metrics));
  }
}

async function probeVersionChange(a, b, before) {
  const running = (await start(a, before)).record;
  await b.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open(producerFixture.name, tornCompanionProducerStore.VERSION + 1);
    request.onblocked = () => reject(Error("Upgrade blocked by an old producer connection"));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => { request.result.close(); resolve(); };
  }));
  await noLease(a, running);
  for (const tab of [a, b]) await assert.rejects(() => review(tab), /authorization/);
  const persisted = await b.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open(producerFixture.name);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction("producers", "readonly");
      const read = tx.objectStore("producers").get(producerFixture.owner);
      tx.onabort = () => { db.close(); reject(tx.error); };
      tx.oncomplete = () => { db.close(); resolve(read.result); };
    };
  }));
  assert.deepEqual(persisted, running);
  await b.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(producerFixture.name);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error("Disposable database deletion was blocked"));
  }));
  await load(b, b.url());
  assert.equal(await review(b), null);
  await noLease(b, running);
  console.log("PASS actual versionchange closed both handles and preserved prior stage; erased test database reopened absent with no implicit consent");
}

async function main() {
  const profile = await mkdtemp(join(tmpdir(), "torn-producer-acceptance-"));
  let context;
  try {
    await new Promise((resolve, reject) => server.listen(0, "127.0.0.1", resolve).once("error", reject));
    const origin = `http://127.0.0.1:${server.address().port}/`;
    console.log("Producer runner", process.pid, "loopback", origin, "disposable profile", profile);
    context = await chromium.launchPersistentContext(profile, chrome);
    console.log("Chrome", context.browser()?.version() ?? await context.pages()[0].evaluate(() => navigator.userAgent));
    let [a, b] = [context.pages()[0], await context.newPage()];
    await Promise.all([load(a, origin), load(b, origin)]);
    const paused = await probeWrites(a, b);
    const interrupted = await probeBoundaries(a, b, paused);
    await load(a, origin);
    const running = await probeQuota(context, a, b, origin, interrupted);
    await context.close();
    context = await chromium.launchPersistentContext(profile, chrome);
    [a, b] = [context.pages()[0], await context.newPage()];
    await Promise.all([load(a, origin), load(b, origin)]);
    assert.deepEqual(await review(a), running);
    assert.deepEqual(await review(b), running);
    await noLease(a, running);
    await assert.rejects(() => start(a, running, false), /Explicit/);
    assert.deepEqual(await review(b), running);
    console.log("PASS clean full Chrome restart retained exact running record and required explicit new review and consent");
    await probeLimits(a, b);
    await probeVersionChange(a, b, running);
  } finally {
    try { await context?.close(); }
    finally {
      await new Promise(resolve => server.close(resolve));
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
      console.log("Closed owned Chrome and loopback server, removed disposable profile");
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
