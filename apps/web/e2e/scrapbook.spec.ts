import type { Page } from "@playwright/test";
import { expectContrast, expectFits, expectNoViolations, expectTabOrder } from "./checks";
import { expect, standAt, test } from "./fixtures";
import { AT_THE_DOOR, BLOCKS_AWAY, PHOTO_BOOTH, RECORD_SHOP, TEA_COUNTER } from "./mocks/larper-api";
import { questScreen, SCRAPBOOK } from "./screens";

// What only the scrapbook look does. The rest of the suite runs on it too.
test.skip(!SCRAPBOOK, "needs NEXT_PUBLIC_LOOK=scrapbook");
test.beforeEach(({ page }) => standAt(page, BLOCKS_AWAY));

const phone = (page: Page) => page.viewportSize()!.width < 900;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("not today asks why, and sends nothing until there's an answer", async ({ api, page }) => {
  await page.goto("/");
  const quest = questScreen(page);
  await quest.notToday.click();
  await expect(quest.whyNot).toBeVisible();
  // On the question. On an answer, it would look picked.
  await expect(page.getByRole("heading", { name: "why not?" })).toBeFocused();
  expect(api.writes).toEqual([]);

  await button(page, "wait, show me again").click();
  await expect(quest.whyNot).toBeHidden();
  await expect(quest.notToday).toBeFocused();
  expect(api.writes).toEqual([]);

  await quest.notToday.click();
  await quest.whyNot.getByRole("button", { name: "too far" }).click();
  await expect(quest.place(TEA_COUNTER.name)).toBeVisible();
  await expect(quest.accept).toBeVisible();
  await expect(quest.place(TEA_COUNTER.name)).toBeFocused();
  expect(api.writes).toEqual([
    { call: "POST /quests/quest-1/not-today", body: null },
    { call: "POST /quests/quest-1/reason", body: { reason: "too_far" } },
  ]);
});

test("an accepted quest can be dropped the same way", async ({ page }) => {
  await page.goto("/");
  const quest = questScreen(page);
  await quest.accept.click();
  await expect(quest.checkIn).toBeVisible();
  await button(page, "drop it").click();
  await quest.whyNot.getByRole("button", { name: "busy" }).click();
  await expect(quest.place(TEA_COUNTER.name)).toBeVisible();
});

test("a backup can be looked at from the list and from the map", async ({ page }) => {
  await page.goto("/");
  const quest = questScreen(page);
  await quest.leads.getByRole("button", { name: TEA_COUNTER.name }).click();
  await expect(quest.place(TEA_COUNTER.name)).toBeVisible();
  await expect(quest.accept).toBeHidden(); // only today's quest can be accepted

  if (phone(page)) await button(page, "see it on the map").click();
  await quest.pin(PHOTO_BOOTH.name).press("Enter");
  await expect(quest.place(PHOTO_BOOTH.name)).toBeVisible();
  await button(page, "back to today's quest").click();
  await expect(quest.accept).toBeVisible();
  if (phone(page)) {
    await button(page, "back to the card").click();
    await expect(quest.leads).toBeVisible();
  }
});

test("the map opens flat, its pins say which is which, and 3D is a button", async ({ page }) => {
  await page.goto("/");
  const quest = questScreen(page);
  await expect(quest.leads).toContainText("backups nearby, not today's quest.");
  await quest.accept.click();
  await expect(quest.pin(RECORD_SHOP.name)).toHaveAccessibleName(`${RECORD_SHOP.name}, today's quest`);
  const backup = quest.pin(TEA_COUNTER.name);
  const number = (await backup.textContent())!;
  await expect(backup).toHaveAccessibleName(`${number}. ${TEA_COUNTER.name}, a backup`);
  await expect(page.getByRole("img", { name: "you are here" })).toBeVisible();
  await button(page, "Switch to 3D view").click();
  await expect(button(page, "Switch to flat 2D view")).toBeVisible();
});

