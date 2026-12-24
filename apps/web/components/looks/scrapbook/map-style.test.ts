import { readFileSync } from "node:fs";
import type { StyleSpecification } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import { contrast } from "@/components/map/map-blend";
import type { MapPhase } from "@/components/map/map-daylight";
import { mapLayers, mapStyle, PALETTES } from "./map-style";

const phases = Object.keys(PALETTES) as MapPhase[];
const style = (phase: MapPhase) => mapStyle(phase, "https://larper.test", { basic: "a", latin: "b", latinExt: "c" });
const paint = (s: StyleSpecification, id: string) => s.layers.find((l) => l.id === id)!.paint as Record<string, unknown>;

describe.each(phases)("scrapbook's map at %s", (phase) => {
  const C = PALETTES[phase];

  it("names are 4.5:1 on every color they cross, and on their halo", () => {
    for (const ground of [C.block, C.ground, C.park, C.blue, C.halo]) expect(contrast(C.ink, ground), ground).toBeGreaterThanOrEqual(4.5);
    for (const ground of [C.block, C.ground, C.park, C.water, C.pond, C.halo]) expect(contrast(C.waterInk, ground), ground).toBeGreaterThanOrEqual(4.5);
  });

  // Ink on ink: a name crossing hatching, a tree or a wave is read against its halo instead.
  it("every name has a halo wide enough to carry it over the drawn tiles", () => {
    const names = style(phase).layers.filter((l) => l.type === "symbol" && l.layout?.["text-field"]);
    expect(names.length).toBeGreaterThan(3);
    for (const { id } of names) {
      const p = paint(style(phase), id);
      expect(p["text-halo-width"], id).toBeGreaterThanOrEqual(1.5);
      expect(contrast(p["text-color"] as string, p["text-halo-color"] as string), id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("the ink that draws streets and buildings is 3:1 on what's either side of it", () => {
    for (const side of [C.block, C.ground, C.blue, C.park]) expect(contrast(C.ink, side), side).toBeGreaterThanOrEqual(3);
  });
});

describe("scrapbook's map", () => {
  it("has every picture it asks for", () => {
    const baked = Object.keys(JSON.parse(readFileSync("public/scrapbook/ink.json", "utf8")));
    for (const phase of phases) {
      const asked = JSON.stringify(style(phase).layers).match(/"((day|night)-[a-z-]+|keep-clear)"/g)!.map((s) => s.slice(1, -1));
      expect(asked.length).toBeGreaterThan(5);
      for (const name of asked) expect(baked).toContain(name);
    }
  });

  it("opens flat and drawn, with its buildings standing up only in 3D", () => {
    const shown = (view: "2d" | "3d", plain: boolean) => Object.entries(mapLayers(view, plain)).filter(([, v]) => v === "visible").map(([id]) => id);
    const start = Object.fromEntries(style("day").layers.map((l) => [l.id, l.layout && "visibility" in l.layout ? l.layout.visibility : undefined]));
    for (const [id, visibility] of Object.entries(mapLayers("2d", false))) expect(start[id], id).toBe(visibility);
    expect(shown("2d", false)).toEqual(expect.arrayContaining(["hatching", "trees", "waves", "one-fish", "buildings-2d"]));
    expect(shown("2d", false)).not.toContain("buildings-3d");
    expect(shown("3d", false)).toEqual(expect.arrayContaining(["buildings-3d", "roofs-3d"]));
    for (const plain of [shown("2d", true), shown("3d", false), shown("3d", true)]) {
      expect(plain).not.toContain("hatching");
      expect(plain).not.toContain("roads-major-edge1");
      expect(plain).toContain("roads-major-casing");
    }
  });
});

it("draws the same letters as the page does, from the same slices of the font", () => {
  const css = readFileSync("components/looks/scrapbook/fonts.css", "utf8").split("@font-face");
  const faces = mapStyle("day", "https://larper.test", { basic: "daruma-basic", latin: "daruma-latin", latinExt: "daruma-latin-ext" })["font-faces"]!["Darumadrop One"] as { url: string; "unicode-range": string[] }[];
  expect(faces).toHaveLength(3);
  for (const face of faces) {
    const range = css.find((rule) => rule.includes(`/${face.url}.woff2`))!.match(/unicode-range: ([^;]+)/)![1];
    expect(face["unicode-range"].join(", "), face.url).toBe(range.replace(/(U\+|-)0+(?=\w)/g, "$1"));
  }
});
