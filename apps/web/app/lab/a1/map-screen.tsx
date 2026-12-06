"use client";
import { createContext, useContext, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { a1PhaseStyles } from "@/components/map/a1-style";
import LarperOsQuestMap from "@/components/map/larper-os-quest-map";
import { type MapPhase, mapAppearanceAt } from "@/components/map/map-daylight";
import { center, deck, quest as fixtureQuest } from "../../design-lab/quest-fixture-data";
import { quest as a1Quest } from "../directions/fixture";
import { Mascot } from "./mascot";
import type { TimeOfDay } from "./phases";

// The map screen's wallpaper: the live quest map (as design-lab/day-map-fixture.tsx draws
// it) in A1's quiet palettes, with the blob standing where you are. Prototype for "your
// location is your pet": it stays put on the map (no roaming), and sleeps at night.

export const TimeOfDayContext = createContext<TimeOfDay>("auto");

// The design lab's quest, renamed to the place on A1's card so the flag and the window agree.
const quest = { ...fixtureQuest, place: { ...fixtureQuest.place, name: a1Quest.place } };

// A fixed day, so a pinned phase looks the same in every capture.
const DAY = Date.parse("2026-09-22T04:00:00Z"); // midnight in New York

/**
 * A moment on DAY where `phase` shows its own palette: the middle of its least-blended
 * stretch (night: the stretch after midnight). Minutes are checked every 2.
 */
export function momentFor(phase: MapPhase): Date {
  const minutes = Array.from({ length: 720 }, (_, i) => i * 2);
  const ts = minutes.map((m) => {
    const a = mapAppearanceAt(new Date(DAY + m * 60_000));
    return a.phase === phase ? a.t : Infinity;
  });
  const least = Math.min(...ts);
  const first = ts.findIndex((t) => t <= least + 0.01);
  let last = first;
  while (last + 1 < ts.length && ts[last + 1] <= least + 0.01) last++;
  return new Date(DAY + minutes[Math.floor((first + last) / 2)] * 60_000);
}

const clock = (d: Date) =>
  d.toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).toLowerCase();

/** The pinned moment (null when following the clock), with its wall-clock time for the top bar. */
export function usePinnedTime() {
  const time = useContext(TimeOfDayContext);
  return useMemo(() => {
    const at = time === "auto" ? undefined : momentFor(time);
    const now = at ?? new Date();
    return { at, clock: clock(now), phase: mapAppearanceAt(now).phase };
  }, [time]);
}

/** The wallpaper: the map, the blob on "you are here", and the map's buttons in `controlsHost`. */
export function MapWallpaper({ at, phase, bottomInset, controlsHost }: {
  at?: Date;
  phase: MapPhase;
  bottomInset: number;
  controlsHost: HTMLElement | null;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(quest.place.id);
  const [me, setMe] = useState<HTMLElement | null>(null);
  const asleep = phase === "night";
  return (
    <div className="a1-map" data-phase={phase}>
      <LarperOsQuestMap at={at} phaseStyles={a1PhaseStyles} me={center} quest={quest} deck={deck}
        selectedId={selectedId} onSelect={setSelectedId} bottomInset={bottomInset}
        controlsHost={controlsHost} onMeElement={setMe} />
      {me && createPortal(
        <span className={`a1-me ${asleep ? "is-asleep" : ""}`}>
          <Mascot mood={asleep ? "closed" : "idle"} size={44} label={asleep ? "you are here (the blob, asleep)" : "you are here (the blob)"} />
        </span>,
        me,
      )}
    </div>
  );
}
