import { expectFits, expectNoViolations, expectTabOrder } from "./checks";
import { demoApi, ready } from "./demo";
import { expect, standAt, test } from "./fixtures";
import { BLOCKS_AWAY, RECORD_SHOP } from "./mocks/larper-api";
import { authScreen, landingScreen, questScreen } from "./screens";

test.use({ signedIn: false });

test.beforeEach(({ page }) => page.goto("/"));

test("says what Larper is and offers the demo and sign-in", async ({ page }) => {
  const landing = landingScreen(page);
  await expect(landing.heading).toBeVisible();
  await expect(landing.pitch).toBeVisible();
  await expect(landing.ideasHeading).toBeVisible();
  await expect(landing.ideas).toHaveCount(3);
  await expect(landing.demo).toBeInViewport();
  await expect(landing.signIn).toBeVisible();
  // Sign-ups are by invitation: nothing here offers one.
  await expect(page.getByRole("button", { name: /start a quest log|sign up/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /sign up/i })).toHaveCount(0);
  for (const [name, link] of Object.entries(landing.legal)) await expect(link).toHaveAttribute("href", `/${name}`);
});

test("fits the screen", async ({ page }) => {
  const landing = landingScreen(page);
  await expectFits(page, [landing.demo, landing.signIn, ...Object.values(landing.legal)]);
});

test("has no accessibility violations", async ({ page }) => {
  await expect(landingScreen(page).demo).toBeVisible();
  await expectNoViolations(page);
});

test("sign in goes to the sign-in page", async ({ page }) => {
  await ready(page);
  await landingScreen(page).signIn.click();
  await expect(page).toHaveURL(/\/sign-in(\?|$)/);
  await expect(authScreen(page).heading("sign in")).toBeVisible();
});

test("works by keyboard", async ({ page }) => {
  const landing = landingScreen(page);
  await ready(page);
  await expectTabOrder(page, { "try the demo": landing.demo, "sign in": landing.signIn, ...landing.legal });
  await landing.signIn.press("Enter");
  await expect(authScreen(page).heading("sign in")).toBeVisible();
});

test.describe("the demo", () => {
  test.beforeEach(({ page }) => standAt(page, BLOCKS_AWAY));

  test("opens today's quest", async ({ api, page }) => {
    const demo = await demoApi(page, api);
    const release = demo.hold();
    await ready(page);
    await landingScreen(page).demo.click();
    await expect(page.getByRole("button", { name: "starting the demo…" })).toBeDisabled();
    release();
    await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();
    expect(demo.asked).toBe(1);
  });

  test("starts from the keyboard", async ({ api, page }) => {
    await demoApi(page, api);
    await ready(page);
    await landingScreen(page).demo.press("Enter");
    await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();
  });

  test("says why it didn't start, and can be tried again", async ({ api, page }) => {
    const demo = await demoApi(page, api);
    demo.refuse = { status: 429, headers: { "Retry-After": "42" } };
    await ready(page);
    const landing = landingScreen(page);
    await landing.demo.click();
    await expect(page.getByRole("alert").filter({ hasText: "Try again in 42 s." })).toBeVisible();
    await expect(landing.demo).toBeEnabled();
    await expectFits(page, [landing.demo, landing.signIn]);
    await expectNoViolations(page);

    demo.refuse = undefined;
    await landing.demo.click();
    await expect(questScreen(page).place(RECORD_SHOP.name)).toBeVisible();
  });
});
