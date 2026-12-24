import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { constants, setPriority, tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, test, type BrowserContext, type CDPSession, type Page, type Route } from "@playwright/test";
import { BLOCKS_AWAY, LarperApi, RECORD_SHOP } from "../mocks/larper-api";
import { API_ORIGIN, APP_ORIGIN, CLERK_BACKEND_ORIGIN, CLERK_FRONTEND_HOST } from "../mocks/origins";

// How long until the quest card is on screen, and how fast it answers a tap.
//
// - A 390 x 844 phone at 4x CPU slowdown. "slow" is 1.6 Mbps with 150 ms latency, "good" is
//   10 Mbps with 40 ms.
// - Sign-in, location and the API answer at once from the mocks, so their time isn't in the
//   numbers. Neither is the size of Clerk's own script: a real visit is slower.
// - First visit: an empty browser profile each time. Reopening: a new tab in a profile that
//   has been here twice, so the HTTP cache and compiled code are warm.
// - Card: from the start of the navigation until the frame after its heading appears.
// - Taps: Event Timing's duration, from the finger lifting to the next frame. "early" is as
//   soon as the card shows, while the map starts; "settled" is three seconds later.
//
// Not Playwright's route(): it switches off the HTTP cache, which reopening depends on.
//
// ORIGINS="before=http://localhost:3101,after=http://localhost:3111" compares builds, taking
// turns on every run so that whatever else the machine is doing hits them all alike.
const BUILDS = (process.env.ORIGINS ?? `now=${APP_ORIGIN}`).split(",").map((b) => {
  const [name, origin] = b.split("=");
  return { name, origin };
});
type Build = (typeof BUILDS)[number];
const RUNS = Number(process.env.RUNS ?? 9);
const CPU = 4;
const NETWORKS = {
  good: { latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 },
  slow: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 },
};
type Network = keyof typeof NETWORKS;

const CLERK_JS = readFileSync("e2e/mocks/clerk-browser.js", "utf8");
const TILES = "https://tiles.openfreemap.org";

interface Sample {
  cardMs: number;
  /** The same card, drawn by React: its buttons work. */
  readyMs: number;
  firstPaintMs: number;
  jsKB: number;
  longTaskMs: number;
  mapBeforeCard: boolean;
  calls: Record<string, number>;
}
// One line per run and per summary, as they happen: a stopped benchmark keeps what it had.
const OUT = "test-results/quest-perf.jsonl";
const save = (line: object) => {
  mkdirSync("test-results", { recursive: true });
  appendFileSync(OUT, JSON.stringify(line) + "\n");
};
// BUDGET_MIN stops taking samples after that many minutes and reports what it has.
const outOfTime = () => Date.now() - Number(process.env.PERF_STARTED) > Number(process.env.BUDGET_MIN ?? 60) * 60_000;

function watchCard(name: string) {
  const w = window as unknown as { cardMs?: number; readyMs?: number; longTasks: [number, number][]; taps: { type: string; ms: number }[] };
  w.longTasks = [];
  w.taps = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => w.longTasks.push([e.startTime, e.duration])))
    .observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => w.taps.push({ type: e.name, ms: e.duration })))
    .observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  // A frame, then a task: after that frame's paint.
  const afterPaint = (done: () => void) => requestAnimationFrame(() => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = done;
    port2.postMessage(0);
  });
  let seen = false;
  const look = () => {
    for (const h of document.querySelectorAll("h1, h2")) {
      if (h.textContent?.trim() !== name || !h.getClientRects().length) continue;
      if (!seen) {
        seen = true;
        afterPaint(() => (w.cardMs = performance.now()));
      }
      if (Object.keys(h).some((k) => k.startsWith("__reactFiber"))) {
        observer.disconnect();
        afterPaint(() => (w.readyMs = performance.now()));
        return;
      }
    }
  };
  const observer = new MutationObserver(look);
  observer.observe(document, { childList: true, subtree: true });
}

