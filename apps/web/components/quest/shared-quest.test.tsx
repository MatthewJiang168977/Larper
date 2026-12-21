import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { questLink } from "@/lib/quest-link";
import { SharedQuestView } from "./shared-quest";

const open = (name: string) => {
  window.location.hash = new URL(questLink({ name, category: "record_shop", lat: 40.7309, lng: -73.9964 }, "https://x.test")).hash;
};
afterEach(() => {
  window.location.hash = "";
});

it("shows the shared place with directions to it and a way into Larper", () => {
  open("The Basement Record Shop");
  render(<SharedQuestView />);
  expect(screen.getByRole("heading", { name: "The Basement Record Shop" })).toBeTruthy();
  expect(screen.getByText("record shop")).toBeTruthy();
  expect(screen.getByRole("link", { name: "directions" }).getAttribute("href")).toContain("destination=40.7309,-73.9964");
  expect(screen.getByRole("link", { name: "what is larper?" }).getAttribute("href")).toBe("/");
});

it("says so when the link is incomplete", () => {
  render(<SharedQuestView />);
  expect(screen.getByText(/link is incomplete/)).toBeTruthy();
  expect(screen.queryByRole("link", { name: "directions" })).toBeNull();
});

it("follows a second link pasted into the same tab", () => {
  open("First");
  render(<SharedQuestView />);
  open("Second");
  act(() => void window.dispatchEvent(new HashChangeEvent("hashchange")));
  expect(screen.getByRole("heading", { name: "Second" })).toBeTruthy();
});
