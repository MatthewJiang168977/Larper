import type { Map as MLMap } from "maplibre-gl";

export interface Motion {
  fps: number;
  /** Share of frames that arrived late: over 25 ms, so one missed frame at 60 Hz counts. */
  slow: number;
  /** The longest wait between two frames, in ms. */
  worst: number;
  /** Mean time to draw one frame, in ms: MapLibre's work plus waiting for the GPU to finish. */
  draw: number;
}
export type Speed = Record<"pan" | "pinch", Motion>;
type Start = { center: [number, number]; zoom: number };

const LATE = 25;
const PAN_MS = 3000;
const PINCH_MS = 1500;
const pause = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });

/** Drags the map around a loop. The zoom isn't passed, so no zoom starts. */
function pan(map: MLMap, { center: [lng, lat] }: Start): Promise<void> {
  return new Promise((done) => {
    const from = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - from) / PAN_MS);
      const a = t * 2 * Math.PI;
      map.jumpTo({ center: [lng + 0.0026 * Math.sin(a), lat + 0.002 * (1 - Math.cos(a))] });
      if (t < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
}

/** Zooms in and back, then out and back: two gestures, so mixed mode fades out and in twice. */
async function pinch(map: MLMap, { zoom }: Start): Promise<void> {
  for (const by of [0.9, -0.9]) {
    await new Promise<void>((done) => {
      map.once("moveend", () => done());
      map.easeTo({ zoom: zoom + by, duration: PINCH_MS, essential: true, easing: (t) => Math.sin(Math.PI * t) });
    });
    await pause(350); // the fade back in is part of the gesture's cost
  }
}

const MOTIONS = { pan, pinch };

async function smoothness(map: MLMap, motion: keyof typeof MOTIONS, start: Start) {
  const gaps: number[] = [];
  let last = 0;
  let request = 0;
  const tick = (now: number) => {
    if (last) gaps.push(now - last);
    last = now;
    request = requestAnimationFrame(tick);
  };
  request = requestAnimationFrame(tick);
  await MOTIONS[motion](map, start);
  cancelAnimationFrame(request);
  const total = gaps.reduce((sum, g) => sum + g, 0);
  return { fps: (gaps.length / total) * 1000, slow: gaps.filter((g) => g > LATE).length / gaps.length, worst: Math.max(...gaps) };
}

/**
 * The same motion again, timing each draw. A browser hands work to the GPU and moves on, so
 * reading one pixel back makes it wait until the frame is really finished. That wait slows
 * the page, which is why it's a separate run from the frame rate. Wraps MapLibre's own
 * private draw call (checked on 6.14), so each frame is still drawn once.
 */
async function drawTime(map: MLMap, motion: keyof typeof MOTIONS, start: Start) {
  const inner = map as unknown as { _render: (...args: unknown[]) => unknown };
  const { context } = map.painter;
  const pixel = new Uint8Array(4);
  const draw = inner._render;
  let total = 0;
  let frames = 0;
  inner._render = function (...args) {
    const from = performance.now();
    const result = draw.apply(this, args);
    context.bindFramebuffer.set(null);
    context.gl.readPixels(0, 0, 1, 1, context.gl.RGBA, context.gl.UNSIGNED_BYTE, pixel);
    total += performance.now() - from;
    frames++;
    return result;
  };
  try {
    await MOTIONS[motion](map, start);
  } finally {
    inner._render = draw;
  }
  return total / frames;
}

const settled = (map: MLMap) => new Promise<void>((done) => {
  const timer = setTimeout(done, 15_000);
  map.once("idle", () => { clearTimeout(timer); done(); });
  map.triggerRepaint();
});

/** The first lap downloads the map tiles, so the timed ones measure drawing and not the network. */
export async function measure(map: MLMap): Promise<Speed> {
  const start: Start = { center: map.getCenter().toArray() as [number, number], zoom: map.getZoom() };
  await settled(map);
  await pan(map, start);
  await pinch(map, start);
  const result = {} as Speed;
  for (const motion of ["pan", "pinch"] as const) {
    map.jumpTo(start);
    await settled(map);
    const smooth = await smoothness(map, motion, start);
    result[motion] = { ...smooth, draw: await drawTime(map, motion, start) };
  }
  map.jumpTo(start);
  return result;
}
