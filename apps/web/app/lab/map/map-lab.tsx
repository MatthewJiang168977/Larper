"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MLMap } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { buildingVisibility } from "@/components/map/journal-style";
import { larperOsPhaseStyles } from "@/components/map/larper-os-style";
import type { MapPhase } from "@/components/map/map-daylight";
import { homeBearingAt } from "@/lib/regions";
import { type Speed, measure } from "./measure";
import { type Look, PHASES, PLACES, type PlaceKey, type View } from "./places";
import { PALETTES, type ScrapbookOptions, TILE_LAYERS, scrapbookStyle } from "./scrapbook-style";

export interface Initial {
  place: PlaceKey;
  look: Look;
  time: MapPhase;
  view: View;
  zoom?: number;
  wobble: boolean;
  tiles?: ScrapbookOptions["tiles"];
  tiledFish: boolean;
  blueTowers: boolean;
  /** No controls and no frame, for screenshots. */
  bare: boolean;
}

const PITCH: Record<View, number> = { "2d": 0, "3d": 50 };
const FADE_MS = 150;

/** Mixed mode: the repeating tiles are gone while the zoom moves, so nobody sees them snap. */
function fadeTilesWhileZooming(map: MLMap) {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const fade = (opacity: number) => {
    for (const id of TILE_LAYERS) {
      if (!map.getLayer(id)) continue;
      // MapLibre takes "-transition" names here, but its types leave them out.
      map.setPaintProperty(id, "fill-opacity-transition" as never, { duration: still.matches ? 0 : FADE_MS, delay: 0 } as never);
      map.setPaintProperty(id, "fill-opacity", opacity);
    }
  };
  const out = () => fade(0);
  const back = () => fade(1);
  map.on("zoomstart", out);
  map.on("zoomend", back);
  return () => { map.off("zoomstart", out); map.off("zoomend", back); };
}

/** Flat stays flat, as in the app: no gesture tilts or turns it. */
function lockFlat(map: MLMap, flat: boolean) {
  map.setMaxPitch(flat ? 0 : 60);
  for (const gesture of [map.dragRotate, map.touchPitch]) gesture[flat ? "disable" : "enable"]();
  map.touchZoomRotate[flat ? "disableRotation" : "enableRotation"]();
}

function styleOf(look: Look, time: MapPhase, view: View, wobble: boolean, tiles: Initial["tiles"], tiledFish: boolean, blueTowers: boolean) {
  if (look !== "today") return scrapbookStyle(PALETTES[time], location.origin, { view, patterns: look === "drawn" || (look === "mixed" && view === "2d"), wobble, tiles, tiledFish, blueTowers });
  const shown = buildingVisibility(view);
  const style = larperOsPhaseStyles[time];
  return {
    ...style,
    layers: style.layers.map((l) => (l.id in shown ? { ...l, layout: { ...("layout" in l ? l.layout : {}), visibility: shown[l.id] } } : l)) as typeof style.layers,
  };
}

function marker(className: string, src?: string, alt = "") {
  const el = document.createElement("div");
  el.className = className;
  if (src) {
    const img = document.createElement("img");
    img.src = src;
    img.alt = alt;
    el.append(img);
  }
  return el;
}

