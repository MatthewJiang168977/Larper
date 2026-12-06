"use client";

import { type ComponentProps, useEffect, useState } from "react";
import MapLibreQuestMap from "./maplibre-quest-map";
import { type PhaseStyles, styleFor } from "./map-blend";
import { mapAppearanceAt } from "./map-daylight";

type MapProps = Omit<ComponentProps<typeof MapLibreQuestMap>, "palette" | "initialStyle">;

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const paletteAt = (now: Date, styles?: PhaseStyles) => {
  const appearance = mapAppearanceAt(now, reducedMotion());
  return { mode: appearance.phase, style: styleFor(appearance, styles) };
};

/**
 * `at` pins the clock (the design lab's time override); without it the palette follows real time.
 * `phaseStyles` swaps in another direction's palettes (the lab); keep it a stable value.
 */
export default function LarperOsQuestMap({ at, phaseStyles, ...props }: MapProps & { at?: Date; phaseStyles?: PhaseStyles }) {
  const [palette, setPalette] = useState(() => paletteAt(at ?? new Date(), phaseStyles));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const now = at ?? new Date();
      setPalette(paletteAt(now, phaseStyles));
      if (!at) timer = setTimeout(update, 60_000 - now.getTime() % 60_000);
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [at, phaseStyles]);

  return <MapLibreQuestMap {...props} palette={palette} />;
}
