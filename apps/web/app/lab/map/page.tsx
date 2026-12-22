import type { Metadata } from "next";
import { Suspense } from "react";
import type { MapPhase } from "@/components/map/map-daylight";
import { assertDesignLab } from "../../design-lab/assert-design-lab";
import { type Initial, MapLab } from "./map-lab";
import { type Look, PHASES, PLACES, type PlaceKey } from "./places";
import "./map-lab.css";

export const metadata: Metadata = { title: "Larper lab: scrapbook map" };

const LOOKS: Look[] = ["mixed", "drawn", "flat", "today"];

type SearchParams = Promise<Partial<Record<"place" | "look" | "time" | "view" | "zoom" | "edges" | "tiles" | "fish" | "towers" | "bare", string>>>;

async function Lab({ searchParams }: { searchParams: SearchParams }) {
  const q = await searchParams;
  const initial: Initial = {
    place: q.place && q.place in PLACES ? (q.place as PlaceKey) : "eastvillage",
    look: LOOKS.includes(q.look as Look) ? (q.look as Look) : "mixed",
    time: (PHASES as string[]).includes(q.time ?? "") ? (q.time as MapPhase) : "day",
    view: q.view === "3d" ? "3d" : "2d",
    zoom: Number(q.zoom) || undefined,
    wobble: q.edges !== "exact",
    tiles: q.tiles === "day" || q.tiles === "night" ? q.tiles : undefined,
    tiledFish: q.fish === "tiled",
    blueTowers: q.towers === "blue",
    bare: Boolean(q.bare),
  };
  return <MapLab initial={initial} />;
}

// The map prototype from docs/plans/real-screens.md. Not used by the app; 404 in production.
// ?place=, ?look= (mixed, drawn, flat, today), ?time=, ?view= (2d, 3d) and ?zoom= set the start.
// ?edges=exact swaps the wobbling street edges for exact lines, ?tiles=day forces day's ink
// tiles onto another palette, ?fish=tiled repeats the fish as a tile, ?towers=blue is the second 3D colouring, and ?bare=1 is the map alone, for screenshots.
export default function MapPage({ searchParams }: { searchParams: SearchParams }) {
  assertDesignLab();
  return <Suspense fallback={null}><Lab searchParams={searchParams} /></Suspense>;
}
