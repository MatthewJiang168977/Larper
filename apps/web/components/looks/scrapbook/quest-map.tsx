"use client";

import type { Map as MLMap, StyleSpecification } from "maplibre-gl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type MapPhase, mapAppearanceAt } from "@/components/map/map-daylight";
import MapLibreQuestMap, { type DrawPin, type MapView } from "@/components/map/maplibre-quest-map";
import type { QuestMapProps } from "@/components/map/quest-map";
import { placeTypeOf } from "@/components/quest/place-types";
import { BLOB, fit, stickerFor } from "./art";
import { watchForStruggle } from "./map-frames";
import { KEEP_CLEAR, mapLayers, mapStyle, SNAPPING } from "./map-style";
import "./quest-map.css";

const whole = (url: URL) => new URL(String(url), location.origin).href;
const fonts = () => ({
  basic: whole(new URL("./fonts/daruma-basic.woff2", import.meta.url)),
  latin: whole(new URL("./fonts/daruma-latin.woff2", import.meta.url)),
  latinExt: whole(new URL("./fonts/daruma-latin-ext.woff2", import.meta.url)),
});

/** This phone couldn't keep up with the drawn map, so it gets flat colors until the page is reloaded. */
let struggled = false;

const picture = (art: typeof BLOB.happy, width: number, height: number) => {
  const img = document.createElement("img");
  img.src = art.src;
  img.alt = "";
  img.draggable = false;
  Object.assign(img, fit(art, width, height));
  return img;
};

// Today's quest is its sticker. The backups are numbered as in the card's list, and the number is
// in the name too: people who speak to their phone say what they see.
const drawPin: DrawPin = (place, lead) => lead === null
  ? { className: "sb-pin", content: picture(stickerFor(placeTypeOf(place.tags)), 56, 62), label: `${place.name}, today's quest` }
  : { className: "sb-pin-backup", content: String(lead), label: `${lead}. ${place.name}, a backup` };

/** The palette for the time of day. It changes when the light does, not little by little: a street's
    ink and its ground would pass through the same color on the way to night. */
function usePhase(fixed?: MapPhase) {
  const now = () => mapAppearanceAt(new Date(), true).phase;
  const [phase, setPhase] = useState(now);
  useEffect(() => {
    const update = () => setPhase(now());
    const timer = setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return fixed ?? phase;
}

/** The repeating tiles are gone while the zoom moves, so nobody sees them snap to a new size. */
function fadeTilesWhileZooming(map: MLMap) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fade = (opacity: number) => {
    for (const id of SNAPPING) {
      if (!map.getLayer(id)) continue; // the style is still loading
      // MapLibre takes "-transition" names here, but its types leave them out.
      map.setPaintProperty(id, "fill-opacity-transition" as never, { duration: still.matches ? 0 : 150, delay: 0 } as never);
      map.setPaintProperty(id, "fill-opacity", opacity);
    }
  };
  const out = () => fade(0);
  const back = () => fade(1);
  map.on("zoomstart", out);
  map.on("zoomend", back);
  return () => {
    map.off("zoomstart", out);
    map.off("zoomend", back);
  };
}

/** #192's map: today's map component with scrapbook's drawing, stickers for pins, and the blob for you. */
export default function ScrapbookQuestMap({ phase: fixed, standIn, ...props }: QuestMapProps & {
  /** Pins the time of day, for the preview. */
  phase?: MapPhase;
  /** The spot is one we picked, not where they are. */
  standIn?: boolean;
}) {
  const phase = usePhase(fixed);
  const [plain, setPlain] = useState(struggled);
  const [map, setMap] = useState<MLMap | null>(null);
  const [me, setMe] = useState<HTMLElement | null>(null);
  const palette = useMemo((): { mode: MapPhase; style: StyleSpecification } => ({ mode: phase, style: mapStyle(phase, location.origin, fonts(), plain) }), [phase, plain]);
  const viewLayers = useCallback((view: MapView) => mapLayers(view, plain), [plain]);

  useEffect(() => {
    if (!me) return;
    const where = standIn ? "the spot this map is showing" : "you are here";
    me.setAttribute("role", "img");
    me.setAttribute("aria-label", where);
    me.title = where;
    const blob = picture(BLOB.happy, 52, 56);
    me.replaceChildren(blob);
  }, [me, standIn]);

  useEffect(() => {
    if (!map || plain) return;
    const stopFading = fadeTilesWhileZooming(map);
    const stopWatching = watchForStruggle(map, () => {
      struggled = true;
      setPlain(true);
    });
    return () => {
      stopFading();
      stopWatching();
    };
  }, [map, plain]);

  const { lat, lng } = props.me;
  const { quest, deck } = props;
  useEffect(() => {
    if (!map) return;
    const set = () => {
      const at = (is: string, p: { lat: number; lng: number }) => ({ type: "Feature" as const, properties: { is }, geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] } });
      (map.getSource(KEEP_CLEAR) as { setData?: (data: unknown) => void } | undefined)?.setData?.({
        type: "FeatureCollection", features: [at("me", { lat, lng }), ...(quest ? [at("quest", quest.place)] : []), ...deck.map(({ place }) => at("backup", place))],
      });
    };
    if (map.getSource(KEEP_CLEAR)) return set();
    map.once("style.load", set);
    return () => void map.off("style.load", set);
  }, [map, lat, lng, quest, deck]);

  return <MapLibreQuestMap {...props} palette={palette} startView="2d" viewLayers={viewLayers} drawPin={drawPin} onMap={setMap} onMeElement={setMe} />;
}
