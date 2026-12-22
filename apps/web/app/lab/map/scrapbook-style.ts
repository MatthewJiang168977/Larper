import type { ExpressionSpecification, FilterSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import { mixColors } from "@/components/map/map-blend";
import type { MapPhase } from "@/components/map/map-daylight";
import { PLACES, type View } from "./places";

// #192's drawn map on live tiles (docs/design/scrapbook/src/build.mjs has the drawing).
// Colours are flat fills; the ink on top (hatching, waves, fish, trees) is transparent
// tiles baked by scripts/bake-lab-map.mjs, so one set of tiles can sit on several palettes.
// The fallback is the same style without the tiles.

export interface Palette {
  ground: string; // streets
  block: string; // land, and plain buildings
  blue: string; // the odd pale blue building
  ink: string; // edges and street names
  park: string;
  water: string; // rivers and bays
  pond: string;
  waterInk: string; // names on water
  halo: string;
  tiles: "day" | "night";
}

export const PALETTES: Record<MapPhase, Palette> = {
  // #192's own colours.
  day: { ground: "#e5ebee", block: "#fbfcfb", blue: "#c3d5e6", ink: "#2b57a7", park: "#d5dfb0", water: "#8fb1d8", pond: "#a9c3dc", waterInk: "#17223b", halo: "#ffffff", tiles: "day" },
  dawn: { ground: "#e8e4ee", block: "#fcfafb", blue: "#ccd2ea", ink: "#2b57a7", park: "#d6e0c0", water: "#a3b4dd", pond: "#b8c5e4", waterInk: "#17223b", halo: "#ffffff", tiles: "day" },
  golden: { ground: "#f0e3c8", block: "#fffaf0", blue: "#d2d9d9", ink: "#2b57a7", park: "#dadd9b", water: "#93b8cd", pond: "#aecad2", waterInk: "#17223b", halo: "#fffaf0", tiles: "day" },
  dusk: { ground: "#dcd2e2", block: "#f6eff3", blue: "#bfc3e2", ink: "#274d96", park: "#c8cfae", water: "#8a9fd2", pond: "#a3b3db", waterInk: "#17223b", halo: "#f6eff3", tiles: "day" },
  // Denim: the page's own background colour becomes the land.
  night: { ground: "#1a2a49", block: "#27406a", blue: "#36558a", ink: "#c3d5e6", park: "#2c4a4c", water: "#0f1930", pond: "#16233f", waterInk: "#c3d5e6", halo: "#1a2a49", tiles: "night" },
};

/** The tiles that grow as you zoom and snap back at whole levels: what mixed mode fades. */
export const TILE_LAYERS = ["trees", "waves", "ripples", "hatching"];

const FONT = ["Darumadrop One"];
const kind = (...classes: string[]): ExpressionSpecification => ["in", ["get", "class"], ["literal", classes]];
const LINES: ExpressionSpecification = ["==", ["geometry-type"], "LineString"];
const AREAS: ExpressionSpecification = ["==", ["geometry-type"], "Polygon"];
const ABOVE_GROUND: ExpressionSpecification = ["!=", ["get", "brunnel"], "tunnel"];
const STILL_WATER = kind("lake", "pond", "swimming_pool");
const PARKS: FilterSpecification = ["in", ["get", "subclass"], ["literal", ["park", "wood", "forest", "recreation_ground", "golf_course", "village_green"]]];

// Widths double with each zoom, so a street keeps its real size against the blocks.
const metres = (at16: number, extra = 0): ExpressionSpecification =>
  ["interpolate", ["exponential", 2], ["zoom"], 12, at16 / 16 + extra * 0.4, 16, at16 + extra, 20, at16 * 16 + extra];
const STREETS = [
  { id: "roads-service", classes: ["service"], width: 4 },
  { id: "roads-minor", classes: ["minor", "tertiary", "busway"], width: 10 },
  { id: "roads-major", classes: ["primary", "secondary", "trunk", "motorway"], width: 14 },
] as const;

// A building's look comes from its OpenStreetMap id, which every map tile repeats, so it's
// the same building however you pan or zoom. About 1 in 4 is hatched and 1 in 5 blue.
const PICK: ExpressionSpecification = ["%", ["floor", ["/", ["id"], 10]], 20];
const HATCHED: ExpressionSpecification = ["<", PICK, 5];
const BLUE: ExpressionSpecification = [">=", PICK, 16];
// A detailed building is an outline plus its parts; the outline would hide them in 3D.
// Flat, the parts stacked above the ground floor would only pile up ink.
const ON_GROUND: ExpressionSpecification = ["<=", ["coalesce", ["get", "render_min_height"], 0], 0];
// Never in a memorial's pools.
const FISH_LAKE: ExpressionSpecification = ["all", kind("lake"), ...["Memorial", "Pool", "Dock", "Basin", "Garden"].map((word): ExpressionSpecification => ["!", ["in", word, ["get", "name"]]])];
// Where a building comes as an outline and its parts, only the outline is drawn, over the
// parts: their edges are what turned Midtown and the Financial District into solid ink.
// Always plain: the tiles merge many of these into one shape with one id, so a colour
// picked by id would land on half of Midtown at once.
const OUTLINE: ExpressionSpecification = ["==", ["get", "hide_3d"], true];
const PART_OR_PLAIN: ExpressionSpecification = ["all", ["!", OUTLINE], ON_GROUND];
// Mapped "rivers" too small to hold a fish, in every tile of the city on 2026-12-21.
const TOO_SMALL_FOR_FISH = [208058223, 214405153, 214405203, 214405243, 8155308642, 8155308652, 13532762882, 9074857572, 13840989172, 14209606782, 14210243552, 11800286842, 13885263242];
const NAMED: ExpressionSpecification = ["has", "name"];
const NOT_OUTLINE: ExpressionSpecification = ["!", OUTLINE];
const HEIGHT: ExpressionSpecification = ["coalesce", ["get", "render_height"], 6];

export interface ScrapbookOptions {
  view: View;
  /** Hatching, waves, fish, ripples and trees. Off is the flat-colour fallback. */
  patterns: boolean;
  /** Street edges from a wobbling line tile instead of an exact line. */
  wobble?: boolean;
  /** Fish as a repeating tile, as the plan had it, instead of one per stretch of water. */
  tiledFish?: boolean;
  /** 3D buildings go from paper to blue as they get taller, instead of nearly all paper. */
  blueTowers?: boolean;
  /** Force one set of tiles, to see day's ink at night. */
  tiles?: Palette["tiles"];
}

export function scrapbookStyle(C: Palette, origin: string, o: ScrapbookOptions): StyleSpecification {
  const flat = o.view === "2d";
  const tile = (name: string) => `${o.tiles ?? C.tiles}-${name}`;
  const omt = { source: "omt" } as const;
  const ink = (id: string, layer: string, filter: FilterSpecification | undefined, name: string, minzoom = 14): LayerSpecification[] =>
    o.patterns ? [{ id, type: "fill", ...omt, "source-layer": layer, minzoom, ...(filter && { filter }), paint: { "fill-pattern": tile(name) } }] : [];
  const edge = (id: string, layer: string, filter: FilterSpecification | undefined, width: number, minzoom = 13): LayerSpecification =>
    ({ id, type: "line", ...omt, "source-layer": layer, minzoom, ...(filter && { filter }), layout: { "line-join": "round" }, paint: { "line-color": C.ink, "line-width": ["interpolate", ["linear"], ["zoom"], 13, width * 0.4, 16, width] } });
  const wall: ExpressionSpecification = ["case", BLUE, C.blue, C.block];

  return {
    version: 8,
    sources: {
      omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      me: { type: "geojson", data: { type: "MultiPoint", coordinates: Object.values(PLACES).map(({ me }) => me) } },
    },
    sprite: `${origin}/lab/map/ink`,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    // MapLibre draws these itself, so there are no font files to convert and host.
    "font-faces": {
      "Darumadrop One": [
        { url: `${origin}/lab/map/darumadrop-latin.woff2`, "unicode-range": ["U+0-FF", "U+2000-206F"] },
        { url: `${origin}/lab/map/darumadrop-latin-ext.woff2`, "unicode-range": ["U+100-2BA", "U+1E00-1E9F"] },
      ],
    },
    // From over the left shoulder as Larper faces the grid (29 degrees): roofs are lightest,
    // then the walls facing you, then the left ones, and the right ones are darkest.
    light: { anchor: "map", color: "#ecf3ff", intensity: 0.42, position: [1.4, 240, 28] },
    layers: [
      { id: "paper", type: "background", paint: { "background-color": C.block } },
      { id: "park", type: "fill", ...omt, "source-layer": "landcover", filter: ["==", ["get", "class"], "grass"], paint: { "fill-color": C.park } },
      { id: "wood", type: "fill", ...omt, "source-layer": "landcover", filter: ["==", ["get", "class"], "wood"], paint: { "fill-color": C.park } },
      ...ink("trees", "landcover", PARKS, "trees"),
      edge("park-edge", "landcover", ["==", ["get", "subclass"], "park"], 1.6),
      // Under the water and twice as wide, so the line where two bays meet is covered.
      edge("water-edge", "water", undefined, 3.6, 12),
      { id: "water", type: "fill", ...omt, "source-layer": "water", paint: { "fill-color": ["case", STILL_WATER, C.pond, C.water] } },
      ...ink("waves", "water", ["!", STILL_WATER], "waves", 13),
      ...ink("ripples", "water", STILL_WATER, "ripples"),
      ...(o.tiledFish ? ink("fish", "water", undefined, "fish") : []),
      // MapLibre puts a polygon's icon at its roomiest point, so this fish never meets the
      // shore, and there's one per map tile of water instead of a repeat. Lakes get theirs with
      // their name (below): the tiles don't say how big a lake is, and most are fountains.
      ...(o.patterns && !o.tiledFish ? [{
        id: "one-fish", type: "symbol", ...omt, "source-layer": "water", minzoom: 14, filter: ["all", kind("river", "ocean", "bay"), ["!", ["in", ["id"], ["literal", TOO_SMALL_FOR_FISH]]]],
        layout: { "icon-image": tile("one-fish"), "icon-rotation-alignment": "map", "icon-pitch-alignment": "map", "icon-size": ["interpolate", ["exponential", 2], ["zoom"], 14, 0.45, 16, 1, 17, 1.6] },
      } satisfies LayerSpecification] : []),
      { id: "piers", type: "fill", ...omt, "source-layer": "transportation", filter: ["all", AREAS, kind("pier", "bridge")], paint: { "fill-color": C.block } },
      edge("pier-edge", "transportation", ["all", AREAS, kind("pier", "bridge")], 1.2, 14),
      { id: "paths", type: "line", ...omt, "source-layer": "transportation", minzoom: 14.5, filter: ["all", LINES, ABOVE_GROUND, kind("path")], layout: { "line-cap": "round" }, paint: { "line-color": C.ink, "line-width": 1.2, "line-dasharray": [0.5, 3], "line-opacity": 0.7 } },
      ...STREETS.flatMap(({ id, classes, width }): LayerSpecification[] => {
        const street = { type: "line", ...omt, "source-layer": "transportation", minzoom: width < 10 ? 14.5 : 11, filter: ["all", LINES, ABOVE_GROUND, kind(...classes)] as FilterSpecification } as const;
        if (!o.wobble || !o.patterns) {
          return [{ id: `${id}-casing`, ...street, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": C.ink, "line-width": metres(width, 3.4) } }];
        }
        // A line down each side: the streets drawn next cover whatever crosses a junction.
        return ([1, -1] as const).map((side): LayerSpecification => ({
          id: `${id}-edge${side}`, ...street,
          paint: { "line-pattern": tile("edge"), "line-width": 5, "line-offset": metres((side * width) / 2, side * 0.8) },
        }));
      }),
      ...STREETS.map(({ id, classes, width }): LayerSpecification => ({
        id, type: "line", ...omt, "source-layer": "transportation", minzoom: width < 10 ? 14.5 : 11,
        filter: ["all", LINES, ABOVE_GROUND, kind(...classes)],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": C.ground, "line-width": metres(width) },
      })),
      { id: "rail", type: "line", ...omt, "source-layer": "transportation", minzoom: 14, filter: ["all", LINES, ABOVE_GROUND, kind("rail", "transit")], paint: { "line-color": C.ink, "line-width": 1.6, "line-dasharray": [3, 2] } },
      ...(flat
        ? [
          { id: "buildings-2d", type: "fill", ...omt, "source-layer": "building", minzoom: 14.5, filter: PART_OR_PLAIN, paint: { "fill-color": o.patterns ? wall : ["case", ["any", BLUE, HATCHED], C.blue, C.block] } },
          ...ink("hatching", "building", ["all", PART_OR_PLAIN, HATCHED], "hatch", 14.5),
          edge("building-edge", "building", PART_OR_PLAIN, 1.2, 14.5),
          { id: "outlines", type: "fill", ...omt, "source-layer": "building", minzoom: 14.5, filter: OUTLINE, paint: { "fill-color": C.block } },
          edge("outline-edge", "building", OUTLINE, 1.2, 14.5),
        ] satisfies LayerSpecification[]
        : [
          edge("building-foot", "building", ON_GROUND, 1.2, 14.5),
          // One layer at full opacity: below 1, MapLibre draws every building twice. The
          // colour comes from height alone, since a building's parts share nothing else, and
          // without the vertical gradient two parts on one wall are shaded alike.
          {
            id: "buildings-3d", type: "fill-extrusion", ...omt, "source-layer": "building", minzoom: 14.5, filter: NOT_OUTLINE,
            paint: {
              "fill-extrusion-color": o.blueTowers
                ? ["interpolate", ["linear"], HEIGHT, 12, C.block, 60, C.blue, 250, mixColors(C.blue, C.water, 0.6)]
                : ["interpolate", ["linear"], HEIGHT, 0, C.block, 200, mixColors(C.block, C.blue, 0.45)],
              "fill-extrusion-height": HEIGHT,
              "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
              "fill-extrusion-vertical-gradient": false,
            },
          } satisfies LayerSpecification,
        ]),
      { id: "street-names", type: "symbol", ...omt, "source-layer": "transportation_name", minzoom: 14.8, filter: ["all", NAMED, kind("primary", "secondary", "tertiary", "trunk", "minor")],
        layout: { "symbol-placement": "line", "text-field": ["downcase", ["get", "name"]], "text-font": FONT, "text-size": 14, "symbol-spacing": 260 },
        paint: { "text-color": C.ink, "text-halo-color": C.halo, "text-halo-width": 2 } },
      { id: "river-names", type: "symbol", ...omt, "source-layer": "waterway", minzoom: 12, filter: ["all", NAMED, ABOVE_GROUND],
        layout: { "symbol-placement": "line", "text-field": ["downcase", ["get", "name"]], "text-font": FONT, "text-size": 15, "symbol-spacing": 400 },
        paint: { "text-color": C.waterInk, "text-halo-color": C.water, "text-halo-width": 1.5 } },
      { id: "water-names", type: "symbol", ...omt, "source-layer": "water_name", filter: ["all", NAMED, ["!", ["in", "Fountain", ["get", "name"]]]],
        layout: {
          "text-field": ["downcase", ["get", "name"]], "text-font": FONT, "text-size": 14, "text-max-width": 7,
          ...(o.patterns && !o.tiledFish && {
            "icon-image": ["step", ["zoom"], "", 15.5, ["case", FISH_LAKE, tile("one-fish"), ""]],
            "icon-anchor": "bottom", "text-anchor": "top", "icon-optional": true,
          } as const),
        },
        paint: { "text-color": C.waterInk, "text-halo-color": C.water, "text-halo-width": 1.5 } },
      { id: "neighbourhoods", type: "symbol", ...omt, "source-layer": "place", maxzoom: 15.5, filter: kind("suburb", "neighbourhood", "quarter"),
        layout: { "text-field": ["downcase", ["get", "name"]], "text-font": FONT, "text-size": 17 },
        paint: { "text-color": C.waterInk, "text-halo-color": C.halo, "text-halo-width": 2.5 } },
      // The blob and the red dot are page elements, which street names can't see. This empty
      // picture under them can be seen, and the last layer gets its place first.
      { id: "keep-clear", type: "symbol", source: "me", layout: { "icon-image": "keep-clear", "icon-anchor": "bottom", "icon-offset": [0, 12], "icon-allow-overlap": true } },
    ],
  };
}
