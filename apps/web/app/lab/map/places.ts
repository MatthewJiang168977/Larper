import type { MapPhase } from "@/components/map/map-daylight";

type Point = [lng: number, lat: number];

// The plan's four places (docs/plans/real-screens.md, "The map"), Midtown for its dense
// buildings, and a wide stretch of water (?place=harbor only). `me` and `place` are samples.
export const PLACES = {
  flushing: { label: "flushing", center: [-73.8362, 40.7597], zoom: 16, me: [-73.8349, 40.7588], place: [-73.8338, 40.7606] },
  eastvillage: { label: "e. village", center: [-73.9838, 40.7272], zoom: 16.4, me: [-73.9842, 40.7259], place: [-73.9846, 40.7281] },
  centralpark: { label: "park", center: [-73.9738, 40.7652], zoom: 16, me: [-73.9746, 40.7637], place: [-73.9716, 40.7655] },
  midtown: { label: "midtown", center: [-73.9745, 40.7597], zoom: 16, me: [-73.9757, 40.7583], place: [-73.9735, 40.7611] },
  fidi: { label: "fidi", center: [-74.0088, 40.7033], zoom: 16, me: [-74.0098, 40.7036], place: [-74.0084, 40.7046] },
  harbor: { label: "harbor", center: [-74.03, 40.688], zoom: 15, me: [-74.019, 40.6895], place: [-74.0166, 40.6913] },
} satisfies Record<string, { label: string; center: Point; zoom: number; me: Point; place: Point }>;

export type PlaceKey = keyof typeof PLACES;
/** Mixed is drawn while the map is flat and its zoom holds still, and flat otherwise. */
export type Look = "mixed" | "drawn" | "flat" | "today";
export type View = "2d" | "3d";
export const PHASES: MapPhase[] = ["dawn", "day", "golden", "dusk", "night"];
