import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";
import { LarperApi, type Position } from "./mocks/larper-api";
import { API_ORIGIN, APP_ORIGIN, CLERK_BACKEND_ORIGIN, CLERK_FRONTEND_HOST } from "./mocks/origins";

const TILES = "https://tiles.openfreemap.org";
// For what stands in for other companies' servers: Clerk's script and the map tiles. Larper's
// API has its own headers (mocks/cors.ts).
const CORS = { "Access-Control-Allow-Origin": "*" };

export async function signIn(context: BrowserContext): Promise<string> {
  const res = await fetch(`${CLERK_BACKEND_ORIGIN}/session?origin=${encodeURIComponent(APP_ORIGIN)}`);
  const { token, iat } = (await res.json()) as { token: string; iat: number };
  await context.addCookies([
    { name: "__session", value: token, url: APP_ORIGIN },
    { name: "__client_uat", value: String(iat), url: APP_ORIGIN },
  ]);
  return token;
}

/** The phone is here, with location allowed. */
export async function standAt(page: Page, position: Position) {
  await page.context().grantPermissions(["geolocation"], { origin: APP_ORIGIN });
  await page.context().setGeolocation(position);
}

/**
 * `api`: Larper's API for this test. Every page is signed in (`signedIn: false` to not be) and
 * offline apart from the app: Clerk, the API and the map tiles are mocked, and a request to
 * anywhere else, or one the API mock doesn't know, fails the test.
 */
export const test = base.extend<{ signedIn: boolean; api: LarperApi }>({
  signedIn: [true, { option: true }],
  api: [
    async ({ context, signedIn }, run) => {
      const api = new LarperApi();
      const escaped: string[] = [];
      // Clerk's development instances look for this cookie before anything else.
      await context.addCookies([{ name: "__clerk_db_jwt", value: "e2e", url: APP_ORIGIN }]);
      const token = signedIn ? await signIn(context) : undefined;

      // Routes added later win, so the catch-all goes first.
      await context.route((url) => url.origin !== APP_ORIGIN, (route) => {
        escaped.push(route.request().url());
        return route.abort();
      });
      await context.route(`https://${CLERK_FRONTEND_HOST}/**`, (route) =>
        route.fulfill({ path: "e2e/mocks/clerk-browser.js", contentType: "text/javascript", headers: CORS }));
      // An empty map: the pins and controls work, there's just nothing drawn under them.
      await context.route(`${TILES}/**`, (route) => route.fulfill({ body: "", headers: CORS }));
      await context.route(`${TILES}/planet`, (route) =>
        route.fulfill({ json: { tilejson: "3.0.0", tiles: [`${TILES}/{z}/{x}/{y}.pbf`], minzoom: 0, maxzoom: 14 }, headers: CORS }));
      await context.route(`${API_ORIGIN}/**`, (route) => api.handle(route, token));

      await run(api);

      expect(escaped, "requests that left the mocks").toEqual([]);
      expect(api.unanswered, "API calls the mock doesn't know").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
