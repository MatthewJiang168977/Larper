import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, standAt, test } from "./fixtures";
import { BLOCKS_AWAY, RECORD_SHOP } from "./mocks/larper-api";
import { questScreen } from "./screens";

// How much JavaScript the quest card waits for, compressed, as the build serves it. It counts
// bytes, not time, so a slow CI machine gives the same answer. Clerk's own script comes from
// Clerk and isn't in it; the map and anything else that starts after the card isn't either.
//
// Over the limit? Load the new code after the card, or raise the limit in the same PR and say
// what it buys. docs/plans/quest-speed.md has the background.
const LIMIT_KB = 255;

test("the quest card doesn't wait for more JavaScript than it should", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "the same files at every width");
  await standAt(page, BLOCKS_AWAY);
  await page.addInitScript((place) => {
    const w = window as unknown as { findPhone: () => void; cardAt?: number };
    // The phone isn't found until the page is quiet: by then it has asked for everything it
    // loads on its own, so what counts doesn't depend on which file wins a race.
    const watch = navigator.geolocation.watchPosition.bind(navigator.geolocation);
    const waiting: (() => void)[] = [];
    navigator.geolocation.watchPosition = (...args) => {
      waiting.push(() => watch(...args));
      return 0;
    };
    w.findPhone = () => waiting.forEach((start) => start());
    new MutationObserver(() => {
      if (!w.cardAt && [...document.querySelectorAll("h1, h2")].some((h) => h.textContent === place)) w.cardAt = performance.now();
    }).observe(document, { childList: true, subtree: true });
  }, RECORD_SHOP.name);

  const scripts = () => page.evaluate(() => {
    const cardAt = (window as unknown as { cardAt?: number }).cardAt ?? Infinity;
    return (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((r) => r.name.startsWith(location.origin) && /\.js($|\?)/.test(r.name) && r.startTime < cardAt)
      .map((r) => ({ file: r.name.split("/").at(-1)!, kb: r.encodedBodySize / 1024 }));
  });

  await page.goto("/");
  await expect(page.getByText("finding you…")).toBeVisible();
  let last = -1;
  await expect.poll(async () => {
    const before = last;
    last = (await scripts()).length;
    return last === before;
  }, { intervals: [1000] }).toBe(true);
  await page.evaluate(() => (window as unknown as { findPhone: () => void }).findPhone());
  await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();

  const files = (await scripts()).sort((a, b) => b.kb - a.kb);
  const total = files.reduce((sum, f) => sum + f.kb, 0);
  const list = files.map((f) => `${f.kb.toFixed(0)} KB ${f.file}`).join("\n");
  console.log(`JavaScript before the quest card: ${total.toFixed(0)} KB (limit ${LIMIT_KB})`);
  expect(files.length, "no scripts found: is this still measuring anything?").toBeGreaterThan(3);
  expect(total, list).toBeLessThanOrEqual(LIMIT_KB);
});

for (const signedIn of [true, false]) {
  test.describe(signedIn ? "signed in" : "signed out", () => {
    test.use({ signedIn });
    // app/page.tsx: the first paint waits for an element by its ID. A wrong ID would only show
    // as a slower page, so it's checked here.
    test("the first paint waits for something that's there", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await standAt(page, BLOCKS_AWAY);
      const html = await (await page.goto("/"))!.text();
      const waitsFor = html.match(/<link[^>]*rel="expect"[^>]*href="#([^"]+)"[^>]*blocking="render"/)?.[1];
      expect(waitsFor).toBeTruthy();
      await expect(page.locator(`[id="${waitsFor}"]`)).toBeAttached();
      await expect(page.locator('link[rel="expect"][blocking]'), "given up waiting by now").toHaveCount(0);
      expect(errors).toEqual([]);
    });
  });
}

// The real page's own wait, on a server whose second part takes three seconds: a slow server
// must not mean a blank screen.
test("a slow second part doesn't leave the page blank", async ({ page, browser }) => {
  const html = await (await page.goto("/"))!.text();
  const link = html.match(/<link[^>]*rel="expect"[^>]*>/)![0];
  const giveUp = html.match(/<script>(setTimeout[^<]*home-wait[^<]*)<\/script>/)![0];
  const server = createServer((_, res) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.write(`<!doctype html><html><head>${link}</head><body>${giveUp}<p>loading</p>${" ".repeat(2048)}`);
    setTimeout(() => res.end(`<p id="home-ready">here</p></body></html>`), 3000);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const context = await browser.newContext(); // away from the mocks, which allow only the app
  try {
    const slow = await context.newPage();
    await slow.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
    const paintedAt = await slow.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0].startTime);
    expect(paintedAt).toBeGreaterThan(400); // it did wait
    expect(paintedAt).toBeLessThan(2500); // but not for the second part
  } finally {
    await context.close();
    server.close();
  }
});
