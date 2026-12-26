import type { StaticImageData } from "next/image";

// The bake leaves this much room around a drawing, as a share of its longer side, for its white
// edge and shadow (scripts/bake-scrapbook*.mjs).
const PAD = 0.07;

/** Where a baked picture goes so the drawing itself is `width`% wide, centered on x%, y%. */
export function place(art: StaticImageData, x: number, y: number, width: number, turn = 0) {
  const pad = Math.max(art.width, art.height) * (PAD / (1 + 2 * PAD));
  return {
    left: `${x}%`, top: `${y}%`,
    width: `${(width * art.width / (art.width - 2 * pad)).toFixed(2)}%`,
    aspectRatio: `${art.width} / ${art.height}`,
    rotate: `${turn}deg`,
  };
}
