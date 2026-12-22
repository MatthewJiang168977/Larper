import { defineConfig } from "@playwright/test";
import e2e from "./playwright.config";

// The quest screen's speed (e2e/perf/quest.perf.ts says how it's measured), on the same
// production build and mocks as the end-to-end tests. Not part of `pnpm test:e2e` or CI: a
// shared runner's timings say nothing.
//   pnpm exec playwright test -c playwright.perf.config.ts
// Results: test-results/quest-perf.jsonl. RUNS=15 for more samples (default 9).
process.env.PERF_STARTED ??= String(Date.now()); // the workers read it (BUDGET_MIN)

export default defineConfig({
  testDir: "./e2e/perf",
  testMatch: "*.perf.ts",
  workers: 1,
  timeout: 60 * 60_000,
  reporter: "list",
  webServer: e2e.webServer,
});
