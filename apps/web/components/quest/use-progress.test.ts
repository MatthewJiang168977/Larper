import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Located } from "@/hooks/use-location";
import type { QuestView } from "@/lib/api";
import { useProgress } from "./use-progress";

const place = { lat: 40.74, lng: -73.99, distanceM: 1000 };
const quest = (status: string, id = "q1") => ({ id, status, place }) as unknown as QuestView;
const at = (lat: number, more: Partial<Located> = {}): Located => ({ lat, lng: -73.99, source: "gps", accuracyM: 20, ...more });
const walk = (...steps: [QuestView | null, Located | null][]) => {
  const { result, rerender } = renderHook(([q, loc]) => useProgress({ quest: q, loc }), { initialProps: steps[0] });
  return steps.map((step) => {
    rerender(step);
    return result.current;
  });
};

describe("useProgress", () => {
  it("starts at nothing when they accept, and is halfway at half the distance", () => {
    const [offered, accepted, halfway] = walk([quest("offered"), at(40.72)], [quest("accepted"), at(40.72)], [quest("accepted"), at(40.73)]);
    expect(offered).toBeNull();
    expect(accepted).toBe(0);
    expect(halfway).toBeCloseTo(0.5, 1);
  });

  it("never goes below nothing", () => {
    expect(walk([quest("offered"), at(40.72)], [quest("accepted"), at(40.72)], [quest("accepted"), at(40.7)])[2]).toBe(0);
  });

  it("says nothing about a quest accepted on an earlier visit", () => {
    expect(walk([null, at(40.72)], [quest("accepted"), at(40.72)], [quest("accepted"), at(40.73)])).toEqual([null, null, null]);
  });

  it.each([
    ["the stand-in spot", at(40.72, { source: "demo", reason: "denied" })],
    ["a rough fix", at(40.72, { accuracyM: 400 })],
    ["no position", null],
  ])("has no start from %s, even once the position is good", (_, start) => {
    expect(walk([quest("offered"), start], [quest("accepted"), start], [quest("accepted"), at(40.73)])[2]).toBeNull();
  });

  it("hides while the position is rough, and comes back", () => {
    const steps = walk([quest("offered"), at(40.72)], [quest("accepted"), at(40.72)], [quest("accepted"), at(40.73, { accuracyM: 400 })], [quest("accepted"), at(40.73)]);
    expect(steps[2]).toBeNull();
    expect(steps[3]).toBeCloseTo(0.5, 1);
  });

  it("starts over with the next quest", () => {
    expect(walk([quest("offered"), at(40.72)], [quest("accepted"), at(40.72)], [quest("accepted", "q2"), at(40.73)])[2]).toBeNull();
  });
});
