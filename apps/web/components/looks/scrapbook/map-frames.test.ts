import type { Map as MLMap } from "maplibre-gl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { watchForStruggle } from "./map-frames";

let frames: ((now: number) => void)[] = [];
beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (f: (now: number) => void) => frames.push(f));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => { delete frames[id - 1]; });
});
afterEach(() => vi.unstubAllGlobals());

function setUp() {
  const on = new Map<string, () => void>();
  let pitch = 0;
  const map = { getPitch: () => pitch, on: (e: string, f: () => void) => on.set(e, f), once: (e: string, f: () => void) => on.set(e, f), off: (e: string) => on.delete(e) };
  const struggle = vi.fn();
  watchForStruggle(map as unknown as MLMap, struggle);
  let now = 0;
  const draw = (count: number, ms: number) => { for (let i = 0; i < count; i++) { now += ms; frames.splice(0).filter(Boolean).forEach((f) => f(now)); } };
  return { fire: (e: string) => on.get(e)?.(), draw, struggle, tilt: (to: number) => { pitch = to; } };
}

it("gives up on the drawn map when moving it is slow", () => {
  const { fire, draw, struggle } = setUp();
  fire("idle");
  fire("movestart");
  draw(200, 60);
  expect(struggle).toHaveBeenCalledTimes(1);
});

it.each([["smooth", 16], ["low-power mode", 33]])("keeps it when moving is %s, with the odd long pause", (_, ms) => {
  const { fire, draw, struggle } = setUp();
  fire("idle");
  fire("movestart");
  for (let i = 0; i < 10; i++) { draw(20, ms); draw(1, 900); }
  expect(struggle).not.toHaveBeenCalled();
});

it("doesn't count the first load, or a map that's standing still", () => {
  const { fire, draw, struggle } = setUp();
  fire("movestart");
  draw(200, 60);
  fire("idle");
  draw(200, 60);
  fire("movestart");
  draw(20, 16);
  fire("moveend");
  draw(200, 60);
  expect(struggle).not.toHaveBeenCalled();
});

it("doesn't count 3D, which has the flat colors already", () => {
  const { fire, draw, struggle, tilt } = setUp();
  fire("idle");
  fire("movestart");
  draw(40, 60);
  tilt(55);
  draw(200, 60);
  tilt(0);
  draw(40, 60);
  expect(struggle).not.toHaveBeenCalled();
});
