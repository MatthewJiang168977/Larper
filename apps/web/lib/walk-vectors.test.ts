import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { estimateWalk } from "./walk";

// The API makes the same estimate (apps/api/src/quests/walk.ts) for its hours rule.
const vectors = JSON.parse(readFileSync(join(__dirname, "../test/walk-vectors.json"), "utf8")) as {
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  distanceM: number;
  minutes: number;
}[];

describe("walking estimate shared with the API", () => {
  it.each(vectors)("estimates $distanceM m, $minutes min", ({ from, to, distanceM, minutes }) => {
    expect(estimateWalk(from, to, 0)).toEqual({ distanceM, minutes });
  });
});
