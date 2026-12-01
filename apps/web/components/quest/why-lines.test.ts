import { describe, expect, it } from "vitest";
import type { Reasons } from "@/lib/api";
import { whyLines } from "./why-lines";

const none: Reasons = { liked: [], rarest: null, indie: false };
const lines = (category: string, reasons: Partial<Reasons>, name = "Some Place") =>
  whyLines({ name, category }, { ...none, ...reasons });

const INDIE = "Independent. No other locations that we know of.";

describe("whyLines: Independent", () => {
  it.each([
    ["sculpture_statue", "a statue"],
    ["street_art", "public art"],
    ["monument", "a monument"],
    ["historic_site", "a historic site"],
    ["park", "a park"],
    ["cemetery", "a cemetery"],
    ["library", "a library"],
    ["landmark_and_historical_building", "a landmark"],
  ])("is left off %s (%s), which isn't a business", (category) => {
    expect(lines(category, { indie: true })).not.toContain(INDIE);
  });

  it.each(["ramen_restaurant", "amusement_park", "beer_garden", "vinyl_record_store"])(
    "shows for a one-off business (%s)",
    (category) => {
      expect(lines(category, { indie: true })).toEqual([INDIE]);
    },
  );

  it("is left off a chain", () => {
    expect(lines("ramen_restaurant", { indie: false })).toEqual([]);
  });

  it.each([
    ["Tasty Hand-Pulled Noodles II", false],
    ["Joe's Pizza III", false],
    ["Ray's #2", false],
    ["Ray's No. 3", false],
    ["Studio 54", true],
    ["Pier 17 Cafe", true],
    ["Cafe Uno", true],
    ["Club X-Ray", true],
  ])("for %s a sequel number in the name hides it: shown=%s", (name, shown) => {
    expect(lines("ramen_restaurant", { indie: true }, name).includes(INDIE)).toBe(shown);
  });
});

describe("whyLines: rarity", () => {
  it.each([
    [1, "The only public art spot on Larper's map nearby."],
    [2, "1 of 2 public art spots on Larper's map nearby."],
    [5, "1 of 5 public art spots on Larper's map nearby."],
  ])("shows %i nearby", (nearby, line) => {
    expect(lines("street_art", { rarest: { tag: "public-art", nearby } })).toEqual([line]);
  });

  it("says nothing when the count is unknown (0), rather than 'the only'", () => {
    expect(lines("street_art", { rarest: { tag: "public-art", nearby: 0 } })).toEqual([]);
  });

  it("never claims more than the count says: no 'marked', no 'around here'", () => {
    const all = lines("bar", { liked: ["tiki"], rarest: { tag: "tiki", nearby: 2 }, indie: true }).join(" ");
    expect(all).not.toMatch(/marked|around here/i);
  });

  it.each([6, 19])("says nothing at %i nearby", (nearby) => {
    expect(lines("street_art", { rarest: { tag: "public-art", nearby } })).toEqual([]);
  });
});

describe("whyLines: You've leaned toward", () => {
  it.each([
    // [category, liked, line]
    ["ramen_restaurant", ["ramen"], null], // equal to a word of the category
    ["cafe", ["cafe"], null], // equal to the category
    ["bubble_tea_shop", ["bubble-tea"], null], // contained in the category
    ["ramen_restaurant", ["hand-pulled-noodles", "noodles", "ramen"], "You've leaned toward hand pulled noodles."],
    ["chinese_restaurant", ["noodles", "dumplings"], "You've leaned toward noodles + dumplings."],
    ["coffee_shop", ["matcha", "hojicha", "ube", "cafe"], "You've leaned toward matcha + hojicha + ube."],
    ["cafe", ["cafe", "matcha"], "You've leaned toward matcha."],
  ])("at a %s, liked %j reads %s", (category, liked, line) => {
    expect(lines(category, { liked })).toEqual(line ? [line] : []);
  });

  it("writes tags in plain words, never hyphenated", () => {
    expect(lines("bar", { liked: ["listening-bar"], rarest: { tag: "hand_pulled-noodles", nearby: 1 } })).toEqual([
      "You've leaned toward listening bar.",
      "The only hand pulled noodles spot on Larper's map nearby.",
    ]);
  });
});

describe("whyLines: all together", () => {
  it("drops everything weak from the critique's first quest", () => {
    // The statue: common public art, and not a business.
    expect(lines("sculpture_statue", { liked: [], rarest: { tag: "public-art", nearby: 19 }, indie: true })).toEqual([]);
    // The noodle shop: only the specific tag survives; the "II" hides Independent.
    expect(
      lines(
        "ramen_restaurant",
        { liked: ["hand-pulled-noodles", "noodles", "ramen"], rarest: { tag: "hand-pulled-noodles", nearby: 3 }, indie: true },
        "Tasty Hand-Pulled Noodles II",
      ),
    ).toEqual(["You've leaned toward hand pulled noodles.", "1 of 3 hand pulled noodles spots on Larper's map nearby."]);
  });

  it("keeps the order: liked, rarity, independent", () => {
    expect(lines("bar", { liked: ["tiki"], rarest: { tag: "tiki", nearby: 1 }, indie: true })).toEqual([
      "You've leaned toward tiki.",
      "The only tiki spot on Larper's map nearby.",
      INDIE,
    ]);
  });
});

describe("insider note", () => {
  const reasons = { liked: ["ramen"], rarest: null, indie: false };
  it("comes first, with its source and date", () => {
    const insiderNote = { text: "go at dusk", source: "hand-verified" as const, notedAt: "2026-11-26T15:00:00Z" };
    expect(whyLines({ name: "A", category: "cafe", insiderNote }, reasons)).toEqual([
      "Insider note: go at dusk (checked by Larper, Nov 26, 2026)",
      "You've leaned toward ramen.",
    ]);
  });
  it("is absent without one", () => {
    expect(whyLines({ name: "A", category: "cafe", insiderNote: null }, reasons)).toEqual(["You've leaned toward ramen."]);
  });
});
