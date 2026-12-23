import { spring as motionSpring } from "motion";
import { describe, expect, it } from "vitest";
import { releaseVelocity, resist, spring } from "./use-sheet-drag";

describe("the sheet's spring", () => {
  it.each([
    [400, 0, 0], // a tap opens it
    [0, 400, 0], // and closes it
    [250, 0, -1800], // thrown open
    [120, 400, 2400], // thrown closed
    [-12, 0, 0], // let go past the top
    [180, 400, -300], // let go while still moving the other way
  ])("from %i to %i at %i px/s, moves as motion's did", (from, to, velocity) => {
    const ours = spring(from, to, velocity);
    const theirs = motionSpring({ keyframes: [from, to], velocity, stiffness: 420, damping: 40 });
    for (let ms = 0; ms <= 700; ms += 16) {
      const { y, done } = ours(ms);
      const motion = theirs.next(ms);
      expect(y).toBeCloseTo(motion.value, 6);
      expect(done).toBe(motion.done);
    }
  });
});

describe("letting go", () => {
  it("takes the speed over the last tenth of a second", () => {
    const steady = Array.from({ length: 30 }, (_, i) => ({ y: 500 - i * 16, at: i * 16 }));
    expect(releaseVelocity(steady)).toBeCloseTo(-1000);
  });
  it("a long hold before a flick doesn't slow the flick", () => {
    expect(releaseVelocity([{ y: 500, at: 0 }, { y: 495, at: 1000 }, { y: 435, at: 1060 }])).toBeCloseTo(-1000);
  });
  it("a press that never moved has no speed", () => {
    expect(releaseVelocity([{ y: 500, at: 0 }])).toBe(0);
    expect(releaseVelocity([{ y: 500, at: 5 }, { y: 400, at: 5 }])).toBe(0);
  });
  it("follows exactly between the ends, and resists past them", () => {
    expect(resist(150, 300)).toBe(150);
    expect(resist(-100, 300)).toBeCloseTo(-8);
    expect(resist(400, 300)).toBeCloseTo(308);
  });
});
