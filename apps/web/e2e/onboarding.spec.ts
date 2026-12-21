import { expect, standAt, test } from "./fixtures";
import { BLOCKS_AWAY, RECORD_SHOP, VIBES } from "./mocks/larper-api";
import { onboardingScreen, questScreen } from "./screens";

test.beforeEach(async ({ api, page }) => {
  api.me = { ...api.me, onboarded: false };
  await standAt(page, BLOCKS_AWAY);
});

test("a new account picks its vibes, then gets a quest", async ({ api, page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Set your vibes" }).click();

  const onboarding = onboardingScreen(page);
  await expect(onboarding.card(VIBES[0].title)).toBeVisible();
  await onboarding.like.click();
  await expect(onboarding.card(VIBES[1].title)).toBeVisible();
  await onboarding.pass.click();
  await expect(onboarding.card(VIBES[2].title)).toBeVisible();
  await onboarding.like.click();

  await expect(onboarding.finished).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "vinyl" })).toBeVisible();
  expect(api.writes).toEqual([{ call: "POST /onboarding", body: { liked: ["vinyl", "neon"], passed: ["tea"] } }]);

  await expect(onboarding.toQuest).toBeVisible();
  await page.goto("/");
  await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();
});

test("the last step opens today's quest", async ({ page }) => {
  // A known bug, not a flaky test: coming from "/", the quest never loads until a refresh.
  // The home page is kept alive behind onboarding, and QuestScreen's `meReady` only ever holds
  // its first /me answer, from before onboarding. Fixing it fails this line: delete it then.
  test.fail();
  await page.goto("/");
  await page.getByRole("link", { name: "Set your vibes" }).click();
  const onboarding = onboardingScreen(page);
  for (const vibe of VIBES) {
    await expect(onboarding.card(vibe.title)).toBeVisible();
    await onboarding.like.click();
  }
  await onboarding.toQuest.click();
  await expect(page).toHaveURL("/");
  await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();
});

test("an answer can be taken back", async ({ api, page }) => {
  await page.goto("/onboarding");
  const onboarding = onboardingScreen(page);
  await onboarding.pass.click();
  await expect(onboarding.card(VIBES[1].title)).toBeVisible();
  await onboarding.undo.click();

  for (const vibe of VIBES) {
    await expect(onboarding.card(vibe.title)).toBeVisible();
    await onboarding.like.click();
  }
  await expect(onboarding.finished).toBeVisible();
  expect(api.writes).toEqual([{ call: "POST /onboarding", body: { liked: ["vinyl", "tea", "neon"], passed: [] } }]);
});

test("a failed save keeps the answers", async ({ api, page }) => {
  api.fail("POST /onboarding");
  await page.goto("/onboarding");
  const onboarding = onboardingScreen(page);
  for (const vibe of VIBES) {
    await expect(onboarding.card(vibe.title)).toBeVisible();
    await onboarding.like.click();
  }
  await expect(page.getByRole("alert").filter({ hasText: "couldn't save your answers" })).toBeVisible();

  api.recover("POST /onboarding");
  await page.getByRole("button", { name: "try again" }).click();
  await expect(onboarding.finished).toBeVisible();
  expect(api.writes.at(-1)?.body).toEqual({ liked: ["vinyl", "tea", "neon"], passed: [] });
});
