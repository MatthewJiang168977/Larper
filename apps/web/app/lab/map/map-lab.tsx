"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MLMap } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { buildingVisibility } from "@/components/map/journal-style";
import { larperOsPhaseStyles } from "@/components/map/larper-os-style";
import type { MapPhase } from "@/components/map/map-daylight";
import { homeBearingAt } from "@/lib/regions";
import { type Smoothness, measure } from "./measure";
import { type Look, PHASES, PLACES, type PlaceKey, type View } from "./places";
import { PALETTES, type ScrapbookOptions, scrapbookStyle } from "./scrapbook-style";

export interface Initial {
  place: PlaceKey;
  look: Look;
  time: MapPhase;
  view: View;
  zoom?: number;
  wobble: boolean;
  tiles?: ScrapbookOptions["tiles"];
  tiledFish: boolean;
  /** No controls and no frame, for screenshots. */
  bare: boolean;
}

const PITCH: Record<View, number> = { "2d": 0, "3d": 50 };

function styleOf(look: Look, time: MapPhase, view: View, wobble: boolean, tiles: Initial["tiles"], tiledFish: boolean) {
  if (look !== "today") return scrapbookStyle(PALETTES[time], location.origin, { view, patterns: look === "drawn", wobble, tiles, tiledFish });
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

function LiveMap({ place, look, time, view, zoom, wobble, tiles, tiledFish, onMap }: Omit<Initial, "bare"> & { onMap: (map: MLMap | null) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const latest = useRef({ place, look, time, view, zoom, wobble, tiles, tiledFish });
  const [ready, setReady] = useState(false);
  useEffect(() => { latest.current = { place, look, time, view, zoom, wobble, tiles, tiledFish }; });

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
        style: styleOf(now.look, now.time, now.view, now.wobble, now.tiles, now.tiledFish),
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
    mapRef.current?.setStyle(styleOf(look, time, view, wobble, tiles, tiledFish), { diff: false });
  }, [ready, look, time, view, wobble, tiles, tiledFish]);
  useEffect(() => { mapRef.current?.jumpTo({ pitch: PITCH[view] }); }, [ready, view]);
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

const LOOKS = [["drawn", "drawn"], ["flat", "flat fallback"], ["today", "today’s map"], ["192", "#192"]] as const;
const NAMES: Record<Look, string> = { drawn: "drawn", flat: "flat", today: "today" };

export function MapLab({ initial }: { initial: Initial }) {
  const [place, setPlace] = useState(initial.place);
  const [shown, setShown] = useState<Look | "192">(initial.look);
  const [time, setTime] = useState(initial.time);
  const [view, setView] = useState(initial.view);
  const [wobble, setWobble] = useState(initial.wobble);
  const [map, setMap] = useState<MLMap | null>(null);
  const [open, setOpen] = useState(true);
  const [testing, setTesting] = useState<string | null>(null);
  const [results, setResults] = useState<[string, Smoothness][] | null>(null);
  const look = shown === "192" ? "drawn" : shown;
  const onMap = useCallback((m: MLMap | null) => {
    setMap(m);
    Object.assign(window, { labMap: m, labMeasure: m && (() => measure(m)) });
  }, []);

  async function test() {
    if (!map) return;
    setResults(null);
    const rows: [string, Smoothness][] = [];
    for (const l of ["today", "flat", "drawn"] as const) {
      setTesting(NAMES[l]);
      setShown(l);
      await new Promise((r) => setTimeout(r, 800)); // the new style is in before it's timed
      rows.push([NAMES[l], await measure(map)]);
    }
    setTesting(null);
    setResults(rows);
  }

  const live = <LiveMap {...initial} place={place} look={look} time={time} view={view} wobble={wobble} onMap={onMap} />;
  // eslint-disable-next-line @next/next/no-img-element -- a fixed 390 x 844 reference
  const reference = <img className="maplab-drawn" src="/lab/map/drawn.webp" alt="#192’s drawn map" />;
  if (initial.bare) return <main className="maplab is-bare">{live}</main>;

  return (
    <main className="maplab">
      <div className="maplab-phone">{live}{shown === "192" && <div className="maplab-over">{reference}</div>}</div>
      <figure className="maplab-reference">{reference}<figcaption>#192’s drawing</figcaption></figure>
      <section className="maplab-panel" aria-label="map options">
        <button type="button" className="maplab-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "hide options" : "options"}</button>
        {open && (
          <>
            <Choices label="look" options={LOOKS} value={shown} onPick={setShown} />
            <Choices label="place" options={(Object.keys(PLACES) as PlaceKey[]).map((k) => [k, PLACES[k].label] as const)} value={place} onPick={setPlace} />
            <Choices label="time of day" options={PHASES.map((p) => [p, p] as const)} value={time} onPick={setTime} />
            <div className="maplab-row">
              <button type="button" onClick={() => setView(view === "2d" ? "3d" : "2d")}>{view === "2d" ? "go 3D" : "go flat 2D"}</button>
              <button type="button" onClick={() => setWobble(!wobble)}>{wobble ? "exact edges" : "wobbly edges"}</button>
              <button type="button" className="is-main" disabled={!map || testing !== null} onClick={test}>{testing ? `testing ${testing}…` : "test speed"}</button>
            </div>
            {results && (
              <table>
                <caption>{PLACES[place].label}, {view === "2d" ? "flat" : "3D"}, {time}. Higher fps is better.</caption>
                <thead><tr><th scope="col">map</th><th scope="col">fps</th><th scope="col">slow frames</th><th scope="col">worst</th></tr></thead>
                <tbody>
                  {results.map(([name, r]) => (
                    <tr key={name}><th scope="row">{name}</th><td>{r.fps.toFixed(0)}</td><td>{(r.slow * 100).toFixed(1)}%</td><td>{r.worst.toFixed(0)} ms</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </section>
    </main>
  );
}
