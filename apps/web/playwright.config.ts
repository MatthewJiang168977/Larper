import { defineConfig } from "@playwright/test";
import { API_ORIGIN, APP_ORIGIN, CLERK_BACKEND_ORIGIN, CLERK_FRONTEND_HOST } from "./e2e/mocks/origins";

// End-to-end tests of the app's screens on a production build, with Larper's API, Clerk
// and the map tiles mocked (e2e/mocks): no real account, key or network. `pnpm test:e2e`.
//
// The keys below only have the right shape. They're set here, over anything in .env.local,
// so a run can never reach a real Clerk instance or the real API.
const appEnv = {
  NEXT_PUBLIC_API_URL: API_ORIGIN,
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: `pk_test_${Buffer.from(`${CLERK_FRONTEND_HOST}$`).toString("base64")}`,
  CLERK_SECRET_KEY: "sk_test_e2e",
  CLERK_API_URL: CLERK_BACKEND_ORIGIN,
  NEXT_PUBLIC_CLERK_SIGN_IN_URL: "/sign-in",
  NEXT_PUBLIC_CLERK_SIGN_UP_URL: "/sign-up",
  NEXT_PUBLIC_CLERK_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_SENTRY_DSN: "",
  // As production runs: sign-ups by invitation, so the demo button is on the landing and
  // sign-in pages. app/page.test.tsx covers the sign-up button shown otherwise.
  NEXT_PUBLIC_SIGNUP_MODE: "restricted",
  NEXT_PUBLIC_WEEKLY_EMAIL_ENABLED: "",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // One retry in CI only to capture a trace: a test that needed it still fails the run.
  retries: process.env.CI ? 1 : 0,
  // Each page draws a WebGL map in software: more at once starve each other.
  workers: process.env.CI ? 2 : 4,
  expect: { timeout: 10_000 },
  failOnFlakyTests: !!process.env.CI,
  reporter: process.env.CI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: APP_ORIGIN, trace: "on-first-retry", locale: "en-US", timezoneId: "America/New_York" },
  // Motion stays on: a click waits for its target to hold still and be uncovered, so an
  // animation that gets in the way of a control fails here.
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    { command: "node e2e/mocks/clerk-backend.mjs", url: `${CLERK_BACKEND_ORIGIN}/v1/jwks` },
    {
      command: `pnpm build && pnpm exec next start -p ${new URL(APP_ORIGIN).port}`,
      url: `${APP_ORIGIN}/privacy`,
      timeout: 300_000,
      env: appEnv,
    },
  ],
});
