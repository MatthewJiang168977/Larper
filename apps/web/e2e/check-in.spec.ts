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
  await expect(quest.refusal).toContainText("0.2 mi away");
  await expect(quest.done).toBeHidden();

  await standAt(page, AT_THE_DOOR);
  await quest.checkAgain.click();
  await expect(quest.done).toBeVisible();
  await expect(quest.refusal).toBeHidden();
});

// What the browser says when there's no position to be had. `timed out` keeps failing until the
// check-in's own wait for a reading runs out.
const NO_POSITION = [
  { name: "location denied", says: "off for this site", breakGeolocation: null }, // no permission granted
  {
    name: "location timed out",
    says: "couldn't get it",
    breakGeolocation: () => {
      Geolocation.prototype.watchPosition = (_ok, failed) => {
        setTimeout(() => failed?.({ code: 3, message: "timeout", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }));
        return 1;
      };
    },
  },
  {
    name: "no GPS",
    says: "this device doesn't have one",
    breakGeolocation: () => void Reflect.deleteProperty(Navigator.prototype, "geolocation"),
  },
];

for (const { name, says, breakGeolocation } of NO_POSITION) {
  test(`${name}: nothing is sent, and it says it needs a location`, async ({ api, page }) => {
    if (breakGeolocation) await page.addInitScript(breakGeolocation);
    await page.goto("/");
    const quest = questScreen(page);
    await quest.accept.click();
    await quest.checkIn.click();
    await expect(quest.refusal).toContainText("Checking in needs your location", { timeout: 15_000 }); // the wait is 8 s
    await expect(quest.refusal).toContainText(says);
    await expect(quest.tryAgain).toBeEnabled();
    await expect(quest.done).toBeHidden();
    expect(api.writes.map((w) => w.call)).toEqual(["POST /quests/quest-1/accept"]);
  });
}

test("location off, then on: try again checks in", async ({ page }) => {
  await page.goto("/");
  const quest = questScreen(page);
  await quest.standIn.getByRole("button", { name: "Washington Square" }).click();
  await expect(quest.standIn).toContainText("Location is off for this site.");
  await quest.accept.click();
  await quest.checkIn.click();
  await expect(quest.refusal).toBeVisible();

  await standAt(page, AT_THE_DOOR);
  await quest.tryAgain.click();
  await expect(quest.done).toBeVisible();
  await expect(quest.refusal).toBeHidden();
});

test("a position set by the link (?at=) is used as it is", async ({ api, page }) => {
  await page.goto(`/?at=${AT_THE_DOOR.latitude},${AT_THE_DOOR.longitude}`); // location denied
  const quest = questScreen(page);
  await quest.accept.click();
  await quest.checkIn.click();
  await expect(quest.done).toBeVisible();
  expect(api.writes.at(-1)?.body).toEqual({ lat: AT_THE_DOOR.latitude, lng: AT_THE_DOOR.longitude });
});

test("the demo account checks in from anywhere, labelled as simulated", async ({ api, page }) => {
  api.me = { ...api.me, demo: true };
  await page.goto("/"); // location denied
  const quest = questScreen(page);
  await quest.accept.click();
  await quest.checkIn.click();
  await expect(quest.card.getByRole("status").filter({ hasText: "Simulated check-in" })).toBeVisible();
  await expect(quest.refusal).toBeHidden();
});
