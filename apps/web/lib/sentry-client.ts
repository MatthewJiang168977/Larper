// Sentry in the browser, in its own chunk: only errors.ts loads it, once the page is up.
// Named imports, so the parts of the SDK nobody uses stay out of the chunk.
import { init } from "@sentry/nextjs";
import { sentryOptions } from "./sentry-options";

init(sentryOptions);

export { captureException, captureRouterTransitionStart } from "@sentry/nextjs";