test("accepting starts the wavy line, and it follows them there", async ({ page }) => {
  test.skip(!phone(page), "it's on the phone's map card");
  await page.goto("/");
  const quest = questScreen(page);
  await quest.accept.click();
  await expect(page.getByRole("img", { name: "0% of the way" })).toBeVisible();
  await standAt(page, { ...BLOCKS_AWAY, latitude: (BLOCKS_AWAY.latitude + RECORD_SHOP.lat) / 2 });
  await expect(page.getByRole("img", { name: "50% of the way" })).toBeVisible();

  // Nothing is saved: after a reload there's no start to measure from.
  await page.reload();
  await expect(quest.checkIn).toBeVisible();
  await expect(page.getByRole("img", { name: /of the way/ })).toBeHidden();
});

// A phone with its browser's bars showing, and two small ones.
const SIZES = [{ width: 390, height: 664 }, { width: 375, height: 553 }, { width: 320, height: 568 }];
for (const size of SIZES) {
  test(`both buttons are always in reach at ${size.width}x${size.height}`, async ({ page }) => {
    test.skip(!phone(page), "phone sizes");
    await page.setViewportSize(size);
    await page.goto("/");
    const quest = questScreen(page);
    const dock = page.getByRole("navigation", { name: "larper" });
    // Whole, above the dock, and nothing on top. Not `click`, which would scroll to them.
    const inReach = async (...names: string[]) => {
      for (const name of names) {
        await expect(async () => {
          const top = (await dock.boundingBox())!.y;
          const box = (await button(page, name).boundingBox())!;
          expect(box.y).toBeGreaterThan(0);
          expect(box.y + box.height, `${name} above the dock`).toBeLessThanOrEqual(top);
          const covered = await button(page, name).evaluate((el) => {
            const r = el.getBoundingClientRect();
            return [r.top + 3, r.bottom - 3].some((y) => !el.contains(document.elementFromPoint(r.x + r.width / 2, y)));
          });
          expect(covered, `${name} covered`).toBe(false);
        }).toPass({ timeout: 5_000 });
      }
    };
    await expect(quest.place(RECORD_SHOP.name)).toBeVisible();
    await inReach("not today", "accept quest");

    // There's more below, and it says so, in a row of its own: over nothing, and under nothing.
    const [facts, more, no] = await Promise.all([
      page.getByRole("group", { name: "Place details" }), page.getByRole("button", { name: /^more/ }), button(page, "not today"),
    ].map(async (part) => (await part.boundingBox())!));
    expect(more.y).toBeGreaterThanOrEqual(facts.y + facts.height);
    expect(more.y + more.height).toBeLessThanOrEqual(no.y);
    // The name stays while the rest scrolls.
    await page.getByRole("button", { name: /^more/ }).click();
    await expect(page.getByRole("button", { name: /^more/ })).toBeHidden();
    await quest.leads.getByRole("button").last().scrollIntoViewIfNeeded();
    await expect(quest.place(RECORD_SHOP.name)).toBeInViewport({ ratio: 1 });
    await inReach("not today", "accept quest");

    await button(page, "not today").click();
    await inReach("not my thing", "closed", "wait, show me again");
    await button(page, "wait, show me again").click();
    await quest.accept.click();
    await inReach("drop it", "i'm here");
    await quest.checkIn.click();
    await expect(quest.refusal).toBeVisible();
    await inReach("drop it", "i'm here");
    await button(page, "back to the card").click();
    await inReach("drop it", "i'm here");
  });
}