async function openProfile(build: Build): Promise<{ build: Build; context: BrowserContext; token: string; goFirst: () => Promise<void>; close: () => Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), "quest-perf-"));
  step("launch browser");
  const context = await chromium.launchPersistentContext(dir, {
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
    locale: "en-US", timezoneId: "America/New_York",
    // Nothing leaves this machine, even from a worker the mocks below don't see.
    args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"],
  });
  const browserCdp = await context.browser()!.newBrowserCDPSession();
  const { processInfo } = await browserCdp.send("SystemInfo.getProcessInfo");
  const pid = processInfo.find((p) => p.type === "browser")!.id;
  step("fetch session");
  const res = await fetch(`${CLERK_BACKEND_ORIGIN}/session?origin=${encodeURIComponent(build.origin)}`);
  const { token, iat } = (await res.json()) as { token: string; iat: number };
  step("cookies");
  await context.addCookies([
    { name: "__clerk_db_jwt", value: "e2e", url: build.origin },
    { name: "__session", value: token, url: build.origin },
    { name: "__client_uat", value: String(iat), url: build.origin },
  ]);
  step("permissions");
  await context.grantPermissions(["geolocation"], { origin: build.origin });
  await context.setGeolocation(BLOCKS_AWAY);
  // Ahead of whatever else this machine is doing. Again after each navigation, which can start
  // a new process.
  const goFirst = async () => {
    const now = await browserCdp.send("SystemInfo.getProcessInfo");
    for (const { id } of now.processInfo) try { setPriority(id, constants.priority.PRIORITY_HIGH); } catch { /* it just ended */ }
  };
  return {
    build, goFirst, context, token,
    close: async () => {
      step("close browser");
      // Chrome can take half a minute to close while the map is drawing: give it five
      // seconds, then end this browser's own process.
      const closed = context.close().catch(() => {});
      const inTime = await Promise.race([closed.then(() => true), new Promise((r) => setTimeout(() => r(false), 5_000))]);
      if (!inTime) {
        step("still closing: ending it");
        if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"]);
        else process.kill(pid, "SIGKILL");
        await Promise.race([closed, new Promise((r) => setTimeout(r, 3_000))]);
      }
      step("delete profile");
      try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* left in the temp folder */ }
    },
  };
}

