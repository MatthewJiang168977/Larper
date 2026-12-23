import { describe, expect, it } from "vitest";
import type { PlaceView } from "@/lib/api";
import { questFacts } from "./quest-facts";

const now = new Date("2026-12-22T20:00:00Z");
const from = { lat: 40.7295, lng: -73.9965 };
const span = (a: string, b: string) => ({ from: a, to: b, nextDay: false });
const open = {
  status: "known", state: "open", today: [span("11:00", "21:00")],
  nextChange: { at: "21:00", day: "today", weekday: "tue", to: "closed" },
  source: "osm", sourceUrl: null, fetchedAt: "2026-12-20T00:00:00Z", services: [],
};
const facts = (hours?: object, standIn = false) => questFacts({
  id: "p", name: "Tsuru", category: "tea_house", tags: [], lat: 40.7356, lng: -73.9961, distanceM: 680,
  website: null, instagram: null, phone: null, hours,
} as unknown as PlaceView, { from, standIn, now });
const rows = (...args: Parameters<typeof facts>) => Object.fromEntries(facts(...args).rows.map((r) => [r.name, r.value]));

describe("quest facts", () => {
  it("are the walk and when it closes, and nothing twice", () => {
    expect(rows(open)).toEqual({ walk: expect.stringMatching(/^about \d+ min$/), hours: "open now · closes 9 pm" });
  });

  it("add today's hours when the hours row doesn't say when it closes", () => {
    expect(rows({ ...open, nextChange: null })).toMatchObject({ hours: "open now", today: "11 am–9 pm" });
  });

  it("add today's hours when it closes and opens again", () => {
    const lunch = { ...open, today: [span("11:00", "15:00"), span("17:00", "21:00")], nextChange: { ...open.nextChange, at: "15:00" } };
    expect(rows(lunch)).toMatchObject({ hours: "open now · closes 3 pm", today: expect.stringContaining("5") });
  });

  it("have no walk from a spot we picked", () => {
    expect(rows(open, true)).not.toHaveProperty("walk");
  });

  it("never give hours we aren't sure of a row", () => {
    expect(rows({ status: "unverified" })).toEqual({ walk: expect.any(String) });
    expect(facts({ status: "unverified" }).warning).toBe("hours unverified, check before you go");
    const doubt = facts({ ...open, state: "unknown", nextChange: null });
    expect(doubt.rows.map((r) => r.name)).toEqual(["walk"]);
    expect(doubt.warning).toBe("hours may differ today, check before you go");
    expect(doubt.regular).toEqual([{ name: "today", value: "11 am–9 pm" }]);
  });
});
