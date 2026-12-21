// Where everything lives in a run. The .invalid hosts can't resolve: the browser's requests
// to them are answered in e2e/fixtures.ts, and an unanswered one fails.
export const APP_ORIGIN = "http://localhost:3101";
export const API_ORIGIN = "https://api.e2e.invalid";
export const CLERK_FRONTEND_HOST = "clerk.e2e.invalid";
// Clerk's backend API, for the server's token check. A real server: Next calls it from Node.
// The port is also in clerk-backend.mjs.
export const CLERK_BACKEND_ORIGIN = "http://127.0.0.1:3102";
