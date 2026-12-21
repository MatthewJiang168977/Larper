import { describe, expect, it } from "vitest";
import { questLink, readQuestLink } from "./quest-link";
import { scrubString } from "./sentry-scrub";

const place = { name: "Joe's Café & Records #2", category: "record_shop", lat: 40.7309, lng: -73.9964 };
const ORIGIN = "https://playlarper.com";
const hashOf = (over: Record<string, string>) =>
  `#?${new URLSearchParams({ name: "Cafe Uno", category: "cafe", lat: "40.73", lng: "-73.99", ...over })}`;

describe("quest links", () => {
  it("reads back the place it was made from", () => {
    expect(readQuestLink(new URL(questLink(place, ORIGIN)).hash)).toEqual(place);
  });

  it("carries the place and nothing else about the quest", () => {
    const full = { ...place, id: "p1", distanceM: 395, tags: ["vinyl"], phone: "1", website: null, instagram: null };
    const url = new URL(questLink(full, ORIGIN));
    expect(url.origin + url.pathname + url.search).toBe("https://playlarper.com/quest");
    expect([...new URLSearchParams(url.hash.slice(1)).keys()]).toEqual(["name", "category", "lat", "lng"]);
  });

  it("is scrubbed whole from error reports", () => {
    expect(scrubString(`from ${questLink(place, ORIGIN)} to /`)).toBe("from https://playlarper.com/quest# to /");
  });

  it("cuts a very long name instead of making a link that won't open", () => {
    const { hash } = new URL(questLink({ ...place, name: "x".repeat(300) }, ORIGIN));
    expect(readQuestLink(hash)?.name).toBe("x".repeat(200));
  });

  it("keeps the place but not a category that doesn't look like one", () => {
    expect(readQuestLink(hashOf({ category: "Call this number" }))).toMatchObject({ name: "Cafe Uno", category: "" });
    expect(readQuestLink(hashOf({ category: "listening-bar" }))?.category).toBe("listening-bar");
  });

  it.each([
    ["no fragment", ""],
    ["a blank name", hashOf({ name: "  " })],
    ["a very long name", hashOf({ name: "x".repeat(201) })],
    ["a missing position", hashOf({ lat: "" })],
    ["somewhere Larper doesn't cover", hashOf({ lat: "51.5", lng: "-0.12" })],
  ])("rejects %s", (_, hash) => expect(readQuestLink(hash)).toBeNull());
});
