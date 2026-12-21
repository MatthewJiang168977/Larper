"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import { TimeOfDayContext } from "./map-screen";
import { PHASES, type TimeOfDay } from "./phases";
import { PetWorld, type PetMode } from "./pet";

// The dev-only tweaks panel. Everything is React state: a reload goes back to the defaults.

const FONTS = { inter: "var(--a1-inter)", figtree: "var(--a1-figtree)", system: "system-ui" };
// peach-flat is the current look; aqua-gloss is the glossy blue pills and bubbles from e87344c, kept to compare.
const ACCENTS = { "peach-flat": "#f0884a", "aqua-gloss": "#0f7fff" };

const DEFAULTS = {
  font: "inter" as keyof typeof FONTS,
  accent: "peach-flat" as keyof typeof ACCENTS,
  shadow: 1,
  motion: true,
  pet: "roams" as PetMode,
  background: "dots" as "flat" | "dots",
  wallpaper: "dots" as "dots" | "gradient" | "doodle",
  // The map screen's palette: auto follows the clock; a phase pins it.
  time: "auto" as TimeOfDay,
};

function Choice<T extends string>({ legend, value, options, onPick }: { legend: string; value: T; options: readonly T[]; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="a1-choices">
        {options.map((o) => (
          <label key={o}>
            <input type="radio" name={`a1-${legend}`} checked={value === o} onChange={() => onPick(o)} />
            <span>{o}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Range({ label, value, max, step, onChange }: { label: string; value: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="a1-range">
      <span>{label}</span>
      <input type="range" min={0} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{value}</output>
    </label>
  );
}

export type Initial = Partial<typeof DEFAULTS>;

/** `initial` lets a capture URL start from a tweak (?wallpaper=doodle&pet=gremlin). */
export function Desk({ children, bare, initial }: { children: ReactNode; bare: boolean; initial?: Initial }) {
  const [t, setT] = useState({ ...DEFAULTS, ...initial });
  const [open, setOpen] = useState(false);
  const set = <K extends keyof typeof DEFAULTS>(k: K, v: (typeof DEFAULTS)[K]) => setT((s) => ({ ...s, [k]: v }));
  const vars = {
    "--font": FONTS[t.font],
    "--accent": ACCENTS[t.accent],
    "--shade": t.shadow,
  } as CSSProperties;

  return (
    <div className="a1" style={vars} data-motion={t.motion ? "on" : "off"} data-bg={t.background} data-wallpaper={t.wallpaper} data-accent={t.accent}>
      {/* Shot mode keeps every pet at home, so captures stay the same. */}
      <TimeOfDayContext value={t.time}>
        <PetWorld value={{ mode: t.pet, live: !bare && t.motion, interactive: !bare }}>{children}</PetWorld>
      </TimeOfDayContext>
      {!bare && (
        <div className="a1-tweaks">
          {open && (
            <div className="a1-panel" id="a1-panel" role="group" aria-label="tweaks">
              <Choice legend="body font" value={t.font} options={["inter", "figtree", "system"]} onPick={(v) => set("font", v)} />
              <Choice legend="accent" value={t.accent} options={["peach-flat", "aqua-gloss"]} onPick={(v) => set("accent", v)} />
              <Range label="shadow" value={t.shadow} max={2} step={0.25} onChange={(v) => set("shadow", v)} />
              <Choice legend="motion" value={t.motion ? "on" : "off"} options={["on", "off"]} onPick={(v) => set("motion", v === "on")} />
              <Choice legend="pet" value={t.pet} options={["stays", "roams", "gremlin"]} onPick={(v) => set("pet", v)} />
              <Choice legend="background" value={t.background} options={["flat", "dots"]} onPick={(v) => set("background", v)} />
              <Choice legend="time of day (map)" value={t.time} options={["auto", ...PHASES]} onPick={(v) => set("time", v)} />
              <Choice legend="profile wallpaper" value={t.wallpaper} options={["dots", "gradient", "doodle"]} onPick={(v) => set("wallpaper", v)} />
              <button type="button" className="a1-reset" onClick={() => setT(DEFAULTS)}>reset</button>
            </div>
          )}
          <button type="button" className="a1-tweaks-toggle" aria-expanded={open} aria-controls={open ? "a1-panel" : undefined} onClick={() => setOpen((o) => !o)}>
            {open ? "close" : "tweaks"}
          </button>
        </div>
      )}
    </div>
  );
}
