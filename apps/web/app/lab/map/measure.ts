import type { Map as MLMap } from "maplibre-gl";

export interface Smoothness {
  fps: number;
  /** 95th percentile and worst time between frames, in ms. */
  p95: number;
  worst: number;
  /** Share of frames that took longer than 1/30 s. */
  slow: number;
  frames: number;
}

const SECONDS = 6;

/** Drags the map around a loop, then zooms in and out, by the clock, and times every frame. */
function run(map: MLMap, start: { center: [number, number]; zoom: number }): Promise<Smoothness> {
  const gaps: number[] = [];
  return new Promise((done) => {
    let first = 0;
    let last = 0;
    const frame = (now: number) => {
      if (!first) first = now;
      else gaps.push(now - last);
      last = now;
      const t = Math.min(1, (now - first) / (SECONDS * 1000));
      if (t < 0.6) {
        const a = (t / 0.6) * 2 * Math.PI;
        map.jumpTo({ center: offset(start.center, 0.0026 * Math.sin(a), 0.002 * (1 - Math.cos(a))), zoom: start.zoom });
      } else {
        const a = ((t - 0.6) / 0.4) * 2 * Math.PI;
        map.jumpTo({ center: start.center, zoom: start.zoom + 0.9 * Math.sin(a) });
      }
      if (t < 1) requestAnimationFrame(frame);
      else {
        const sorted = [...gaps].sort((a, b) => a - b);
        const total = gaps.reduce((sum, g) => sum + g, 0);
        done({
          fps: (gaps.length / total) * 1000,
          p95: sorted[Math.floor(sorted.length * 0.95)],
          worst: sorted[sorted.length - 1],
          slow: gaps.filter((g) => g > 34).length / gaps.length,
          frames: gaps.length,
        });
      }
    };
    requestAnimationFrame(frame);
  });
}

const offset = ([lng, lat]: [number, number], dx: number, dy: number): [number, number] => [lng + dx, lat + dy];

const settled = (map: MLMap) => new Promise<void>((done) => {
  const timer = setTimeout(done, 15_000);
  map.once("idle", () => { clearTimeout(timer); done(); });
  map.triggerRepaint();
});

/** The first lap downloads the map tiles, so the second one times drawing and not the network. */
export async function measure(map: MLMap): Promise<Smoothness> {
  const start = { center: map.getCenter().toArray() as [number, number], zoom: map.getZoom() };
  await settled(map);
  await run(map, start);
  await settled(map);
  const result = await run(map, start);
  map.jumpTo(start);
  return result;
}