/** Each state worth looking at, reached the way a person does. */
const STATES: Record<string, (page: Page) => Promise<void>> = {
  offered: async () => {},
  "scrolled to the backups": async (page) => {
    await questScreen(page).leads.getByRole("button").last().scrollIntoViewIfNeeded();
  },
  "location off": async (page) => {
    await page.context().clearPermissions();
    await page.reload();
    await questScreen(page).standIn.getByRole("button", { name: "Washington Square" }).click();
    await expect(questScreen(page).standIn).toContainText("Location is off for this site.");
  },
  "why not?": async (page) => questScreen(page).notToday.click(),
  "a backup": async (page) => questScreen(page).leads.getByRole("button", { name: TEA_COUNTER.name }).click(),
  accepted: async (page) => questScreen(page).accept.click(),
  "too far": async (page) => {
    await questScreen(page).accept.click();
    await questScreen(page).checkIn.click();
    await expect(questScreen(page).refusal).toBeVisible();
  },
  done: async (page) => {
    await questScreen(page).accept.click();
    await standAt(page, AT_THE_DOOR);
    await questScreen(page).checkIn.click();
    await expect(questScreen(page).done).toBeVisible();
  },
};
for (const [state, reach] of Object.entries(STATES)) {
  test(`${state}: accessible, and readable on whatever is behind it`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();
    await reach(page);
    await page.mouse.move(0, 0);
    await expectNoViolations(page);
    await expectContrast(page);
  });
}

for (const [name, call] of [["the quest", "GET /quests/today"], ["the account", "GET /me"]] as const) {
  test(`${name} didn't load: accessible and readable`, async ({ api, page }) => {
    api.fail(call);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("alert").getByRole("heading")).toBeVisible();
    await expectNoViolations(page);
    await expectContrast(page);
  });
}

test("new here: accessible, readable, and on to the vibes", async ({ api, page }) => {
  api.me = { ...api.me, onboarded: false };
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "first, what are you into?" })).toBeVisible();
  await expectNoViolations(page);
  await expectContrast(page);
  await page.getByRole("link", { name: "set your vibes" }).click();
  await expect(page).toHaveURL(/\/onboarding/);
});

test("the keyboard reaches the actions, and each shows it", async ({ page }) => {
  await page.goto("/");
  const quest = questScreen(page);
  await expect(quest.place(RECORD_SHOP.name)).toBeVisible();
  const dock = page.getByRole("navigation", { name: "larper" });
  await expectTabOrder(page, {
    directions: quest.card.getByRole("link", { name: "directions" }),
    "not today": quest.notToday, "accept quest": quest.accept,
    ...(phone(page) && { journal: dock.getByRole("link", { name: "journal" }) }),
  });
  await expectFits(page, [quest.notToday, quest.accept, dock.getByRole("link", { name: "you" })]);
});

test("asked for less motion, nothing moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await STATES.done(page);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => {
    const el = (a.effect as KeyframeEffect).target;
    return el?.closest(".scrapbook") && !el.closest(".sb-map");
  }).length)).toBe(0);
});

test("asked for less motion, \"more\" jumps instead of gliding", async ({ page }) => {
  test.skip(!phone(page), "a wide screen has room for it all");
  await page.setViewportSize({ width: 375, height: 553 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(questScreen(page).accept).toBeVisible();
  await expect(button(page, "more")).toBeVisible();
  const moved = await page.evaluate(() => {
    document.querySelector<HTMLElement>(".sb-more")!.click();
    const scroller = document.querySelector(".sb-scroller")!;
    const at = scroller.scrollTop;
    return new Promise<number[]>((done) => setTimeout(() => done([at, scroller.scrollTop]), 600));
  });
  expect(moved[0]).toBeGreaterThan(0);
  expect(moved[1]).toBe(moved[0]);
});

test("a map opened before it was ready doesn't start over", async ({ page }) => {
  test.skip(!phone(page), "on a wide screen it's beside the card");
  await page.addInitScript(() => { window.requestIdleCallback = () => 0; }); // never a quiet moment
  await page.goto("/");
  await button(page, "see it on the map").click();
  const map = await page.locator(".maplibregl-map").elementHandle();
  await button(page, "back to the card").click();
  await expect(questScreen(page).accept).toBeVisible();
  expect(await map!.evaluate((el) => el.isConnected)).toBe(true);
});

test("the card doesn't move once it's up", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { shifts: number };
    w.shifts = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.shifts += (e as unknown as { value: number }).value)))
      .observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  await expect(questScreen(page).accept).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500); // the map arrives behind it
  expect(await page.evaluate(() => (window as unknown as { shifts: number }).shifts)).toBeLessThan(0.02);
});
