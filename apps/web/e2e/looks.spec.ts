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
