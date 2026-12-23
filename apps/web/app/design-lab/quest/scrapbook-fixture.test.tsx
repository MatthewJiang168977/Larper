import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ScrapbookFixture } from "./scrapbook-fixture";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), usePathname: () => "/" }));
vi.mock("@/lib/errors", () => ({ startErrorReportsWhenIdle: () => {} })); // loading it stalls whichever state is up
afterEach(cleanup);

// The preview is where a look gets approved, and production answers 404, so nothing else opens it.
it("the scrapbook preview draws every state it lists", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} unobserve() {} });
  render(<ScrapbookFixture />);
  const names = within(screen.getByLabelText("sample quest")).getAllByRole("option").map((o) => o.textContent!);
  expect(names.length).toBeGreaterThan(20);
  cleanup();
  for (const name of names) {
    render(<ScrapbookFixture state={name} />);
    expect(screen.getByLabelText("sample quest"), name).toHaveProperty("value", name);
    const waits = name === "loading" || name === "locating";
    await vi.waitFor(() => {
      expect(screen.getAllByRole("heading", { level: 1 })[0].textContent, name).toBeTruthy();
      expect(document.querySelector("[data-waiting]") !== null, name).toBe(waits);
    });
    cleanup();
  }
}, 30_000);
