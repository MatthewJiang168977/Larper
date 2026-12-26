import type { Page } from "@playwright/test";
import { expectContrast, expectFits, expectNoViolations } from "./checks";
import { demoApi, ready } from "./demo";
import { expect, standAt, test } from "./fixtures";
import { BLOCKS_AWAY, RECORD_SHOP } from "./mocks/larper-api";
import { authScreen, landingScreen, questScreen, SCRAPBOOK } from "./screens";

// The signed-out pages as a visitor meets them: slow, small, enlarged, or halfway through a
// form. What they say and do is in landing.spec.ts and auth-pages.spec.ts.
test.use({ signedIn: false });

const phone = (page: Page) => page.viewportSize()!.width < 900;

const PAGES = {
  landing: {
    path: "/",
    controls: (page: Page) => {
      const { demo, signIn, legal } = landingScreen(page);
      return [demo, signIn, ...Object.values(legal)];
    },
  },
  "sign-in": {
    path: "/sign-in",
    controls: (page: Page) => {
      const { home, demo, legal } = authScreen(page);
      return [home, demo, ...Object.values(legal)];
    },
  },
  "sign-up": {
    path: "/sign-up",
    controls: (page: Page) => {
      const { home, signIn, legal } = authScreen(page);
      return [home, signIn, ...Object.values(legal)];
    },
  },
} as const;

/** Everything that was going to load without scrolling has. */
async function settled(page: Page) {
  await ready(page);
  await expect(page.getByText(/^loading (sign-|larper)/)).toBeHidden();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

for (const [name, { path, controls }] of Object.entries(PAGES)) {
  test.describe(name, () => {
    test("every line is readable on what's really behind it", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await settled(page);
      // Only what's on screen is measured, so go down a screen at a time.
      for (let last = -1; ;) {
        const at = await page.evaluate(() => scrollY);
        if (at === last) break;
        last = at;
        await expect.poll(() => page.evaluate(() => [...document.images].every((i) => {
          const { top, bottom } = i.getBoundingClientRect();
          return i.complete || bottom < 0 || top > innerHeight;
        }))).toBe(true);
        await expectContrast(page);
        await page.evaluate(() => window.scrollBy(0, innerHeight * 0.8));
      }
    });

    test("fits a small phone", async ({ page }) => {
      test.skip(!phone(page), "phone sizes");
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto(path);
      await settled(page);
      await expectFits(page, controls(page));
    });

    test("fits with the text twice as big", async ({ page }) => {
      test.fail(!SCRAPBOOK && name === "landing" && phone(page), "known: Larper OS's huge \"larper\" is wider than a phone");
      await page.goto(path);
      await settled(page);
      await page.evaluate(() => {
        const sizes = [...document.querySelectorAll<HTMLElement>("main, main *")].map((el) => [el, parseFloat(getComputedStyle(el).fontSize)] as const);
        for (const [el, px] of sizes) el.style.fontSize = `${px * 2}px`;
      });
      await expectFits(page, controls(page));
    });

    test("asked for less motion, nothing moves", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await settled(page);
      expect(await page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName ?? "transition"))).toEqual([]);
    });

    test("nothing jumps while it loads, or on the way down", async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { shifts: number };
        w.shifts = 0;
        new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.shifts += (e as unknown as { value: number }).value)))
          .observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(path);
      await settled(page);
      for (let i = 0; i < 8; i++) {
        await page.evaluate(() => window.scrollBy(0, innerHeight * 0.7));
        await page.waitForTimeout(150);
      }
      expect(await page.evaluate(() => (window as unknown as { shifts: number }).shifts)).toBeLessThan(SCRAPBOOK ? 0.02 : 0.05); // under 0.1 is good; Larper OS is 0.022 on CI's fonts
    });
  });
}

// How much each page downloads before anyone scrolls, compressed, from Larper itself (Clerk's
// script is Clerk's). Code is what the page's own HTML asks for, since what is fetched afterwards
// for the next page depends on timing. Bytes, not time: a slow CI machine gives the same answer.
// Over a limit? Load it later, or raise the limit in the same PR and say what it buys.
const LIMITS_KB = SCRAPBOOK ? {
  // The pile of stickers (its own test is below), the cloth and the blob beside the name.
  landing: { js: 235, css: 20, font: 45, picture: 150 },
  "sign-in": { js: 235, css: 20, font: 45, picture: 85 },
  "sign-up": { js: 235, css: 20, font: 45, picture: 85 },
} : {
  landing: { js: 235, css: 20, font: 45, picture: 1 },
  // The picture is the map at this hour: 35 to 45 KB, and up to 114 KB on a sharp screen.
  "sign-in": { js: 235, css: 20, font: 45, picture: 50 },
  "sign-up": { js: 235, css: 20, font: 45, picture: 50 },
};

