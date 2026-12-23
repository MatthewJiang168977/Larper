"use client";

import { useCallback, useRef, useState } from "react";
import { PLACE_TYPE_TAGS } from "@/components/quest/place-types";
import { ScrapbookQuest } from "@/components/quest/scrapbook-home";
import type { LocationState } from "@/hooks/use-location";
import type { PlaceView, QuestView, Today, useApi } from "@/lib/api";
import { center, deck, quest } from "../quest-fixture-data";

const location: LocationState = { loc: { ...center, source: "override" }, retry: () => {}, retrying: false };
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

// #192's own sample, as far as real data goes.
const tea: PlaceView = {
  ...quest.place, name: "Tsuru Tea Counter", category: "hojicha_soft_serve", tags: ["soft-serve", "hojicha"],
  lat: center.lat + 0.0061, lng: center.lng + 0.0004,
  hours: {
    status: "known", state: "open", today: [{ from: "11:00", to: "21:00", nextDay: false }],
    nextChange: { at: "21:00", day: "today", weekday: "mon", to: "closed" },
    source: "osm", sourceUrl: null, fetchedAt: daysAgo(3), services: [],
  },
};
type State = Pick<QuestView, "place" | "status">;
const states: Record<string, State> = {
  offered: { place: tea, status: "offered" },
  accepted: { place: tea, status: "accepted" },
  ...Object.fromEntries(PLACE_TYPE_TAGS.map(([type, tags]): [string, State] => [
    `poster: ${type}`,
    { place: { ...tea, tags: [tags[0]], category: tags[0], name: "Sample place" }, status: "offered" },
  ])),
};

function Fixture({ state, controls }: { state: State; controls: React.ReactNode }) {
  const current = useRef<QuestView>({ ...quest, ...state, reasons: { liked: ["matcha"], rarest: { tag: "hojicha", nearby: 2 }, indie: true } });
  const api: ReturnType<typeof useApi> = useCallback(async <T,>(path: string) => {
    const now = current.current;
    if (path === "/me") return { id: "fixture", onboarded: true, topTags: [] } as T;
    if (path.startsWith("/quests/today")) return { quest: now, deck, cache: "hit", surveying: null } satisfies Today as T;
    if (path.endsWith("/accept")) current.current = { ...now, status: "accepted" };
    if (path.endsWith("/complete")) current.current = { ...now, status: "completed" };
    if (path.endsWith("/not-today")) current.current = { ...now, id: "next", status: "offered", place: { ...deck[0].place, tags: ["vinyl"], category: "record_shop" } };
    return null as T;
  }, []);
  return <ScrapbookQuest api={api} location={location} previewControls={controls} />;
}

export function ScrapbookFixture({ state: first }: { state?: string }) {
  const [name, setName] = useState(first && Object.hasOwn(states, first) ? first : "offered");
  return (
    <Fixture key={name} state={states[name]} controls={
      <select aria-label="sample quest" value={name} onChange={(e) => setName(e.target.value)}>
        {Object.keys(states).map((s) => <option key={s}>{s}</option>)}
      </select>
    } />
  );
}
