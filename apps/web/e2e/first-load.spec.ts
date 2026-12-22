import { expect, standAt, test } from "./fixtures";
import { BLOCKS_AWAY, RECORD_SHOP } from "./mocks/larper-api";
import { questScreen } from "./screens";

// How much JavaScript the quest card waits for, compressed, as the build serves it. It counts
// bytes, not time, so a slow CI machine gives the same answer. Clerk's own script comes from
// Clerk and isn't in it; the map and anything else that starts after the card isn't either.
//
// Over the limit? Load the new code after the card, or raise the limit in the same PR and say
// what it buys. docs/plans/quest-speed.md has the background.
const LIMIT_KB = 360;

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
      if (!w.cardAt && [...document.querySelectorAll("h2")].some((h) => h.textContent === place)) w.cardAt = performance.now();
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