for (const [name, limits] of Object.entries(LIMITS_KB)) {
  test(`${name} downloads no more than it should`, async ({ page }) => {
    test.skip(!phone(page), "measured on a phone");
    const html = await (await page.goto(PAGES[name as keyof typeof PAGES].path))!.text();
    await settled(page);
    // Each file once: the tests' stand-ins turn the browser's cache off, so a picture that the
    // loading screen and then the page both show is listed twice here, and never by a visitor.
    const loaded = await page.evaluate(() => [...new Map((performance.getEntriesByType("resource") as PerformanceResourceTiming[]).map((r) => [r.name, r])).values()]
      .filter((r) => r.name.startsWith(location.origin))
      .map((r) => ({ file: r.name.split("/").at(-1)!, kb: r.encodedBodySize / 1024 })));
    const asked = (ending: string) => loaded.filter((r) => r.file.split("?")[0].endsWith(ending) && html.includes(r.file));
    const kinds = {
      js: asked(".js"), css: asked(".css"),
      font: loaded.filter((r) => /\.woff2/.test(r.file)),
      picture: loaded.filter((r) => /\.(webp|avif|png|jpe?g)(\?|$)/.test(r.file)),
    };
    const sum = (files: typeof loaded) => Math.round(files.reduce((kb, f) => kb + f.kb, 0));
    console.log(`${name}, KB before scrolling: ${Object.entries(kinds).map(([kind, files]) => `${kind} ${sum(files)}`).join(", ")}`);
    expect(sum(kinds.js), "no scripts found: is this still measuring anything?").toBeGreaterThan(50);
    for (const [kind, files] of Object.entries(kinds)) {
      expect(sum(files), `${kind}: ${files.map((f) => `${f.kb.toFixed(1)} ${f.file}`).join(", ")}`).toBeLessThanOrEqual(limits[kind as keyof typeof limits]);
    }
  });
}

test("scrapbook's stickers: under 120 KB at the top, and the rest only on the way down", async ({ page }) => {
  test.skip(!SCRAPBOOK || !phone(page), "scrapbook on a phone");
  await page.goto("/");
  await settled(page);
  await page.waitForTimeout(500);
  const pictures = () => page.evaluate(() => (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
    .filter((r) => r.name.startsWith(location.origin) && r.name.includes(".webp")).map((r) => ({ url: r.name, kb: r.encodedBodySize / 1024 })));
  const pile = await page.locator(".sb-front-pile img").evaluateAll((all) => all.map((i) => (i as HTMLImageElement).currentSrc));
  const top = await pictures();
  const kb = top.filter((p) => pile.includes(p.url)).reduce((sum, p) => sum + p.kb, 0);
  console.log(`stickers at the top: ${pile.length}, ${kb.toFixed(0)} KB`);
  expect(pile.length).toBe(10);
  expect(kb).toBeGreaterThan(20);
  expect(kb).toBeLessThan(120);
  // Besides the pile: the cloth, and the blob beside the name.
  expect(top.filter((p) => !pile.includes(p.url)).map((p) => p.url.split("/").at(-1)!.split(/[.-]/)[0]).sort()).toEqual(["denim", "mark"]);

  await landingScreen(page).ideasHeading.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await pictures()).length).toBeGreaterThan(top.length);
  expect((await pictures()).some((p) => p.url.includes("pigeon")), "the last section, already").toBe(false);
  await landingScreen(page).legal.credits.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await pictures()).some((p) => p.url.includes("pigeon"))).toBe(true);
});

// Clerk's steps each have their own address. An invitation email opens the first of these, and
// a refresh can happen on any of them.
for (const [path, title] of [
  ["/sign-up?__clerk_ticket=e2e-invitation", "new account"],
  ["/sign-up/continue", "new account"],
  ["/sign-up/verify-email-address", "new account"],
  ["/sign-in/factor-one", "sign in"],
] as const) {
  test(`${path} opens on its own`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response!.status()).toBe(200);
    await settled(page);
    await expect(authScreen(page).heading(title)).toBeVisible();
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(path);
  });
}

test("sign-in says why the demo didn't start, and it can be tried again", async ({ api, page }) => {
  await standAt(page, BLOCKS_AWAY);
  const demo = await demoApi(page, api);
  demo.refuse = { status: 429, headers: { "Retry-After": "42" } };
  await page.goto("/sign-in");
  await ready(page);
  const auth = authScreen(page);
  await auth.demo.click();
  const why = page.getByRole("alert").filter({ hasText: "Try again in 42 s." });
  await expect(why).toBeVisible();
  await expect(auth.demo).toBeEnabled();
  await expectFits(page, [auth.demo]);
  await expectNoViolations(page);
  await why.scrollIntoViewIfNeeded();
  await expectContrast(page);

  demo.refuse = undefined;
  await auth.demo.click();
  await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();
});

test("the landing page says why the demo didn't start, readably", async ({ api, page }) => {
  const demo = await demoApi(page, api);
  demo.refuse = { status: 429 };
  await page.goto("/");
  await ready(page);
  await landingScreen(page).demo.click();
  await expect(page.getByRole("alert").filter({ hasText: "Try again in a minute." })).toBeVisible();
  await expectContrast(page);
});

test.describe("before the page's scripts have run", () => {
  test.use({ javaScriptEnabled: false });
  test("the landing page says it is loading", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("status").filter({ hasText: "loading larper…" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "larper", exact: true }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
});
