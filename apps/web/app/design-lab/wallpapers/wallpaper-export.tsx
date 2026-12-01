"use client";

// Renders each phase's map style at each wallpaper size and pixel density (1x and 2x) and posts
// it as a lossless PNG. Dev only. Run with ?save=http://127.0.0.1:<port>: each file is POSTed
// there as <name>.png and the log shows where the neighbourhood labels landed. Then
// scripts/encode-wallpapers.mjs turns the PNGs into the AVIF and WebP files in public/wallpaper
// (the browser can't encode AVIF, and one encoder for both formats keeps them comparable).
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import {
  WALLPAPER_PHASES, WALLPAPER_SCALES, WALLPAPER_SIZES, wallpaperName, type WallpaperScale, type WallpaperSize,
} from "@/components/auth/wallpaper-stills";
import { larperOsPhaseStyles } from "@/components/map/larper-os-style";
import { lightPositionFor, type MapPhase } from "@/components/map/map-daylight";
import { homeBearingAt } from "@/lib/regions";

// The East Village, on the street grid.
const CENTER: [number, number] = [-73.9868, 40.7272];
// Desktop sits closer in: fewer, larger buildings keep four times the pixels inside the budget.
const ZOOM: Record<WallpaperSize, number> = { phone: 15.1, desktop: 15.7 };
// A sun typical of each phase: [altitude, azimuth], in degrees.
const SUN: Record<MapPhase, [number, number]> = {
  dawn: [3, 100], day: [50, 180], golden: [8, 255], dusk: [1, 270], night: [-12, 300],
};

async function render(
  host: HTMLDivElement, phase: MapPhase, size: WallpaperSize, scale: WallpaperScale,
) {
  const lib = await import("maplibre-gl");
  lib.setWorkerUrl("/maplibre-gl-worker.mjs");
  const { width, height } = WALLPAPER_SIZES[size];
  host.style.width = `${width}px`;
  host.style.height = `${height}px`;
  const style = larperOsPhaseStyles[phase];
  const [altitude, azimuth] = SUN[phase];
  const map = new lib.Map({
    container: host,
    // Wallpaper, not a map to navigate: no street names.
    style: {
      ...style,
      layers: style.layers.filter((l) => l.id !== "street-names"),
      light: { ...style.light, position: lightPositionFor(altitude, azimuth) },
    },
    center: CENTER,
    zoom: ZOOM[size],
    pitch: 50,
    bearing: homeBearingAt(CENTER[1], CENTER[0]),
    // The same view at twice the pixels: the 2x still is the 1x one, sharper, not a different crop.
    pixelRatio: scale,
    interactive: false,
    attributionControl: false,
    fadeDuration: 0,
    canvasContextAttributes: { preserveDrawingBuffer: true },
  });
  try {
    await new Promise<void>((resolve, reject) => {
      map.once("idle", () => resolve());
      setTimeout(() => reject(new Error(`${phase}-${size}@${scale}x: the map never went idle`)), 180_000);
    });
    const labels = map.queryRenderedFeatures({ layers: ["neighbourhoods"] }).map((f) => {
      const p = map.project((f.geometry as unknown as { coordinates: [number, number] }).coordinates);
      return `${f.properties.name} @ ${Math.round(p.x)},${Math.round(p.y)}`;
    });
    const blob = await new Promise<Blob | null>((r) => map.getCanvas().toBlob(r, "image/png"));
    if (!blob) throw new Error(`${phase}-${size}@${scale}x: PNG encode failed`);
    return { blob, labels: [...new Set(labels)] };
  } finally {
    map.remove();
  }
}

export function WallpaperExport() {
  const host = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
    if (started.current || !host.current) return;
    started.current = true;
    const say = (line: string) => setLog((l) => [...l, line]);
    const save = new URLSearchParams(location.search).get("save");
    const target = save?.startsWith("http://127.0.0.1:") ? save : null;
    (async () => {
      // ?only=<phase>-<size>[-2x] renders one file, for browsers that can't keep many maps going.
      const params = new URLSearchParams(location.search);
      const only = params.get("only");
      for (const size of Object.keys(WALLPAPER_SIZES) as WallpaperSize[]) {
        for (const scale of WALLPAPER_SCALES) {
          for (const phase of WALLPAPER_PHASES) {
            const name = wallpaperName(phase, size, scale);
            if (only && only !== name) continue;
            const { blob, labels } = await render(host.current!, phase, size, scale);
            const file = `${name}.png`;
            if (target) await fetch(`${target}/${file}`, { method: "POST", body: await blob.arrayBuffer() });
            say(`${file} ${blob.size} bytes labels: ${labels.join("; ")}`);
          }
        }
      }
      say("done");
    })().catch((e) => say(`failed: ${String(e)}`));
  }, []);

  return (
    <main>
      <pre style={{ fontSize: 12, whiteSpace: "pre-wrap" }}>{log.join("\n") || "rendering…"}</pre>
      <div ref={host} />
    </main>
  );
}
