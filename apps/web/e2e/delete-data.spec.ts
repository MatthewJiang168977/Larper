import { expect, test as base } from "@playwright/test";
import { apiServer } from "./api-server";
import { signIn } from "./fixtures";
import { LarperApi, RECORD_SHOP } from "./mocks/larper-api";
import { API_ORIGIN, APP_ORIGIN } from "./mocks/origins";
import { yourDataScreen } from "./screens";

// Deleting, with the browser's own CORS preflight. No `route` anywhere in this file: with any
// interception on, Playwright answers preflights itself and approves every method. So the API
// mock is a real server (api-server.ts) that the browser reaches by the API's name, the
// stand-in Clerk is put on the page before the app's scripts, and no other name resolves.
type Server = Awaited<ReturnType<typeof apiServer>>;

const test = base.extend<{ api: LarperApi; offMachine: void }, { server: Server }>({
  server: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, run) => {
      const server = await apiServer();
      await run(server);
      server.close();
    },
    { scope: "worker" },
  ],
  launchOptions: [
    async ({ server, launchOptions }, run) => {
      const rules = `MAP ${new URL(API_ORIGIN).host} 127.0.0.1:${server.port}, MAP * ~NOTFOUND, EXCLUDE localhost`;
      await run({ ...launchOptions, args: [...(launchOptions.args ?? []), `--host-resolver-rules=${rules}`] });
    },
    { scope: "worker" },
  ],
  api: async ({ context, server }, run) => {
    const api = new LarperApi();
    api.me = { ...api.me, everCheckedIn: true, privacy: { export: true, deleteHistory: true, deleteAccount: true } };
    api.journal = [{
      id: "quest-1", status: "completed", createdAt: "2026-01-15T15:00:00Z", updatedAt: "2026-01-15T15:00:00Z",
      name: RECORD_SHOP.name, category: RECORD_SHOP.category, reasons: { liked: ["vinyl"], rarest: null, indie: true },
    }];
    await context.addCookies([{ name: "__clerk_db_jwt", value: "e2e", url: APP_ORIGIN }]);
    Object.assign(server, { api, token: await signIn(context), received: [] });
    // Once per browser tab: signing out must stay signed out, which the script reads from cookies.
    await context.addInitScript({ path: "e2e/mocks/clerk-browser.js" });
    await run(api);
    expect(api.unanswered, "API calls the mock doesn't know").toEqual([]);
  },
});

test("delete my history", async ({ api, page, server }) => {
  await page.goto("/account/your-data");
  const data = yourDataScreen(page);
  await data.deleteHistory.click();
  await data.history.word.fill("delete");
  await data.history.go.click();

  await expect(data.status.filter({ hasText: "deleted 1 quest," })).toBeVisible();
  await expect(data.history.dialog).toBeHidden();
  // The browser asked first, and then sent it.
  expect(server.received.filter((r) => r.endsWith(" /me/history"))).toEqual(["OPTIONS /me/history", "DELETE /me/history"]);
  expect(api.writes).toEqual([{ call: "DELETE /me/history", body: null }]);
  expect(api.journal).toEqual([]);
});

test("delete my account", async ({ api, page, server }) => {
  await page.goto("/account/your-data");
  const data = yourDataScreen(page);
  await data.deleteAccount.click();
  await data.account.word.fill("delete");
  await data.account.go.click();

  // Signed out, and back on the landing page.
  await expect(page).toHaveURL(`${APP_ORIGIN}/`);
  await expect(page.getByRole("button", { name: "sign in", exact: true })).toBeVisible();
  expect(server.received).toContain("OPTIONS /me");
  expect(server.received).toContain("DELETE /me");
  expect(api.writes).toEqual([{ call: "DELETE /me", body: null }]);
});
