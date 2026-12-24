import { useState } from "react";
import { estimateWalk } from "@/lib/walk";
import type { QuestScreenModel } from "./use-quest-screen";

/** A position rougher than this can't tell how much closer they are. */
export const ROUGH_M = 100;

/**
 * How much of the way they've come since accepting, 0 to 1. It lasts for this visit and is never
 * saved, and it decides nothing about checking in. Null when it would be a guess: location is
 * off or too rough, now or when they accepted, or they accepted on an earlier visit.
 */
export function useProgress({ quest, loc }: Pick<QuestScreenModel, "quest" | "loc">): number | null {
  const sure = loc && loc.source !== "demo" && (loc.accuracyM ?? 0) <= ROUGH_M;
  const left = quest && sure ? estimateWalk(loc, quest.place, quest.place.distanceM).distanceM : null;
  const id = quest?.id;
  const status = quest?.status;
  const [seen, setSeen] = useState({ id, status, start: null as number | null });
  if (seen.id !== id || seen.status !== status) {
    const accepted = seen.id === id && seen.status === "offered" && status === "accepted";
    setSeen({ id, status, start: accepted ? left : null });
  }
  if (status !== "accepted" || seen.id !== id || !seen.start || left === null) return null;
  return Math.min(1, Math.max(0, 1 - left / seen.start));
}
