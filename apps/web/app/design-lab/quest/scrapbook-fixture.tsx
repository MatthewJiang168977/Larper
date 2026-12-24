"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PLACE_TYPE_TAGS } from "@/components/quest/place-types";
import { ScrapbookQuest } from "@/components/quest/scrapbook-home";
import type { MapPhase } from "@/components/map/map-daylight";
import type { LocationState } from "@/hooks/use-location";
import { ApiError, type DeckItem, type PlaceView, type QuestView, type Survey, type Today, type useApi } from "@/lib/api";
import { center, deck, quest } from "../quest-fixture-data";

const here: LocationState["loc"] = { ...center, source: "override" };
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

// #192's own sample, as far as real data goes.
const tea: PlaceView = {
  ...quest.place, name: "Tsuru Tea Counter", category: "hojicha_soft_serve", tags: ["soft-serve", "hojicha"],
  website: "https://example.com", phone: "(212) 555-0142",
  lat: center.lat + 0.0061, lng: center.lng + 0.0004,
  hours: {
    status: "known", state: "open", today: [{ from: "11:00", to: "21:00", nextDay: false }],
    nextChange: { at: "21:00", day: "today", weekday: "mon", to: "closed" },
    source: "osm", sourceUrl: null, fetchedAt: daysAgo(3), services: [],
  },
};
const unverified: PlaceView = { ...tea, hours: { status: "unverified" } };
const backups: DeckItem[] = ([
  ["The listening room", "record_store", "vinyl"],
  ["Corner Bao", "dumpling_restaurant", "dumplings"],
  ["Second Hand Rose", "thrift_store", "thrift"],
] as const).map(([name, category, tag], i) => ({
  ...deck[i], reasons: { liked: [tag], rarest: null, indie: true },
  place: { ...deck[i].place, name, category, tags: [tag] },
}));

interface State {
  place?: PlaceView;
  status?: QuestView["status"];
  /** No quest and no backups: what the API said about the area. */
  survey?: Partial<Survey>;
  nothing?: true;
  location?: LocationState["loc"];
  demo?: true;
  /** Accepting starts a walk there, for the wavy line. */
  walk?: true;
  onboarded?: false;
  /** Calls that never answer, or fail with this. */
  hang?: string;
  fail?: Record<string, ApiError>;
}
const down = new ApiError("", 0, "network");
const states: Record<string, State> = {
  offered: {},
  accepted: { status: "accepted" },
  "hours unverified": { place: unverified },
  "hours in doubt": { place: { ...tea, hours: { ...tea.hours, state: "unknown", nextChange: null } as PlaceView["hours"] } },
  "long name": { place: { ...tea, name: "The Metropolitan Museum of Extremely Particular Teapots & Their Many Lids", category: "history_museum" } },
  "location off": { location: { ...center, source: "demo", reason: "denied" } },
  demo: { demo: true, location: { ...center, source: "demo", reason: "outside" } },
  "still mapping": { survey: { pending: ["a", "b"] } },
  "accept fails": { fail: { "/accept": down } },
  "too far": { status: "accepted", fail: { "/complete": new ApiError("You're 0.4 mi away. Check in when you're there.", 422, "http", "too_far") } },
  "on the way": { walk: true },
  finished: { status: "completed" },
  "finished, demo": { status: "completed", demo: true, location: { ...center, source: "demo", reason: "outside" } },
  "answer fails": { status: "completed", fail: { "/was-open": down, "/worth-it": down } },
  locating: { location: null },
  loading: { hang: "/quests/today" },
  "account error": { fail: { "/me": down } },
  "quest error": { fail: { "/quests/today": new ApiError("", 500) } },
  surveying: { nothing: true, survey: { pending: ["a"] } },
  "outside the city": { nothing: true, survey: { outside: ["a"] } },
  "nothing here": { nothing: true },
  "new here": { onboarded: false },
  ...Object.fromEntries(PLACE_TYPE_TAGS.map(([type, tags]): [string, State] => [
    `poster: ${type}`, { place: { ...tea, tags: [tags[0]], category: tags[0], name: "Sample place" } },
  ])),
};

function Fixture({ state, controls, phase }: { state: State; controls: React.ReactNode; phase?: MapPhase }) {
  const current = useRef<QuestView>({
    ...quest, place: state.place ?? tea, status: state.status ?? "offered", wasOpen: null, worthIt: null,
    reasons: { liked: ["matcha"], rarest: { tag: "hojicha", nearby: 2 }, indie: true },
  });
  const [loc, setLoc] = useState(state.location === undefined ? here : state.location);
  const location: LocationState = { loc, retry: () => {}, retrying: false };
  const [walking, setWalking] = useState(false);
  useEffect(() => {
    if (!walking) return;
    const steps = [0.2, 0.45, 0.7].map((share, i) => setTimeout(() => {
      const to = current.current.place;
      setLoc({ ...here!, lat: center.lat + (to.lat - center.lat) * share, lng: center.lng + (to.lng - center.lng) * share });
    }, 1500 * (i + 1)));
    return () => steps.forEach(clearTimeout);
  }, [walking]);
  const api: ReturnType<typeof useApi> = useCallback(async <T,>(path: string) => {
    if (state.hang && path.startsWith(state.hang)) return new Promise<T>(() => {});
    for (const [call, error] of Object.entries(state.fail ?? {})) if (path.startsWith(call) || path.endsWith(call)) throw error;
    const now = current.current;
    if (path === "/me") return { id: "fixture", onboarded: state.onboarded ?? true, demo: state.demo, topTags: [] } as T;
    if (path.startsWith("/quests/today")) {
      const surveying = state.survey ? { pending: [], failed: [], outside: [], ...state.survey } as Survey : null;
      return { quest: state.nothing ? null : now, deck: state.nothing ? [] : backups, cache: "hit", surveying } satisfies Today as T;
    }
    if (path.endsWith("/accept")) {
      current.current = { ...now, status: "accepted" };
      if (state.walk) setWalking(true);
    }
    if (path.endsWith("/complete")) current.current = { ...now, status: "completed" };
    if (path.endsWith("/not-today")) current.current = { ...now, id: "next", status: "offered", place: backups[0].place };
    return null as T;
  }, [state]);
  return <ScrapbookQuest api={api} location={location} previewControls={controls} mapPhase={phase} />;
}

const PHASES: MapPhase[] = ["dawn", "day", "golden", "dusk", "night"];

export function ScrapbookFixture({ state: first, time }: { state?: string; time?: string }) {
  const [name, setName] = useState(first && Object.hasOwn(states, first) ? first : "offered");
  const [phase, setPhase] = useState(PHASES.find((p) => p === time));
  return (
    <Fixture key={name} state={states[name]} phase={phase} controls={<>
      <select aria-label="sample quest" value={name} onChange={(e) => setName(e.target.value)}>
        {Object.keys(states).map((s) => <option key={s}>{s}</option>)}
      </select>
      <select aria-label="time of day on the map" value={phase ?? "now"} onChange={(e) => setPhase(PHASES.find((p) => p === e.target.value))}>
        {["now", ...PHASES].map((p) => <option key={p}>{p}</option>)}
      </select>
    </>} />
  );
}
