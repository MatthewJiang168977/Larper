import type { Page, Route } from "@playwright/test";
import { signIn } from "./fixtures";
import type { LarperApi } from "./mocks/larper-api";
import { API_ORIGIN } from "./mocks/origins";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization,content-type",
  "Access-Control-Allow-Methods": "GET,POST,DELETE",
};

/**
 * The demo, for a signed-out page: the API gives a one-time ticket and the stand-in Clerk
 * redeems it. From then on the API answers as the demo account. `asked` counts the tickets
 * asked for; `refuse` answers the next ones with that status; `hold` keeps them waiting until
 * the returned function is called.
 */
export async function demoApi(page: Page, api: LarperApi) {
  let token: string | undefined;
  let held: Promise<void> | undefined;
  const demo = {
    asked: 0,
    refuse: undefined as { status: number; headers?: Record<string, string> } | undefined,
    hold() {
      let release = () => {};
      held = new Promise<void>((resolve) => (release = resolve));
      return release;
    },
  };

  await page.context().route(`${API_ORIGIN}/**`, async (route: Route) => {
    const request = route.request();
    if (new URL(request.url()).pathname !== "/demo/sign-in") return api.handle(route, token);
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    demo.asked += 1;
    await held;
    if (demo.refuse) {
      return route.fulfill({
        status: demo.refuse.status,
        json: { message: "no" },
        headers: { ...CORS, "Access-Control-Expose-Headers": "Retry-After", ...demo.refuse.headers },
      });
    }
    api.me = { ...api.me, demo: true };
    token = await signIn(page.context());
    return route.fulfill({ json: { ticket: "e2e-demo-ticket" }, headers: CORS });
  });
  return demo;
}

/**
 * The page's buttons answer only once its scripts have run. A click before that is lost, so
 * wait for Clerk (the stand-in) to have started.
 */
export async function ready(page: Page) {
  await page.waitForFunction(() => (window as { Clerk?: { loaded?: boolean } }).Clerk?.loaded);
}
