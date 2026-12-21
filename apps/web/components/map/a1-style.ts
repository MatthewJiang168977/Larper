import type { LightSpecification } from "maplibre-gl";
import { makeQuestMapStyle } from "./journal-style";

// A1 (the desk-accessory direction, /lab/a1): the map is the desktop wallpaper, so it stays
// quiet. Warm-grey paper, near-white roads, soft parks and water; the windows and the blob
// carry the colour. Each phase only nudges the grey's temperature. Same layer structure as
// the Larper OS palettes (larper-os-style.ts), so they blend the same way (map-blend.ts).
// The 3D buildings are see-through and softly lit: at full strength a low sun turns them
// into dark blocks that out-shout the windows.
// Contrast is checked in map-contrast.test.ts.
const light = (color: string, intensity: number): LightSpecification =>
  ({ anchor: "map", color, intensity, position: [1.4, 210, 40] });

export const a1DawnStyle = makeQuestMapStyle({
  paper: "#ECE8E6",
  paperDeep: "#E4DFDD",
  park: "#DEE4D6",
  wood: "#DEE4D6",
  water: "#D6DEE6",
  waterLine: "#A9B6C2",
  waterLabel: "#3B3F4A",
  // Near-white roads on pale paper need an outline for 3:1 (as Larper OS day does).
  casing: "#878081",
  inkMajor: "#FCFBFA",
  inkMinor: "#FCFBFA",
  inkPath: "#FCFBFA",
  building: "#F5F2F0",
  buildingTop: "#E8E2E0",
  buildingEdge: "#878081",
  buildingOpacity: 0.4,
  label: "#3A3536",
  labelHalo: "#ECE8E6",
}, light("#FFF3EC", 0.15));

export const a1DayStyle = makeQuestMapStyle({
  paper: "#EFECE7",
  paperDeep: "#E6E2DB",
  park: "#DDE6D4",
  wood: "#DDE6D4",
  water: "#D4E3E7",
  waterLine: "#A3BCC2",
  waterLabel: "#33403F",
  casing: "#888379",
  inkMajor: "#FFFFFF",
  inkMinor: "#FFFFFF",
  inkPath: "#FFFFFF",
  building: "#F8F6F2",
  buildingTop: "#EAE5DD",
  buildingEdge: "#888379",
  buildingOpacity: 0.4,
  label: "#34312C",
  labelHalo: "#EFECE7",
}, light("#FFFBF5", 0.15));

export const a1GoldenStyle = makeQuestMapStyle({
  paper: "#F0EAE0",
  paperDeep: "#E8E0D3",
  park: "#E0E3CD",
  wood: "#E0E3CD",
  water: "#D6E1DE",
  waterLine: "#A8BAB4",
  waterLabel: "#3A3A30",
  casing: "#8B8274",
  inkMajor: "#FFFDF8",
  inkMinor: "#FFFDF8",
  inkPath: "#FFFDF8",
  building: "#F9F4EB",
  buildingTop: "#EEDFCB",
  buildingEdge: "#8B8274",
  buildingOpacity: 0.4,
  label: "#3A342B",
  labelHalo: "#F0EAE0",
}, light("#FFF0D9", 0.15));

export const a1DuskStyle = makeQuestMapStyle({
  paper: "#E5E0DF",
  paperDeep: "#DCD6D6",
  park: "#D6DBD0",
  wood: "#D6DBD0",
  water: "#CDD4E0",
  waterLine: "#A0A9BC",
  waterLabel: "#363648",
  casing: "#827B7C",
  inkMajor: "#F8F6F5",
  inkMinor: "#F8F6F5",
  inkPath: "#F8F6F5",
  building: "#EFEBEA",
  buildingTop: "#DCD5DC",
  buildingEdge: "#827B7C",
  buildingOpacity: 0.4,
  label: "#33303A",
  labelHalo: "#E5E0DF",
}, light("#F9ECE8", 0.15));

export const a1NightStyle = makeQuestMapStyle({
  paper: "#2A2725",
  paperDeep: "#322E2B",
  park: "#2B312B",
  wood: "#2B312B",
  // The darkest surface, so the land reads as lit and the water as a void.
  water: "#1B1E23",
  waterLine: "#4A5560",
  waterLabel: "#C9D2DA",
  casing: "#2A2725", // the paper: at night the roads carry their own contrast
  // Mid-grey roads: 3.64:1 on the paper and 3.27:1 over parks, still quiet.
  inkMajor: "#827D78",
  inkMinor: "#827D78",
  inkPath: "#827D78",
  building: "#3B3633",
  buildingTop: "#4A4440",
  buildingEdge: "#827D78",
  buildingOpacity: 0.8,
  label: "#F4EFE9",
  labelHalo: "#2A2725",
}, light("#C9D2DA", 0.15));

export const a1PhaseStyles = {
  dawn: a1DawnStyle,
  day: a1DayStyle,
  golden: a1GoldenStyle,
  dusk: a1DuskStyle,
  night: a1NightStyle,
} as const;
