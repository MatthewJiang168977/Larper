import type { JournalEntry } from "@/lib/api";
import { expect, standAt, test } from "./fixtures";
import { BLOCKS_AWAY, PHOTO_BOOTH, RECORD_SHOP, TEA_COUNTER } from "./mocks/larper-api";
import { journalScreen, questScreen } from "./screens";

const entry = (id: string, name: string, status: JournalEntry["status"], createdAt: string): JournalEntry => ({
  id, name, status, createdAt, updatedAt: createdAt,
  category: "record_store", reasons: { liked: ["vinyl"], rarest: null, indie: true },
});
const HISTORY = [
  entry("3", RECORD_SHOP.name, "offered", "2026-01-15T15:00:00Z"),
  entry("2", TEA_COUNTER.name, "completed", "2026-01-14T15:00:00Z"),
  // Past midnight in UTC, still the 12th in New York.
  entry("1", PHOTO_BOOTH.name, "skipped", "2026-01-13T02:00:00Z"),
];

test("lists every quest, newest first, with its date and how it went", async ({ api, page }) => {
  api.journal = HISTORY;
  await standAt(page, BLOCKS_AWAY);
  await page.goto("/");
  await page.getByRole("link", { name: "journal", exact: true }).click();

  const journal = journalScreen(page);
  await expect(journal.heading).toBeVisible();
  await expect(journal.entries).toContainText([RECORD_SHOP.name, TEA_COUNTER.name, PHOTO_BOOTH.name]);
  await expect(journal.entries).toHaveCount(3);
  await expect(journal.entry(RECORD_SHOP.name)).toContainText("today");
  await expect(journal.entry(TEA_COUNTER.name)).toContainText("done");
  await expect(journal.entry(PHOTO_BOOTH.name)).toContainText("skipped");
  await expect(journal.entry(PHOTO_BOOTH.name)).toContainText("jan 12");

  await journal.toMap.click();
  await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();
});

test("says when there is nothing in it yet", async ({ page }) => {
  await page.goto("/journal");
  await expect(journalScreen(page).empty).toBeVisible();
});

test("a failed load can be tried again", async ({ api, page }) => {
  api.journal = HISTORY;
  api.fail("GET /quests");
  await page.goto("/journal");
  const journal = journalScreen(page);
  await expect(page.getByRole("alert").filter({ hasText: "couldn't open the journal" })).toBeVisible();

  api.recover("GET /quests");
  await journal.retry.click();
  await expect(journal.entries).toHaveCount(3);
});
