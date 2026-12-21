import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { questLink } from "@/lib/quest-link";
import { CopyQuestLink } from "./copy-quest-link";

const place = { name: "Cafe Uno", category: "ramen_restaurant", lat: 40.73, lng: -73.99 };
const link = questLink(place, window.location.origin);
const writeText = vi.fn();
const tap = () => act(async () => void fireEvent.click(screen.getByRole("button")));

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});
afterEach(() => vi.unstubAllGlobals());

it("copies the quest's link, says so, then goes back to copy link", async () => {
  render(<CopyQuestLink place={place} />);
  await tap();
  expect(writeText).toHaveBeenCalledExactlyOnceWith(link);
  expect(screen.getByRole("button", { name: "link copied" })).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("Link copied.");
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByRole("button", { name: "copy link" })).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("");
});

it("keeps the confirmation up for its full time after a second tap", async () => {
  render(<CopyQuestLink place={place} />);
  await tap();
  act(() => vi.advanceTimersByTime(1500));
  await tap();
  act(() => vi.advanceTimersByTime(1500));
  expect(screen.getByRole("button", { name: "link copied" })).toBeTruthy();
});

it.each([
  ["refuses", () => writeText.mockRejectedValue(new DOMException("no", "NotAllowedError"))],
  ["has no clipboard", () => vi.stubGlobal("navigator", {})],
])("shows the link to copy by hand when the browser %s", async (_, block) => {
  block();
  render(<CopyQuestLink place={place} />);
  await tap();
  expect(screen.queryByText("link copied")).toBeNull();
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe(link);
  expect(screen.getByRole("status").textContent).toContain("didn't copy");
});
