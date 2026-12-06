import type { MapPhase } from "@/components/map/map-daylight";

// The map screen's times of day, in a plain module so the server page can read them (?time=).
export const PHASES = ["dawn", "day", "golden", "dusk", "night"] as const satisfies readonly MapPhase[];
/** The tweaks panel's "time of day": auto follows the clock, a phase pins it. */
export type TimeOfDay = "auto" | MapPhase;
