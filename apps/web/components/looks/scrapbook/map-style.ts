import type { ExpressionSpecification, FilterSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import type { MapPhase } from "@/components/map/map-daylight";
import type { MapView } from "@/components/map/maplibre-quest-map";

// #192's drawn map on live tiles, as approved at /lab/map (docs/plans/real-screens.md, "The map").
// Colors are flat fills. The ink on top (hatching, waves, trees, wobbly street edges) is a
// sprite of transparent tiles, baked by scripts/bake-lab-map.mjs into public/scrapbook.
//
// One style holds every view, and mapLayers says which layers each shows, so changing the view
// never reloads the map. MapLibre does no work for a hidden layer.

interface Palette {
  ground: string; // streets
  block: string; // land, and plain buildings
  blue: string; // the odd pale blue building
  roof: string; // 3D buildings
  wall: string; // the same, before shading by side
  ink: string; // edges and street names
  park: string;
  water: string; // rivers and bays
  pond: string;
  waterInk: string; // names on water, and of neighborhoods
  halo: string;
  tiles: "day" | "night";
}

export const PALETTES: Record<MapPhase, Palette> = {
  // #192's own colors.
  day: { ground: "#e5ebee", block: "#fbfcfb", blue: "#c3d5e6", roof: "#fbfcfb", wall: "#cce1fb", ink: "#2b57a7", park: "#d5dfb0", water: "#8fb1d8", pond: "#a9c3dc", waterInk: "#17223b", halo: "#ffffff", tiles: "day" },
  dawn: { ground: "#e8e4ee", block: "#fcfafb", blue: "#ccd2ea", roof: "#fcfafb", wall: "#d3dcfa", ink: "#2b57a7", park: "#d6e0c0", water: "#a3b4dd", pond: "#b8c5e4", waterInk: "#17223b", halo: "#ffffff", tiles: "day" },
  golden: { ground: "#f0e3c8", block: "#fffaf0", blue: "#d2d9d9", roof: "#fffaf0", wall: "#cadff3", ink: "#2b57a7", park: "#dadd9b", water: "#93b8cd", pond: "#aecad2", waterInk: "#17223b", halo: "#fffaf0", tiles: "day" },
  dusk: { ground: "#dcd2e2", block: "#f6eff3", blue: "#bfc3e2", roof: "#f6eff3", wall: "#c9d1f6", ink: "#274d96", park: "#c8cfae", water: "#8a9fd2", pond: "#a3b3db", waterInk: "#17223b", halo: "#f6eff3", tiles: "day" },
  // Denim: the page's own background color becomes the land.
  night: { ground: "#1a2a49", block: "#27406a", blue: "#36558a", roof: "#6484b6", wall: "#385a94", ink: "#c3d5e6", park: "#2c4a4c", water: "#0f1930", pond: "#16233f", waterInk: "#c3d5e6", halo: "#1a2a49", tiles: "night" },
};

/** The tiles that grow as you zoom and snap back at whole levels. They fade out while the zoom moves. */
export const SNAPPING = ["trees", "waves", "ripples", "hatching"];
/** Points names keep clear of: the blob and the pins. */
export const KEEP_CLEAR = "keep-clear";

const FONT = ["Darumadrop One"];
const kind = (...classes: string[]): ExpressionSpecification => ["in", ["get", "class"], ["literal", classes]];
const LINES: ExpressionSpecification = ["==", ["geometry-type"], "LineString"];
const AREAS: ExpressionSpecification = ["==", ["geometry-type"], "Polygon"];
const ABOVE_GROUND: ExpressionSpecification = ["!=", ["get", "brunnel"], "tunnel"];
const STILL_WATER = kind("lake", "pond", "swimming_pool");
const PARKS: FilterSpecification = ["in", ["get", "subclass"], ["literal", ["park", "wood", "forest", "recreation_ground", "golf_course", "village_green"]]];

// Widths double with each zoom, so a street keeps its real size against the blocks.
const meters = (at16: number, extra = 0): ExpressionSpecification =>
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
// Flat, the parts stacked above the ground floor would only pile up ink.
const ON_GROUND: ExpressionSpecification = ["<=", ["coalesce", ["get", "render_min_height"], 0], 0];
// Where a building comes as an outline and its parts, only the outline is drawn, over the parts:
// their edges turned Midtown into solid ink. Always plain: the tiles merge many of these into
// one shape with one id, so a color picked by id would land on half of Midtown at once.
const OUTLINE: ExpressionSpecification = ["==", ["get", "hide_3d"], true];
const NOT_OUTLINE: ExpressionSpecification = ["!", OUTLINE];
const PART_OR_PLAIN: ExpressionSpecification = ["all", NOT_OUTLINE, ON_GROUND];
const HEIGHT: ExpressionSpecification = ["coalesce", ["get", "render_height"], 6];
const NAMED: ExpressionSpecification = ["has", "name"];
// Never in a memorial's pools.
const FISH_LAKE: ExpressionSpecification = ["all", kind("lake"), ...["Memorial", "Pool", "Dock", "Basin", "Garden"].map((word): ExpressionSpecification => ["!", ["in", word, ["get", "name"]]])];
// Mapped "rivers" too small to hold a fish, in every tile of the city on 2026-12-21.
const TOO_SMALL_FOR_FISH = [208058223, 214405153, 214405203, 214405243, 8155308642, 8155308652, 13532762882, 9074857572, 13840989172, 14209606782, 14210243552, 11800286842, 13885263242];

// Which layers go with what. A layer in none of these always shows.
const DRAWN = [...SNAPPING, "one-fish", "lake-names", ...STREETS.flatMap(({ id }) => [`${id}-edge1`, `${id}-edge-1`])];
const PLAIN = ["water-names", ...STREETS.map(({ id }) => `${id}-casing`)];
const FLAT = ["buildings-2d", "building-edge", "outlines", "outline-edge"];
const TALL = ["building-foot", "buildings-3d", "roofs-3d"];

/** `plain`: the flat-color fallback, for a phone that can't keep up. 3D is always plain. */
export function mapLayers(view: MapView, plain: boolean): Record<string, "visible" | "none"> {
  const flat = view === "2d";
  const drawn = flat && !plain;
  const show = (ids: string[], on: boolean) => ids.map((id) => [id, on ? "visible" : "none"] as const);
  return Object.fromEntries([
    ...show(DRAWN, drawn), ...show(PLAIN, !drawn), ...show(FLAT, flat), ...show(["hatched-plain"], flat && plain), ...show(TALL, !flat),
  ]);
}

/** The slices of the blob's font (fonts.css), which MapLibre draws itself. */
export interface MapFonts { basic: string; latin: string; latinExt: string }

/** `origin` is needed because MapLibre takes only whole addresses for a sprite. */
export function mapStyle(phase: MapPhase, origin: string, fonts: MapFonts, plain = false): StyleSpecification {
  const C = PALETTES[phase];
  const tile = (name: string) => `${C.tiles}-${name}`;
  const omt = { source: "omt" } as const;
  const ink = (id: string, layer: string, filter: FilterSpecification, name: string, minzoom = 14): LayerSpecification =>
    ({ id, type: "fill", ...omt, "source-layer": layer, minzoom, filter, paint: { "fill-pattern": tile(name) } });
  const edge = (id: string, layer: string, filter: FilterSpecification | undefined, width: number, minzoom = 13): LayerSpecification =>
    ({ id, type: "line", ...omt, "source-layer": layer, minzoom, ...(filter && { filter }), layout: { "line-join": "round" }, paint: { "line-color": C.ink, "line-width": ["interpolate", ["linear"], ["zoom"], 13, width * 0.4, 16, width] } });
  const extrusion = (id: string, color: string, base: ExpressionSpecification): LayerSpecification =>
    ({ id, type: "fill-extrusion", ...omt, "source-layer": "building", minzoom: 14.5, filter: NOT_OUTLINE, paint: { "fill-extrusion-color": color, "fill-extrusion-height": HEIGHT, "fill-extrusion-base": base, "fill-extrusion-vertical-gradient": false } });
  const waterNames = (id: string, fish: boolean): LayerSpecification => ({
    id, type: "symbol", ...omt, "source-layer": "water_name", filter: ["all", NAMED, ["!", ["in", "Fountain", ["get", "name"]]]],
    layout: {
      "text-field": ["downcase", ["get", "name"]], "text-font": FONT, "text-size": 14, "text-max-width": 7,
      ...(fish && {
        "icon-image": ["step", ["zoom"], "", 15.5, ["case", FISH_LAKE, tile("one-fish"), ""]],
        "icon-anchor": "bottom", "text-anchor": "top", "icon-optional": true,
      } as const),
    },
    paint: { "text-color": C.waterInk, "text-halo-color": C.water, "text-halo-width": 1.5 },
  });
  const layers: LayerSpecification[] = [
    { id: "paper", type: "background", paint: { "background-color": C.block } },
    { id: "park", type: "fill", ...omt, "source-layer": "landcover", filter: kind("grass", "wood"), paint: { "fill-color": C.park } },
    ink("trees", "landcover", PARKS, "trees"),
    edge("park-edge", "landcover", ["==", ["get", "subclass"], "park"], 1.6),
    // Under the water and twice as wide, so the line where two bays meet is covered.
    edge("water-edge", "water", undefined, 3.6, 12),
    { id: "water", type: "fill", ...omt, "source-layer": "water", paint: { "fill-color": ["case", STILL_WATER, C.pond, C.water] } },
    ink("waves", "water", ["!", STILL_WATER], "waves", 13),
    ink("ripples", "water", STILL_WATER, "ripples"),
    // MapLibre puts a polygon's icon at its roomiest point, so this fish never meets the shore,
    // and there's one per map tile of water instead of a repeat. Lakes get theirs with their
    // name (below): the tiles don't say how big a lake is, and most are fountains.
    {
      id: "one-fish", type: "symbol", ...omt, "source-layer": "water", minzoom: 14, filter: ["all", kind("river", "ocean", "bay"), ["!", ["in", ["id"], ["literal", TOO_SMALL_FOR_FISH]]]],
      layout: { "icon-image": tile("one-fish"), "icon-rotation-alignment": "map", "icon-pitch-alignment": "map", "icon-size": ["interpolate", ["exponential", 2], ["zoom"], 14, 0.45, 16, 1, 17, 1.6] },
    },
    { id: "piers", type: "fill", ...omt, "source-layer": "transportation", filter: ["all", AREAS, kind("pier", "bridge")], paint: { "fill-color": C.block } },
    edge("pier-edge", "transportation", ["all", AREAS, kind("pier", "bridge")], 1.2, 14),
    { id: "paths", type: "line", ...omt, "source-layer": "transportation", minzoom: 14.5, filter: ["all", LINES, ABOVE_GROUND, kind("path")], layout: { "line-cap": "round" }, paint: { "line-color": C.ink, "line-width": 1.2, "line-dasharray": [0.5, 3], "line-opacity": 0.7 } },
    ...STREETS.flatMap(({ id, classes, width }): LayerSpecification[] => {
      const street = { type: "line", ...omt, "source-layer": "transportation", minzoom: width < 10 ? 14.5 : 11, filter: ["all", LINES, ABOVE_GROUND, kind(...classes)] as FilterSpecification } as const;
      return [
        { id: `${id}-casing`, ...street, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": C.ink, "line-width": meters(width, 3.4) } },
        // Drawn, it's a wobbling line down each side: the streets drawn next cover whatever crosses a junction.
        ...([1, -1] as const).map((side): LayerSpecification => ({
          id: `${id}-edge${side}`, ...street,
          paint: { "line-pattern": tile("edge"), "line-width": 5, "line-offset": meters((side * width) / 2, side * 0.8) },
        })),
      ];
    }),
    ...STREETS.map(({ id, classes, width }): LayerSpecification => ({
      id, type: "line", ...omt, "source-layer": "transportation", minzoom: width < 10 ? 14.5 : 11,
      filter: ["all", LINES, ABOVE_GROUND, kind(...classes)],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.ground, "line-width": meters(width) },
    })),
    { id: "rail", type: "line", ...omt, "source-layer": "transportation", minzoom: 14, filter: ["all", LINES, ABOVE_GROUND, kind("rail", "transit")], paint: { "line-color": C.ink, "line-width": 1.6, "line-dasharray": [3, 2] } },

    { id: "buildings-2d", type: "fill", ...omt, "source-layer": "building", minzoom: 14.5, filter: PART_OR_PLAIN, paint: { "fill-color": ["case", BLUE, C.blue, C.block] } },
    { id: "hatched-plain", type: "fill", ...omt, "source-layer": "building", minzoom: 14.5, filter: ["all", PART_OR_PLAIN, HATCHED], paint: { "fill-color": C.blue } },
    ink("hatching", "building", ["all", PART_OR_PLAIN, HATCHED], "hatch", 14.5),
    edge("building-edge", "building", PART_OR_PLAIN, 1.2, 14.5),
    { id: "outlines", type: "fill", ...omt, "source-layer": "building", minzoom: 14.5, filter: OUTLINE, paint: { "fill-color": C.block } },
    edge("outline-edge", "building", OUTLINE, 1.2, 14.5),

    edge("building-foot", "building", ON_GROUND, 1.2, 14.5),
    // Shading multiplies a color, so paper walls could only turn gray: the walls are pale blue
    // instead, with a paper roof laid on each. Full opacity, because below 1 MapLibre draws every
    // building twice. No vertical gradient, so two parts on one wall are shaded alike.
    extrusion("buildings-3d", C.wall, ["coalesce", ["get", "render_min_height"], 0]),
    extrusion("roofs-3d", C.roof, HEIGHT),

    { id: "street-names", type: "symbol", ...omt, "source-layer": "transportation_name", minzoom: 14.8, filter: ["all", NAMED, kind("primary", "secondary", "tertiary", "trunk", "minor")],
      layout: { "symbol-placement": "line", "text-field": ["downcase", ["get", "name"]], "text-font": FONT, "text-size": 14, "symbol-spacing": 260 },
      paint: { "text-color": C.ink, "text-halo-color": C.halo, "text-halo-width": 2 } },
    { id: "river-names", type: "symbol", ...omt, "source-layer": "waterway", minzoom: 12, filter: ["all", NAMED, ABOVE_GROUND],
      layout: { "symbol-placement": "line", "text-field": ["downcase", ["get", "name"]], "text-font": FONT, "text-size": 15, "symbol-spacing": 400 },
      paint: { "text-color": C.waterInk, "text-halo-color": C.water, "text-halo-width": 1.5 } },
    waterNames("water-names", false),
    waterNames("lake-names", true),
    { id: "neighbourhoods", type: "symbol", ...omt, "source-layer": "place", maxzoom: 15.5, filter: kind("suburb", "neighbourhood", "quarter"),
      layout: { "text-field": ["downcase", ["get", "name"]], "text-font": FONT, "text-size": 17 },
      paint: { "text-color": C.waterInk, "text-halo-color": C.halo, "text-halo-width": 2.5 } },
    // The blob and the pins are page elements, which names can't see. This empty
    // picture under each can be seen, and the last layer gets its place first.
    { id: KEEP_CLEAR, type: "symbol", source: KEEP_CLEAR, layout: { "icon-image": "keep-clear", "icon-anchor": ["match", ["get", "is"], "me", "bottom", "center"], "icon-offset": ["match", ["get", "is"], "me", ["literal", [0, 12]], ["literal", [0, 0]]], "icon-allow-overlap": true, "icon-size": ["match", ["get", "is"], "backup", 0.55, 1] } },
  ];
  const shown = mapLayers("2d", plain);
  return {
    version: 8,
    sources: {
      omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      [KEEP_CLEAR]: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    },
    sprite: `${origin}/scrapbook/ink`,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    "font-faces": {
      "Darumadrop One": [
        { url: fonts.latinExt, "unicode-range": ["U+100-2BA", "U+2BD-2C5", "U+2C7-2CC", "U+2CE-2D7", "U+2DD-2FF", "U+1D00-1DBF", "U+1E00-1E9F", "U+1EF2-1EFF", "U+2020", "U+20A0-20AB", "U+20AD-20C4", "U+2113", "U+2C60-2C7F", "U+A720-A7FF"] },
        { url: fonts.latin, "unicode-range": ["U+A0-B6", "U+B8-E8", "U+EA-FF", "U+131", "U+152-153", "U+2BB-2BC", "U+2C6", "U+2DA", "U+2DC", "U+304", "U+308", "U+2000-2012", "U+2015-2017", "U+201A-201B", "U+201E-2025", "U+2027-206F", "U+20AC", "U+2122", "U+2191", "U+2193", "U+2212", "U+2215"] },
        { url: fonts.basic, "unicode-range": ["U+20-7E", "U+B7", "U+E9", "U+2013-2014", "U+2018-2019", "U+201C-201D", "U+2026"] },
      ],
    },
    // From over the left shoulder as Larper faces the grid (29 degrees): roofs are lightest,
    // then the walls facing you, then the left ones, and the right ones are darkest.
    light: { anchor: "map", color: "#ffffff", intensity: 0.34, position: [1.4, 240, 28] },
    layers: layers.map((l) => (l.id in shown ? { ...l, layout: { ...("layout" in l ? l.layout : {}), visibility: shown[l.id] } } as LayerSpecification : l)),
  };
}
