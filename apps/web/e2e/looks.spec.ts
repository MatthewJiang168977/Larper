import { expect, standAt, test } from "./fixtures";
import { BLOCKS_AWAY } from "./mocks/larper-api";
import { questScreen, SCRAPBOOK } from "./screens";

// Words only one look's code has.
const TODAY = "Why not today?";
const OTHER = "trust me";

test("the quest screen downloads its own look and no other", async ({ page }) => {
  const files: Promise<string>[] = [];
  page.on("response", (r) => {
    if (/\/_next\/static\/.*\.(js|css)/.test(r.url())) files.push(r.text().catch(() => ""));
  });
  await standAt(page, BLOCKS_AWAY);
  await page.goto("/");
  await expect(questScreen(page).accept).toBeVisible();
  await page.waitForTimeout(1500); // what loads after the card
  const code = (await Promise.all(files)).join("\n");
  expect(code).toContain(SCRAPBOOK ? OTHER : TODAY);
  expect(code).not.toContain(SCRAPBOOK ? TODAY : OTHER);
});

test("error reports start once the quest is up, in any look", async ({ page }) => {
  // Without the wait lib/errors.ts gives other pages, so only the quest screen can start them.
  await page.addInitScript(() => {
    const real = window.setTimeout;
    window.setTimeout = ((f: TimerHandler, ms?: number, ...rest: unknown[]) => (ms === 5000 ? 0 : real(f, ms, ...rest))) as typeof setTimeout;
  });
  const sentry = page.waitForResponse(async (r) => /\/_next\/static\/.*\.js/.test(r.url()) && (await r.text()).includes("sentry.javascript"));
  await standAt(page, BLOCKS_AWAY);
  await page.goto("/");
  await expect(questScreen(page).accept).toBeVisible();
  await sentry;
});

test("each font is downloaded once, and only for a page in its look", async ({ context, page }) => {
  const fonts: string[] = [];
  page.on("request", (r) => /\.woff2/.test(r.url()) && fonts.push(r.url().split("/").at(-1)!));
  await standAt(page, BLOCKS_AWAY);
  await page.goto("/");
  await expect(questScreen(page).accept).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(fonts.filter((f, i) => fonts.indexOf(f) !== i), "downloaded twice").toEqual([]);
  const own = /dela-|daruma-|zen-/;
  expect(fonts.some((f) => own.test(f))).toBe(SCRAPBOOK);

  await context.clearCookies({ name: /^__(session|client_uat)$/ });
  for (const path of ["/", "/sign-in"]) {
    fonts.length = 0;
    await page.goto(path);
    await expect(page.getByRole("button", { name: path === "/" ? "sign in" : "try the demo" })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(fonts.length, path).toBeGreaterThan(0);
    expect(fonts.filter((f) => own.test(f) !== SCRAPBOOK), `${path}: another look's`).toEqual([]);
  }
});
