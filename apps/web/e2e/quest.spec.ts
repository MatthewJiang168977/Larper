import { expect, standAt, test } from "./fixtures";
import { BLOCKS_AWAY, PHOTO_BOOTH, RECORD_SHOP, TEA_COUNTER } from "./mocks/larper-api";
import { questScreen, SCRAPBOOK } from "./screens";

test.beforeEach(({ page }) => standAt(page, BLOCKS_AWAY));

test.describe("signed out", () => {
  test.use({ signedIn: false });
  // Also proves the mocked session is what opens the quest in the tests below.
  test("the quest needs an account", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "sign in" })).toBeVisible();
    await expect(questScreen(page).card).toBeHidden();
  });
});

test("today's quest says what, how far, why and how to get there", async ({ page }) => {
  await page.goto("/");
  const quest = questScreen(page);
  await expect(quest.place(RECORD_SHOP.name)).toBeVisible();
  await expect(quest.card).toContainText(/record store/i);
  await expect(quest.card).toContainText(/about \d+ min/);

  await quest.openDetails();
  await expect(quest.card.getByRole("list", { name: "Why this place" }).getByRole("listitem").first()).toBeVisible();
  await expect(quest.card.getByRole("link", { name: "Directions" }))
    .toHaveAttribute("href", new RegExp(`destination=${RECORD_SHOP.lat},${RECORD_SHOP.lng}`));
});

test("a lead can be looked at from the list and from the map", async ({ page }) => {
  test.skip(SCRAPBOOK, "its map is on another side: scrapbook.spec.ts");
  await page.goto("/");
  const quest = questScreen(page);
  await quest.openDetails();
  await quest.leads.getByRole("button", { name: TEA_COUNTER.name }).click();
  await expect(quest.place(TEA_COUNTER.name)).toBeVisible();
  await expect(quest.accept).toBeHidden(); // only today's quest can be accepted

  await quest.pin(PHOTO_BOOTH.name).press("Enter");
  await expect(quest.place(PHOTO_BOOTH.name)).toBeVisible();
  await quest.pin(RECORD_SHOP.name).press("Enter");
  await expect(quest.accept).toBeVisible();
});

test("accept", async ({ api, page }) => {
  await page.goto("/");
  const quest = questScreen(page);
  await quest.accept.click();
  await expect(quest.checkIn).toBeVisible();
  await expect(quest.notToday).toBeVisible();
  await expect(quest.accept).toBeHidden();
  expect(api.writes).toEqual([{ call: "POST /quests/quest-1/accept", body: null }]);

  await page.reload();
  await expect(quest.place(RECORD_SHOP.name)).toBeVisible();
  await expect(quest.checkIn).toBeVisible();
});

test("a failed accept says so and leaves the quest on offer", async ({ api, page }) => {
  api.fail("POST /quests/quest-1/accept");
  await page.goto("/");
  const quest = questScreen(page);
  await quest.accept.click();
  await expect(page.getByRole("alert").filter({ hasText: "Something went wrong on our end." })).toBeVisible();

  api.recover("POST /quests/quest-1/accept");
  await quest.accept.click();
  await expect(quest.checkIn).toBeVisible();
});

test("skip brings the next quest", async ({ api, page }) => {
  test.skip(SCRAPBOOK, "it has no skip: scrapbook.spec.ts");
  await page.goto("/");
  const quest = questScreen(page);
  await expect(quest.place(RECORD_SHOP.name)).toBeVisible();
  await quest.skip.click();
  await expect(quest.place(TEA_COUNTER.name)).toBeVisible();
  await expect(quest.accept).toBeVisible();
  expect(api.writes).toEqual([{ call: "POST /quests/quest-1/skip", body: null }]);
});

test("not today sets an accepted quest aside, with an optional reason", async ({ api, page }) => {
  test.skip(SCRAPBOOK, "it asks why first: scrapbook.spec.ts");
  await page.goto("/");
  const quest = questScreen(page);
  await quest.accept.click();
  await quest.notToday.click();
  await expect(quest.place(TEA_COUNTER.name)).toBeVisible();

  await quest.whyNot.getByRole("button", { name: "too far" }).click();
  await expect(quest.whyNot).toBeHidden();
  expect(api.writes.slice(1)).toEqual([
    { call: "POST /quests/quest-1/not-today", body: null },
    { call: "POST /quests/quest-1/reason", body: { reason: "too_far" } },
  ]);
});
