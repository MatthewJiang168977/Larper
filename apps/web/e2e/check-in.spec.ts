import { expect, standAt, test } from "./fixtures";
import { AT_THE_DOOR, BLOCKS_AWAY, RECORD_SHOP } from "./mocks/larper-api";
import { journalScreen, questScreen } from "./screens";

test("at the door: checked in, and in the journal", async ({ api, page }) => {
  await standAt(page, AT_THE_DOOR);
  await page.goto("/");
  const quest = questScreen(page);
  await quest.accept.click();
  await quest.checkIn.click();

  await expect(quest.card.getByRole("status").filter({ hasText: "Checked in" })).toContainText(RECORD_SHOP.name);
  await expect(quest.done).toBeVisible();
  await expect(quest.checkIn).toBeHidden();
  expect(api.writes.at(-1)).toEqual({
    call: "POST /quests/quest-1/complete",
    body: { lat: AT_THE_DOOR.latitude, lng: AT_THE_DOOR.longitude, accuracy: AT_THE_DOOR.accuracy },
  });

  await quest.card.getByRole("link", { name: "Open your journal" }).click();
  await expect(journalScreen(page).entry(RECORD_SHOP.name)).toContainText("done");
});

test("too far: refused with the distance, then accepted at the door", async ({ page }) => {
  await standAt(page, BLOCKS_AWAY);
  await page.goto("/");
  const quest = questScreen(page);
  await quest.accept.click();
  await quest.checkIn.click();
  await expect(quest.refusal).toContainText("378 m away");
  await expect(quest.done).toBeHidden();

  await standAt(page, AT_THE_DOOR);
  await quest.checkAgain.click();
  await expect(quest.done).toBeVisible();
  await expect(quest.refusal).toBeHidden();
});

test("location off: said so, not checked in, and fixed by turning it on", async ({ page }) => {
  // No permission granted: the browser answers "denied".
  await page.goto("/");
  const quest = questScreen(page);
  await quest.standIn.getByRole("button", { name: "Washington Square" }).click();
  await expect(quest.standIn).toContainText("Location is off for this site.");

  await quest.accept.click();
  await quest.checkIn.click();
  await expect(quest.refusal).toContainText("Not checked in");
  await expect(quest.done).toBeHidden();

  await standAt(page, AT_THE_DOOR);
  await quest.standIn.getByRole("button", { name: "use my location" }).click();
  await expect(quest.standIn).toBeHidden();
  await quest.checkIn.click();
  await expect(quest.done).toBeVisible();
});