function LiveMap({ place, look, time, view, zoom, wobble, tiles, tiledFish, blueTowers, onMap }: Omit<Initial, "bare"> & { onMap: (map: MLMap | null) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const latest = useRef({ place, look, time, view, zoom, wobble, tiles, tiledFish, blueTowers });
  const [ready, setReady] = useState(false);
  useEffect(() => { latest.current = { place, look, time, view, zoom, wobble, tiles, tiledFish, blueTowers }; });

  useEffect(() => {
    let gone = false;
    (async () => {
      const lib = await import("maplibre-gl");
      if (gone || !host.current) return;
      lib.setWorkerUrl("/maplibre-gl-worker.mjs");
      const now = latest.current;
      const spot = PLACES[now.place];
      const map = new lib.Map({
        container: host.current,
        style: styleOf(now.look, now.time, now.view, now.wobble, now.tiles, now.tiledFish, now.blueTowers),
        center: spot.center, zoom: now.zoom ?? spot.zoom, pitch: PITCH[now.view],
        bearing: homeBearingAt(spot.center[1], spot.center[0]),
        maxPitch: 60, attributionControl: { compact: true },
      });
      for (const { me, place: quest } of Object.values(PLACES)) {
        // The true position, under the blob.
        new lib.Marker({ element: marker("maplab-halo"), pitchAlignment: "map" }).setLngLat(me).addTo(map);
        new lib.Marker({ element: marker("maplab-dot") }).setLngLat(me).addTo(map);
        new lib.Marker({ element: marker("maplab-blob", "/lab/map/blob.webp", "you are here"), anchor: "bottom", offset: [0, 4] }).setLngLat(me).addTo(map);
        new lib.Marker({ element: marker("maplab-place", "/lab/map/place.webp", "sample quest"), anchor: "bottom", offset: [0, 4] }).setLngLat(quest).addTo(map);
      }
      mapRef.current = map;
      onMap(map);
      setReady(true);
    })();
    return () => { gone = true; mapRef.current?.remove(); mapRef.current = null; onMap(null); setReady(false); };
  }, [onMap]);

  const drawn = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (!drawn.current) { drawn.current = true; return; } // the map was made with this style
    mapRef.current?.setStyle(styleOf(look, time, view, wobble, tiles, tiledFish, blueTowers), { diff: false });
  }, [ready, look, time, view, wobble, tiles, tiledFish, blueTowers]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    lockFlat(map, view === "2d");
    map.jumpTo({ pitch: PITCH[view] });
  }, [ready, view]);
  useEffect(() => {
    if (mapRef.current && look === "mixed" && view === "2d") return fadeTilesWhileZooming(mapRef.current);
  }, [ready, look, view]);
  useEffect(() => {
    const spot = PLACES[place];
    mapRef.current?.jumpTo({ center: spot.center, zoom: zoom ?? spot.zoom });
  }, [ready, place, zoom]);

  return <div ref={host} className="maplab-live" />;
}

