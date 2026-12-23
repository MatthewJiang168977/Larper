import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reportError, resetErrorsForTests, startErrorReports, traceNavigation, watchErrors } from "./errors";

const sdk = { captureException: vi.fn(() => ""), captureRouterTransitionStart: vi.fn() };
const load = vi.fn(() => Promise.resolve(sdk as never));

const thrown = (error: unknown, message = "") => window.dispatchEvent(Object.assign(new Event("error"), { error, message }));
const rejected = (reason: unknown) => window.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  resetErrorsForTests(load);
});
afterEach(() => vi.useRealTimers());
const settle = () => vi.advanceTimersByTimeAsync(0);

describe("errors before Sentry has loaded", () => {
  it("are kept, start Sentry, and are sent in order, once", async () => {
    watchErrors();
    const [first, second, third] = [new Error("first"), new Error("second"), new Error("third")];
    thrown(first);
    rejected(second);
    reportError(third);
    expect(sdk.captureException).not.toHaveBeenCalled();
    await settle();
    expect(load).toHaveBeenCalledTimes(1);
    expect(sdk.captureException.mock.calls).toEqual([
      [first, { mechanism: { type: "auto.browser.global_handlers.onerror", handled: false } }],
      [second, { mechanism: { type: "auto.browser.global_handlers.onunhandledrejection", handled: false } }],
      [third],
    ]);
  });

  it("are left to Sentry's own listeners once it has loaded, so none is sent twice", async () => {
    watchErrors();
    await startErrorReports();
    // Stands in for the listener Sentry adds. With none, vitest reports the error as uncaught.
    const sentrys = vi.fn();
    window.addEventListener("error", sentrys);
    thrown(new Error("later"));
    window.removeEventListener("error", sentrys);
    expect(sentrys).toHaveBeenCalledTimes(1);
    expect(sdk.captureException).not.toHaveBeenCalled();
    const caught = new Error("caught by an error page");
    reportError(caught);
    expect(sdk.captureException.mock.calls).toEqual([[caught]]);
  });

  it("don't pile up without end", async () => {
    for (let i = 0; i < 100; i++) reportError(new Error(String(i)));
    await settle();
    expect(sdk.captureException).toHaveBeenCalledTimes(20);
  });

  it("wait for the next try when Sentry can't load", async () => {
    load.mockRejectedValueOnce(new Error("offline"));
    const [lost, next] = [new Error("offline"), new Error("back")];
    reportError(lost);
    await settle();
    expect(sdk.captureException).not.toHaveBeenCalled();
    reportError(next);
    await settle();
    expect(sdk.captureException.mock.calls).toEqual([[lost], [next]]);
  });
});

it("starts on its own a few seconds after a page loads, not before", async () => {
  watchErrors();
  await vi.advanceTimersByTimeAsync(4900);
  expect(load).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(200);
  expect(load).toHaveBeenCalledTimes(1);
});

it("traces navigations once it's there, and ignores them before", async () => {
  traceNavigation("/journal", "push");
  await startErrorReports();
  traceNavigation("/", "push");
  expect(sdk.captureRouterTransitionStart.mock.calls).toEqual([["/", "push"]]);
});
