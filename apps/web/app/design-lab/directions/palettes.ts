// Palettes for the three design directions (static comps, design lab only).
// Each one follows the map's five phases (DESIGN.md, Map phases). `palettes.test.ts`
// holds every text pair below to 4.5:1.

export const PHASES = ["dawn", "day", "golden", "dusk", "night"] as const;
export type Phase = (typeof PHASES)[number];

export const DIRECTIONS = ["signage", "print", "field-guide"] as const;
export type Direction = (typeof DIRECTIONS)[number];

export type PhasePalette = {
  /** The UI surface: the sign face, the paper. */
  ground: string;
  /** Body text and rules on the ground. */
  ink: string;
  /** Secondary text on the ground. */
  muted: string;
  /** The phase colour as a fill (route band, riso ink, stamp ink). */
  accent: string;
  /** Text on the accent fill. */
  onAccent: string;
  /** The phase colour when it has to be text on the ground. */
  accentText: string;
};

/** The map's own colours per phase (DESIGN.md table), drawn by `drawn-map.tsx`. */
export const MAP: Record<Phase, { paper: string; water: string; park: string; label: string }> = {
  night: { paper: "#251e29", water: "#070B1F", park: "#25352c", label: "#f9efe4" },
  dawn: { paper: "#EADFEE", water: "#BFD8EE", park: "#CFE2C9", label: "#2E2A48" },
  day: { paper: "#f6d5d5", water: "#a9dde3", park: "#cde6be", label: "#3a2432" },
  golden: { paper: "#F7D8A6", water: "#93CBC9", park: "#CBD68F", label: "#3E2610" },
  dusk: { paper: "#F2A58F", water: "#8E9BDC", park: "#CFA88F", label: "#2A1236" },
};

const enamel = { ground: "#F5F2EA", ink: "#111111", muted: "#5C574E" };
const enamelNight = { ground: "#121212", ink: "#F5F2EA", muted: "#B9B2A6" };

// Signage: white or black enamel, one route colour per phase.
const signage: Record<Phase, PhasePalette> = {
  dawn: { ...enamel, accent: "#4B3F8F", onAccent: "#FFFFFF", accentText: "#4B3F8F" },
  day: { ...enamel, accent: "#B02E59", onAccent: "#FFFFFF", accentText: "#B02E59" },
  golden: { ...enamel, accent: "#E8A317", onAccent: "#111111", accentText: "#8A5A00" },
  dusk: { ...enamel, accent: "#B8402A", onAccent: "#FFFFFF", accentText: "#B8402A" },
  night: { ...enamelNight, accent: "#F2B33D", onAccent: "#111111", accentText: "#F2B33D" },
};

const newsprint = { ground: "#F2ECDF", ink: "#1C1A17", muted: "#5E5547" };
const newsprintNight = { ground: "#22202B", ink: "#EFE6D2", muted: "#B8AE9C" };

// Print: newsprint and riso ink. The ink is a fill; its dense version is the text colour.
const print: Record<Phase, PhasePalette> = {
  dawn: { ...newsprint, accent: "#3255A4", onAccent: "#FFFFFF", accentText: "#3255A4" },
  day: { ...newsprint, accent: "#FF48B0", onAccent: "#1C1A17", accentText: "#C2186F" },
  golden: { ...newsprint, accent: "#FFE800", onAccent: "#1C1A17", accentText: "#7A5F00" },
  dusk: { ...newsprint, accent: "#FF6C2F", onAccent: "#1C1A17", accentText: "#B0390A" },
  night: { ...newsprintNight, accent: "#FF48B0", onAccent: "#1C1A17", accentText: "#FF48B0" },
};

const laid = { ground: "#F1E8D5", ink: "#2A2119", muted: "#6B5B48" };
const laidNight = { ground: "#1F1C24", ink: "#EDE3CF", muted: "#B5AA97" };

// Field guide: laid paper, iron-gall ink, one stamp-pad colour per phase.
const fieldGuide: Record<Phase, PhasePalette> = {
  dawn: { ...laid, accent: "#4F4A8C", onAccent: "#FFFFFF", accentText: "#4F4A8C" },
  day: { ...laid, accent: "#A12F45", onAccent: "#FFFFFF", accentText: "#A12F45" },
  golden: { ...laid, accent: "#7D5410", onAccent: "#FFFFFF", accentText: "#7D5410" },
  dusk: { ...laid, accent: "#A13E2A", onAccent: "#FFFFFF", accentText: "#A13E2A" },
  night: { ...laidNight, accent: "#E0A458", onAccent: "#1F1C24", accentText: "#E0A458" },
};

export const PALETTES: Record<Direction, Record<Phase, PhasePalette>> = {
  signage,
  print,
  "field-guide": fieldGuide,
};

/** The pairs that carry text, as [label, foreground, background]. */
export function textPairs(p: PhasePalette): [string, string, string][] {
  return [
    ["ink on ground", p.ink, p.ground],
    ["muted on ground", p.muted, p.ground],
    ["text on accent", p.onAccent, p.accent],
    ["accent text on ground", p.accentText, p.ground],
  ];
}

function luminance(hex: string) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** CSS custom properties for one phase, set inline on a comp's root. */
export function paletteVars(direction: Direction, phase: Phase): Record<string, string> {
  const p = PALETTES[direction][phase];
  const m = MAP[phase];
  return {
    "--d-ground": p.ground,
    "--d-ink": p.ink,
    "--d-muted": p.muted,
    "--d-accent": p.accent,
    "--d-on-accent": p.onAccent,
    "--d-accent-text": p.accentText,
    "--map-paper": m.paper,
    "--map-river": m.water,
    "--map-park": m.park,
    "--map-label": m.label,
  };
}