function Choices<T extends string>({ label, options, value, onPick }: { label: string; options: readonly (readonly [T, string])[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="maplab-row" role="group" aria-label={label}>
      {options.map(([id, text]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onPick(id)}>{text}</button>)}
    </div>
  );
}

const LOOKS = [["mixed", "mixed"], ["drawn", "drawn"], ["flat", "flat"], ["today", "today"], ["192", "#192"]] as const;
const TESTED = ["today", "flat", "drawn", "mixed"] as const;
const PICKABLE = (Object.keys(PLACES) as PlaceKey[]).filter((k) => k !== "harbor");

/** Results keep what they were measured on, so a table can't be read as something else. */
interface Results {
  place: PlaceKey;
  view: View;
  time: MapPhase;
  wobble: boolean;
  blueTowers: boolean;
  center: [lng: number, lat: number];
  zoom: number;
  rows: { look: Look; speed: Speed }[];
}

function ResultsTable({ results: r }: { results: Results }) {
  return (
    <table>
      <caption>
        <b>{PLACES[r.place].label}, {r.view === "2d" ? "2D" : "3D"}, {r.time}</b>, {r.view === "3d" ? (r.blueTowers ? "blue towers" : "paper buildings") : `${r.wobble ? "wobbly" : "exact"} edges`},
        at {r.center[1].toFixed(4)}, {r.center[0].toFixed(4)}, zoom {r.zoom.toFixed(1)}
      </caption>
      {(["pan", "pinch"] as const).map((motion) => (
        <tbody key={motion}>
          <tr><th scope="col">{motion === "pan" ? "panning" : "pinching"}</th><th scope="col">fps</th><th scope="col">late</th><th scope="col">worst</th><th scope="col">draw</th></tr>
          {r.rows.map(({ look, speed: { [motion]: m } }) => (
            <tr key={look}><th scope="row">{look}</th><td>{m.fps.toFixed(0)}</td><td>{(m.slow * 100).toFixed(1)}%</td><td>{m.worst.toFixed(0)} ms</td><td>{m.draw.toFixed(1)} ms</td></tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

export function MapLab({ initial }: { initial: Initial }) {
  const [place, setPlace] = useState(initial.place);
  const [shown, setShown] = useState<Look | "192">(initial.look);
  const [time, setTime] = useState(initial.time);
  const [view, setView] = useState(initial.view);
  const [wobble, setWobble] = useState(initial.wobble);
  const [blueTowers, setBlueTowers] = useState(initial.blueTowers);
  const [map, setMap] = useState<MLMap | null>(null);
  const [open, setOpen] = useState(true);
  const [testing, setTesting] = useState<string | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const look = shown === "192" ? "mixed" : shown;
  const onMap = useCallback((m: MLMap | null) => {
    setMap(m);
    Object.assign(window, { labMap: m, labMeasure: m && (() => measure(m)) });
    // Moving the map by hand is a change too.
    m?.on("movestart", (e) => { if (e.originalEvent) setResults(null); });
  }, []);
  /** Every option goes through here: a change clears the results measured before it. */
  const change = <T,>(set: (v: T) => void) => (v: T) => { setResults(null); setNote(null); set(v); };

  async function test() {
    if (!map) return;
    setResults(null);
    setNote(null);
    const before = shown;
    const measured = { place, view, time, wobble, blueTowers, center: map.getCenter().toArray() as [number, number], zoom: map.getZoom() };
    const rows: Results["rows"] = [];
    let hidden = false;
    const onHide = () => { hidden ||= document.hidden; };
    document.addEventListener("visibilitychange", onHide);
    try {
      for (const [i, l] of TESTED.entries()) {
        setTesting(`testing ${l}, ${i + 1} of ${TESTED.length}…`);
        setShown(l);
        await new Promise((r) => setTimeout(r, 800)); // the new style is in before it's timed
        rows.push({ look: l, speed: await measure(map) });
        if (hidden) break;
      }
      if (hidden) setNote("the screen went off or you left the page, so that test was thrown away.");
      else setResults({ ...measured, rows });
    } catch {
      setNote("the test failed. reload and try again.");
    } finally {
      document.removeEventListener("visibilitychange", onHide);
      setShown(before);
      setTesting(null);
    }
  }

  const busy = testing !== null;
  const live = <LiveMap {...initial} place={place} look={look} time={time} view={view} wobble={wobble} blueTowers={blueTowers} onMap={onMap} />;
  // eslint-disable-next-line @next/next/no-img-element -- a fixed 390 x 844 reference
  const reference = <img className="maplab-drawn" src="/lab/map/drawn.webp" alt="#192’s drawn map" />;
  if (initial.bare) return <main className="maplab is-bare">{live}</main>;

  return (
    <main className="maplab">
      <div className="maplab-phone" inert={busy}>{live}{shown === "192" && <div className="maplab-over">{reference}</div>}</div>
      <figure className="maplab-reference">{reference}<figcaption>#192’s drawing</figcaption></figure>
      <section className="maplab-panel" aria-label="map options">
        {open && (
          <fieldset disabled={busy}>
            <Choices label="look" options={LOOKS} value={shown} onPick={change(setShown)} />
            <Choices label="place" options={PICKABLE.map((k) => [k, PLACES[k].label] as const)} value={place} onPick={change(setPlace)} />
            <Choices label="time of day" options={PHASES.map((p) => [p, p] as const)} value={time} onPick={change(setTime)} />
            <div className="maplab-row is-wrapping">
              <button type="button" onClick={() => change(setView)(view === "2d" ? "3d" : "2d")}>{view === "2d" ? "go 3D" : "go 2D"}</button>
              {/* Each of these shows only where it changes the map. */}
              {(look === "drawn" || (look === "mixed" && view === "2d")) && <button type="button" onClick={() => change(setWobble)(!wobble)}>{wobble ? "exact edges" : "wobbly edges"}</button>}
              {view === "3d" && look !== "today" && <button type="button" onClick={() => change(setBlueTowers)(!blueTowers)}>{blueTowers ? "paper buildings" : "blue towers"}</button>}
              <button type="button" className="is-main" disabled={!map} onClick={test}>{testing ?? "test speed (2 min)"}</button>
            </div>
          </fieldset>
        )}
        <p role="status">{note}</p>
        {open && results && <ResultsTable results={results} />}
        <button type="button" className="maplab-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "hide options" : "options"}</button>
      </section>
    </main>
  );
}
