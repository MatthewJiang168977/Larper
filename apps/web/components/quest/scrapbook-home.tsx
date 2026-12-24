"use client";

import { useUser } from "@clerk/nextjs";
import { ScrapbookQuestScreen } from "@/components/looks/scrapbook/quest-screen";
import type { MapPhase } from "@/components/map/map-daylight";
import { type LocationState, useLocation } from "@/hooks/use-location";
import { useApi } from "@/lib/api";
import { useQuestScreen } from "./use-quest-screen";

/** The home page of a signed-in person, in scrapbook. */
export function ScrapbookHome() {
  const api = useApi();
  const { user } = useUser();
  const location = useLocation();
  return <ScrapbookQuest key={user?.id} api={api} location={location} />;
}

/** The screen's data joined to its scrapbook view, which gets no way to reach the API itself. */
export function ScrapbookQuest({ api, location, previewControls, mapPhase }: {
  api: ReturnType<typeof useApi>;
  location: LocationState;
  previewControls?: React.ReactNode;
  mapPhase?: MapPhase;
}) {
  return <ScrapbookQuestScreen screen={useQuestScreen({ api, location })} previewControls={previewControls} mapPhase={mapPhase} />;
}
