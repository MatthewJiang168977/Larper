// Where everything lives in a run. The .invalid hosts can't resolve: the browser's requests
// to them are answered in e2e/fixtures.ts, and an unanswered one fails.
// Two runs on one machine need their own: E2E_PORT=3151 CLERK_BACKEND_PORT=3152 pnpm test:e2e
export const APP_ORIGIN = `http://localhost:${process.env.E2E_PORT ?? 3101}`;
// http, so a test can point it at a real server on this machine (e2e/api-server.ts).
export const API_ORIGIN = "http://api.e2e.invalid";
export const CLERK_FRONTEND_HOST = "clerk.e2e.invalid";
// Clerk's backend API, for the server's token check. A real server: Next calls it from Node.
// The port is also in clerk-backend.mjs. The benchmark sets its own, so both can run at once.
export const CLERK_BACKEND_ORIGIN = `http://127.0.0.1:${process.env.CLERK_BACKEND_PORT ?? 3102}`;
