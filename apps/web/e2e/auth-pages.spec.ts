import { expectFits, expectNoViolations, expectTabOrder } from "./checks";
import { demoApi, ready } from "./demo";
import { expect, standAt, test } from "./fixtures";
import { BLOCKS_AWAY, RECORD_SHOP } from "./mocks/larper-api";
import { CLERK_FRONTEND_HOST } from "./mocks/origins";
import { authScreen, landingScreen, questScreen, SCRAPBOOK } from "./screens";

// What Larper puts around Clerk's forms. The forms themselves aren't drawn: see README.md.
test.use({ signedIn: false });

const PAGES = [
  { path: "/sign-in", title: "sign in", form: "sign-in", intro: SCRAPBOOK ? "oh, it's you. come in." : "welcome back. today's quest is waiting." },
  { path: "/sign-up", title: "new account", form: "sign-up", intro: "one quest a day, picked for you." },
] as const;

for (const { path, title, form, intro } of PAGES) {
  test.describe(path, () => {
    test("says what it is, with the way home and the legal pages", async ({ page }) => {
      await page.goto(path);
      const auth = authScreen(page);
      await expect(auth.heading(title)).toBeVisible();
      await expect(page.getByText(intro)).toBeVisible();
      await expect(auth.home).toHaveAttribute("href", "/");
      for (const [name, link] of Object.entries(auth.legal)) await expect(link).toHaveAttribute("href", `/${name}`);
    });

    test("says it is loading until Clerk has started", async ({ page }) => {
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      await page.context().route(`https://${CLERK_FRONTEND_HOST}/**`, async (route) => {
        await held;
        await route.fallback();
      });
      // Not "load": the held script would keep it from coming.
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const auth = authScreen(page);
      await expect(auth.loading(form)).toBeVisible();
      release();
      await expect(auth.loading(form)).toBeHidden();
    });
  });
}

test("sign-in offers the demo, and no other way to make an account", async ({ page }) => {
  await page.goto("/sign-in");
  const auth = authScreen(page);
  await expect(auth.demoPanel).toContainText("just looking? try the shared demo, no account needed.");
  await expect(auth.demo).toBeVisible();
  await expect(auth.signIn).toHaveCount(0);
  await expect(page.getByRole("link", { name: /sign up/i })).toHaveCount(0);
});

test("sign-up links to sign-in, and has no demo", async ({ page }) => {
  await page.goto("/sign-up");
  const auth = authScreen(page);
  await expect(auth.demo).toHaveCount(0);
  await auth.signIn.click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(auth.heading("sign in")).toBeVisible();
});

test("the way home leads to the landing page", async ({ page }) => {
  await page.goto("/sign-in");
  await authScreen(page).home.click();
  await expect(landingScreen(page).demo).toBeVisible();
});

test("sign-in fits the screen", async ({ page }) => {
  await page.goto("/sign-in");
  const auth = authScreen(page);
  await expectFits(page, [auth.home, auth.demo, ...Object.values(auth.legal)]);
});

test("sign-up fits the screen", async ({ page }) => {
  await page.goto("/sign-up");
  const auth = authScreen(page);
  await expectFits(page, [auth.home, auth.signIn, ...Object.values(auth.legal)]);
});

test("sign-in has no accessibility violations", async ({ page }) => {
  await page.goto("/sign-in");
  await ready(page);
  await expect(authScreen(page).loading("sign-in")).toBeHidden();
  await expectNoViolations(page);
});

test("sign-up has no accessibility violations", async ({ page }) => {
  await page.goto("/sign-up");
  await ready(page);
  await expect(authScreen(page).loading("sign-up")).toBeHidden();
  await expectNoViolations(page);
});

test("sign-in works by keyboard", async ({ api, page }) => {
  await standAt(page, BLOCKS_AWAY);
  await demoApi(page, api);
  await page.goto("/sign-in");
  await ready(page);
  const auth = authScreen(page);
  await expectTabOrder(page, { larper: auth.home, "try the demo": auth.demo, ...auth.legal });
  await auth.demo.press("Space");
  await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();
});

test("sign-up works by keyboard", async ({ page }) => {
  await page.goto("/sign-up");
  await ready(page);
  const auth = authScreen(page);
  await expectTabOrder(page, { larper: auth.home, "sign in": auth.signIn, ...auth.legal });
  await auth.signIn.press("Enter");
  await expect(auth.heading("sign in")).toBeVisible();
});
