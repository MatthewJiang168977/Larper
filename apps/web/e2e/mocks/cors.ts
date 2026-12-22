import path from "node:path";
import { APP_ORIGIN } from "./origins";

// The mocked API's CORS headers, made from the real API's settings (apps/api/src/cors.ts), so
// the mock can't allow a method or header production doesn't.
//
// Required by a computed path, not imported: `next build` type-checks this folder, and must not
// follow it into the API's source and packages.
interface Cors {
  origin: string[];
  methods: string[];
  allowedHeaders: string[];
  exposedHeaders: string[];
  maxAge: number;
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { corsOptions } = require(path.join(__dirname, "../../../api/src/cors")) as {
  corsOptions: (env: Record<string, string>) => Cors;
};
const cors = corsOptions({ CORS_ORIGINS: APP_ORIGIN });

/** What the API adds to its answer to a request from `origin`. */
export function corsHeaders(origin: string | undefined): Record<string, string> {
  if (!origin || !cors.origin.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Expose-Headers": cors.exposedHeaders.join(","),
  };
}

/** The API's answer to a browser's preflight from `origin` (status 204). */
export function preflightHeaders(origin: string | undefined): Record<string, string> {
  if (!origin || !cors.origin.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": cors.methods.join(","),
    "Access-Control-Allow-Headers": cors.allowedHeaders.join(","),
    "Access-Control-Max-Age": String(cors.maxAge),
  };
}
