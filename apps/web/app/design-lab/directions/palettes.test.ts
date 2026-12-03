import { describe, expect, it } from "vitest";
import { contrast, DIRECTIONS, PALETTES, PHASES, textPairs } from "./palettes";

it("computes WCAG contrast", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
  expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
});

describe.each(DIRECTIONS)("%s", (direction) => {
  it.each(PHASES)("keeps every text pair at 4.5:1 or better at %s", (phase) => {
    for (const [label, fg, bg] of textPairs(PALETTES[direction][phase])) {
      expect(contrast(fg, bg), `${label} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