async function mock(cdp: CDPSession, api: LarperApi, token: string) {
  const cors = { "Access-Control-Allow-Origin": "*" };
  cdp.on("Fetch.requestPaused", (e) => {
    const { url, method, headers, postData } = e.request;
    const fulfill = async (o: { status?: number; json?: unknown; body?: string; contentType?: string; headers?: Record<string, string> }) => {
      const body = o.json === undefined ? (o.body ?? "") : JSON.stringify(o.json);
      const type = o.contentType ?? "application/json";
      await cdp.send("Fetch.fulfillRequest", {
        requestId: e.requestId, responseCode: o.status ?? 200, body: Buffer.from(body).toString("base64"),
        responseHeaders: Object.entries({ "Content-Type": type, ...o.headers }).map(([name, value]) => ({ name, value })),
      }).catch(() => {}); // the page is gone
    };
    if (url.startsWith(API_ORIGIN)) {
      const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
      const request = { method: () => method, url: () => url, headers: () => lower, postDataJSON: () => (postData ? JSON.parse(postData) : null) };
      // The mock leaves preflights to Playwright's route(), which isn't used here, and its own
      // CORS headers only allow port 3101: a compared build is on another.
      const allow = { ...cors, "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "GET,POST" };
      if (method === "OPTIONS") return void fulfill({ status: 204, headers: allow });
      const answer: typeof fulfill = (o) => fulfill({ ...o, headers: cors });
      void api.handle({ request: () => request, fulfill: answer } as unknown as Route, token);
    } else if (url.includes(CLERK_FRONTEND_HOST)) void fulfill({ body: CLERK_JS, contentType: "text/javascript", headers: cors });
    else if (url === `${TILES}/planet`) {
      void fulfill({ json: { tilejson: "3.0.0", tiles: [`${TILES}/{z}/{x}/{y}.pbf`], minzoom: 0, maxzoom: 14 }, headers: cors });
    } else void fulfill({ headers: cors });
  });
  await cdp.send("Fetch.enable", {
    patterns: [`${API_ORIGIN}/*`, `https://${CLERK_FRONTEND_HOST}/*`, `${TILES}/*`].map((urlPattern) => ({ urlPattern })),
  });
}

// Progress as it happens, so a stuck run shows where.
const started = Date.now();
const step = (text: string) => { if (process.env.STEPS) log(`    ${text}`); };
const log = (text: string) => console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${text}`);

// How this machine is running right now: a fixed piece of work, in ms. Other work here (a
// build, a virus scan) can double it. Calm is within 1.5x of this run's better readings (the
// 10th percentile: a single lucky burst doesn't count). A machine that is slow throughout
// still looks calm, so the readings are in the results too: compare them between runs.
const speeds: number[] = [];
const percentile = (p: number) => [...speeds].sort((a, b) => a - b)[Math.floor(p * (speeds.length - 1))];
function speedCheck() {
  const start = performance.now();
  let x = 0;
  for (let i = 0; i < 4e7; i++) x = (x * 31 + i) | 0;
  const ms = performance.now() - start + (x === 0.5 ? 1 : 0);
  speeds.push(ms);
  return { ms, calm: ms < percentile(0.1) * 1.5 };
}
// Waits a little for a calm moment. It never gives up: the run is marked disturbed instead.
async function quietMachine() {
  for (let i = 0; i < 20; i++) {
    if (speedCheck().calm) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

type Profile = Awaited<ReturnType<typeof openProfile>>;
async function visit({ build, context, token, goFirst }: Profile, network: Network): Promise<{ page: Page; sample: Sample; calm: boolean }> {
  step("quiet check");
  const calmBefore = await quietMachine();
  step("new page");
  const page = await context.newPage();
  step("cdp");
  const cdp = await context.newCDPSession(page);
  await mock(cdp, new LarperApi(), token);
  await cdp.send("Network.enable");
  const scripts = new Map<string, { url: string; bytes: number; end?: number }>();
  let origin = 0; // the navigation's start, on the network events' clock
  cdp.on("Network.requestWillBeSent", (e) => {
    if (e.type === "Document" && !origin) origin = e.timestamp;
  });
  cdp.on("Network.responseReceived", (e) => {
    if (e.response.url.startsWith(build.origin) && /\.js(\?|$)/.test(e.response.url)) scripts.set(e.requestId, { url: e.response.url, bytes: 0 });
  });
  cdp.on("Network.loadingFinished", (e) => {
    const s = scripts.get(e.requestId);
    if (s) Object.assign(s, { bytes: e.encodedDataLength, end: (e.timestamp - origin) * 1000 });
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, ...NETWORKS[network] });
  await page.addInitScript(watchCard, RECORD_SHOP.name);
  step("goto");
  await goFirst();
  await page.goto(build.origin, { waitUntil: "commit" });
  await goFirst();
  step("wait for card");
  await page.waitForFunction(() => (window as unknown as { readyMs?: number }).readyMs !== undefined, null, { timeout: 20_000, polling: 50 });
  step("read numbers");
  const seen = await page.evaluate((api) => {
    const w = window as unknown as { cardMs: number; readyMs: number; longTasks: [number, number][] };
    const calls = performance.getEntriesByType("resource").filter((r) => r.name.startsWith(api) || r.name.includes("clerk"));
    return {
      cardMs: w.cardMs,
      readyMs: w.readyMs,
      firstPaintMs: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? NaN,
      longTaskMs: w.longTasks.filter(([start]) => start < w.cardMs).reduce((sum, [, ms]) => sum + ms, 0),
      mapBeforeCard: !!document.querySelector(".maplibregl-map"),
      calls: Object.fromEntries(calls.map((r) => [new URL(r.name).pathname, Math.round(r.startTime)])),
    };
  }, API_ORIGIN);
  const before = [...scripts.values()].filter((s) => s.end !== undefined && s.end <= seen.cardMs);
  return { page, calm: speedCheck().calm && calmBefore, sample: { ...seen, jsKB: before.reduce((sum, s) => sum + s.bytes, 0) / 1024 } };
}

const round = (n: number) => Math.round(n);
function summary(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  return { median: round(s[Math.floor(s.length / 2)]), min: round(s[0]), max: round(s.at(-1)!) };
}
function report(name: string, samples: Sample[]) {
  const result = {
    kept: samples.length,
    cardMs: summary(samples.map((s) => s.cardMs)),
    readyMs: summary(samples.map((s) => s.readyMs)),
    firstPaintMs: summary(samples.map((s) => s.firstPaintMs)),
    jsKB: summary(samples.map((s) => s.jsKB)),
    longTaskMs: summary(samples.map((s) => s.longTaskMs)),
    mapBeforeCard: samples.filter((s) => s.mapBeforeCard).length,
    calls: samples.at(-1)!.calls,
  };
  save({ summary: name, ...result });
  console.log(name, JSON.stringify(result));
}

// Runs every build in turn until each has RUNS samples. A run the machine slowed down in is
// thrown away. Every order comes up equally often, so each build follows each other one as
// often as it is followed by it.
const orders = (list: Build[]): Build[][] =>
  list.length < 2 ? [list] : list.flatMap((b) => orders(list.filter((o) => o !== b)).map((rest) => [b, ...rest]));
const ORDERS = orders(BUILDS);
const ms = (v: unknown) => (typeof v === "number" ? `${round(v)} ms` : `card ${round((v as Sample).cardMs)}, ready ${round((v as Sample).readyMs)} ms`);
async function takeTurns<T>(title: string, run: (build: Build) => Promise<{ value: T; calm: boolean }>) {
  const kept = new Map<Build, T[]>(BUILDS.map((b) => [b, []]));
  for (let turn = 0; turn < RUNS * 2 && !outOfTime() && [...kept.values()].some((v) => v.length < RUNS); turn++) {
    for (const build of ORDERS[turn % ORDERS.length]) {
      if (kept.get(build)!.length >= RUNS) continue;
      const { value, calm } = await run(build);
      log(`  ${build.name}: ${ms(value)}${calm ? "" : " (disturbed, dropped)"}`);
      save({ run: title, build: build.name, turn, calm, value });
      if (calm) kept.get(build)!.push(value);
      else dropped++;
    }
  }
  for (const [build, values] of kept) if (!values.length) throw new Error(`${build.name}: no undisturbed run`);
  return kept;
}
let dropped = 0;

test.beforeEach(({}, info) => {
  test.skip(outOfTime(), "out of time");
  log(info.title);
});
test.beforeAll(async () => {
  for (let i = 0; i < 10; i++) speedCheck();
  // The server's own first render isn't the page's cost.
  for (const build of BUILDS) {
    const profile = await openProfile(build);
    await (await visit(profile, "good")).page.close();
    await profile.close();
  }
});
test.afterAll(() => {
  const machine = { fast: round(percentile(0.1)), usual: round(percentile(0.5)), slow: round(percentile(0.9)), dropped };
  save({ machine });
  log(`machine check, ms: ${JSON.stringify(machine)}`);
});

for (const network of ["good", "slow"] as const) {
  test(`first visit, ${network} connection`, async ({}, info) => {
    const samples = await takeTurns(info.title, async (build) => {
      const profile = await openProfile(build);
      const { sample, calm } = await visit(profile, network);
      await profile.close();
      return { value: sample, calm };
    });
    for (const [build, s] of samples) report(`${build.name}: first visit, ${network}`, s);
  });

  test(`reopening, ${network} connection`, async ({}, info) => {
    // A new profile for every sample. What Chrome keeps of the compiled code is decided once, on
    // an early visit, by which script happened to run first: one profile per build would measure
    // that luck again and again.
    const samples = await takeTurns(info.title, async (build) => {
      const profile = await openProfile(build);
      const reopen = async () => {
        const { page, sample, calm } = await visit(profile, network);
        await page.waitForTimeout(1500); // the map and the caches settle
        await page.close();
        return { value: sample, calm };
      };
      await reopen();
      await reopen();
      const last = await reopen();
      await profile.close();
      return last;
    });
    for (const [build, s] of samples) report(`${build.name}: reopening, ${network}`, s);
  });
}

// Each look's own names, so two builds in different looks can be compared.
const TAPS = { details: /^(quest details|see it on the map)/i, accept: "accept quest", "no thanks": /^(skip|not today)$/ } as const;
for (const when of ["early", "settled"] as const) {
  for (const [name, label] of Object.entries(TAPS)) {
    test(`tap ${name}, ${when}`, async ({}, info) => {
      const profiles = new Map<Build, Profile>();
      for (const build of BUILDS) profiles.set(build, await openProfile(build));
      const times = await takeTurns(info.title, async (build) => {
        const { page, calm } = await visit(profiles.get(build)!, "good");
        step("tap");
        if (when === "settled") await page.waitForTimeout(3000);
        const box = (await page.getByRole("button", { name: label, exact: true }).boundingBox({ timeout: 5_000 }))!;
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(1200);
        // Under 16 ms isn't reported: one frame.
        const ms = await page.evaluate(() =>
          Math.max(16, ...(window as unknown as { taps: { type: string; ms: number }[] }).taps
            .filter((t) => /^(pointerup|click|touchend)$/.test(t.type)).map((t) => t.ms)));
        step("close page");
        await page.close();
        return { value: ms, calm: calm && speedCheck().calm };
      });
      for (const p of profiles.values()) await p.close();
      for (const [build, ms] of times) {
        save({ summary: `${build.name}: tap ${name}, ${when}`, kept: ms.length, ...summary(ms) });
        console.log(`${build.name}: tap ${name}, ${when}`, JSON.stringify(summary(ms)));
      }
    });
  }
}
