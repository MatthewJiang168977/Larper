// Runs in the browser before the app starts (Next's instrumentation-client convention), so
// everything imported here is downloaded before the quest card.
import { initAnalytics } from "@/lib/analytics";
import { traceNavigation, watchErrors } from "@/lib/errors";

watchErrors();

// PostHog, on the production deployment only (lib/analytics.ts). It loads in its own
// chunk, so it doesn't hold up start-up.
void initAnalytics();

// Navigation spans for App Router transitions.
export const onRouterTransitionStart = traceNavigation;
