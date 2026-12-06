"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import { FryContext } from "./sticker";

// The dev-only tweaks panel. Everything is React state: a reload goes back to the defaults.

const FONTS = { inter: "var(--a1-inter)", figtree: "var(--a1-figtree)", system: "system-ui" };
const ACCENTS = { peach: "#f0884a", blue: "#0f7fff", plum: "#8a4fd0", leaf: "#1f8a4c", tomato: "#e0492f" };

const DEFAULTS = {
  font: "inter" as keyof typeof FONTS,
  accent: "peach" as keyof typeof ACCENTS,
  shadow: 1,
  density: 2,
  tilt: 1,
  motion: true,
  fry: false,
  background: "dots" as "flat" | "dots",
  wallpaper: "dots" as "dots" | "gradient" | "doodle",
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

/** `initial` lets a capture URL start from a tweak (?wallpaper=doodle&density=3&fry=1). */
export function Desk({ children, bare, initial }: { children: ReactNode; bare: boolean; initial?: Initial }) {
  const [t, setT] = useState({ ...DEFAULTS, ...initial });
  const [open, setOpen] = useState(false);
  const set = <K extends keyof typeof DEFAULTS>(k: K, v: (typeof DEFAULTS)[K]) => setT((s) => ({ ...s, [k]: v }));
  const vars = {
    "--font": FONTS[t.font],
    "--accent": ACCENTS[t.accent],
    "--shade": t.shadow,
    "--tilt-k": t.tilt,
  } as CSSProperties;

  return (
    <div className="a1" style={vars} data-density={t.density} data-motion={t.motion ? "on" : "off"} data-bg={t.background} data-wallpaper={t.wallpaper} data-accent={t.accent}>
      <FryContext value={t.fry}>{children}</FryContext>
      {!bare && (
        <div className="a1-tweaks">
          {open && (
            <div className="a1-panel" id="a1-panel" role="group" aria-label="tweaks">
              <Choice legend="body font" value={t.font} options={["inter", "figtree", "system"]} onPick={(v) => set("font", v)} />
              <Choice legend="accent" value={t.accent} options={["peach", "blue", "plum", "leaf", "tomato"]} onPick={(v) => set("accent", v)} />
              <Range label="shadow" value={t.shadow} max={2} step={0.25} onChange={(v) => set("shadow", v)} />
              <Range label="stickers" value={t.density} max={3} step={1} onChange={(v) => set("density", v)} />
              <Range label="tilt" value={t.tilt} max={2} step={0.25} onChange={(v) => set("tilt", v)} />
              <Choice legend="motion" value={t.motion ? "on" : "off"} options={["on", "off"]} onPick={(v) => set("motion", v === "on")} />
              <Choice legend="deep fry" value={t.fry ? "on" : "off"} options={["off", "on"]} onPick={(v) => set("fry", v === "on")} />
              <Choice legend="background" value={t.background} options={["flat", "dots"]} onPick={(v) => set("background", v)} />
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
