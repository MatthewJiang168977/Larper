import type { ReactNode } from "react";
import { parseClock } from "../nyc-time";
import { LabPhase } from "./lab-phase";

export type LabSearchParams = Promise<{ time?: string; look?: string }>;

/** ?time=19:30 pins the wallpaper and the window's tint to that NYC time of day. ?look=scrapbook shows `scrapbook`. */
export async function LabAuth({ searchParams, scrapbook, children }: { searchParams: LabSearchParams; scrapbook: ReactNode; children: ReactNode }) {
  const { look, time } = await searchParams;
  if (look === "scrapbook") return scrapbook;
  return <LabPhase minutes={parseClock(time ?? null)}>{children}</LabPhase>;
}
