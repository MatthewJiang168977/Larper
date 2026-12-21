import { act, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LandingQuestIdeas } from "./landing-quest-ideas";

const nextSetKey = "larper:landing:next-quest-ideas";

function renderIdeas() {
  return render(<StrictMode><LandingQuestIdeas /></StrictMode>);
}

function ideas() {
  return within(screen.getByRole("list")).getAllByRole("listitem").map((item) => item.textContent);
}

const getItem = vi.fn<(key: string) => string | null>();

beforeEach(() => {
  const stored = new Map<string, string>();
  getItem.mockImplementation((key) => stored.get(key) ?? null);
  vi.stubGlobal("localStorage", {
    getItem,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});

afterEach(() => {
  getItem.mockReset();
  vi.unstubAllGlobals();
});

it("cycles through three different sets on return and wraps around", async () => {
  const first = renderIdeas();
  await waitFor(() => expect(window.localStorage.getItem(nextSetKey)).toBe("1"));
  const initialIdeas = ideas();
  expect(initialIdeas).toHaveLength(3);
  first.unmount();

  const second = renderIdeas();
  await waitFor(() => expect(window.localStorage.getItem(nextSetKey)).toBe("2"));
  expect(ideas()).toHaveLength(3);
  expect(ideas()).not.toEqual(initialIdeas);
  second.unmount();

  const third = renderIdeas();
  await waitFor(() => expect(window.localStorage.getItem(nextSetKey)).toBe("0"));
  expect(ideas()).not.toEqual(initialIdeas);
  third.unmount();

  renderIdeas();
  await waitFor(() => expect(window.localStorage.getItem(nextSetKey)).toBe("1"));
  expect(ideas()).toEqual(initialIdeas);
});

it("rotates when the browser restores the page from its back-forward cache", async () => {
  renderIdeas();
  await waitFor(() => expect(window.localStorage.getItem(nextSetKey)).toBe("1"));
  const initialIdeas = ideas();

  act(() => window.dispatchEvent(new PageTransitionEvent("pageshow")));
  expect(ideas()).toEqual(initialIdeas);

  act(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  expect(ideas()).toHaveLength(3);
  expect(ideas()).not.toEqual(initialIdeas);
  expect(window.localStorage.getItem(nextSetKey)).toBe("2");
});

it("keeps three readable ideas when browser storage is blocked", async () => {
  getItem.mockImplementation(() => {
    throw new DOMException("Access denied", "SecurityError");
  });

  renderIdeas();
  await waitFor(() => expect(getItem).toHaveBeenCalledWith(nextSetKey));
  expect(ideas()).toHaveLength(3);
});
