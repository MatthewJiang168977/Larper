// Error reports, without making the page wait for Sentry (about 50 KB).
//
// Sentry starts once the quest card, or whatever answered first, is on screen; other pages
// start it a few seconds after they load. Until then errors wait here. The first one starts
// Sentry at once, so what's lost is only an error on a page that closes before that finishes.
type Sentry = typeof import("./sentry-client");
type Mechanism = { type: string; handled: boolean };

/** Enough to see what went wrong; an error that repeats doesn't pile up. */
const MAX_WAITING = 20;
const OTHER_PAGES_MS = 5000;

let sentry: Sentry | null = null;
let loading: Promise<void> | null = null;
let load: () => Promise<Sentry> = () => import("./sentry-client");
const waiting: { error: unknown; mechanism?: Mechanism }[] = [];

const send = (error: unknown, mechanism?: Mechanism) =>
  void (mechanism ? sentry!.captureException(error, { mechanism }) : sentry!.captureException(error));

/** Loads Sentry and sends what was waiting. If it can't load, the next error tries again. */
export function startErrorReports(): Promise<void> {
  loading ??= load().then(
    (loaded) => {
      sentry = loaded;
      stopWatching(); // Sentry listens for itself now
      for (const { error, mechanism } of waiting.splice(0)) send(error, mechanism);
    },
    () => {
      loading = null;
    },
  );
  return loading;
}

/** Once the page has a quiet moment: loading Sentry is work, and someone may be tapping. */
export function startErrorReportsWhenIdle() {
  // Safari has no requestIdleCallback.
  if ("requestIdleCallback" in window) requestIdleCallback(() => void startErrorReports(), { timeout: 3000 });
  else setTimeout(startErrorReports, 1000);
}

/** Reports an error the app caught. */
export function reportError(error: unknown, mechanism?: Mechanism) {
  if (sentry) return send(error, mechanism);
  if (waiting.length < MAX_WAITING) waiting.push({ error, mechanism });
  void startErrorReports();
}

// The same two events, named as Sentry's own listeners name them.
const onError = (e: ErrorEvent) =>
  reportError(e.error ?? new Error(e.message), { type: "auto.browser.global_handlers.onerror", handled: false });
const onRejection = (e: PromiseRejectionEvent) =>
  reportError(e.reason, { type: "auto.browser.global_handlers.onunhandledrejection", handled: false });

function stopWatching() {
  window.removeEventListener("error", onError);
  window.removeEventListener("unhandledrejection", onRejection);
}

/** Catches errors from the start. Called once, before the app runs (instrumentation-client.ts). */
export function watchErrors() {
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  const later = () => setTimeout(startErrorReports, OTHER_PAGES_MS);
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
}

/** A navigation started, for Sentry's traces. One before Sentry has loaded isn't traced. */
export function traceNavigation(...args: Parameters<Sentry["captureRouterTransitionStart"]>) {
  sentry?.captureRouterTransitionStart(...args);
}

/** Test only: back to a fresh page, with this in place of Sentry. */
export function resetErrorsForTests(stub: () => Promise<Sentry>) {
  stopWatching();
  sentry = null;
  loading = null;
  waiting.length = 0;
  load = stub;
}
