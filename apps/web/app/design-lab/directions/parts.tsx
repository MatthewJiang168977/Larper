import type { CSSProperties, ReactNode } from "react";
import { directionFonts } from "./fonts";
import { type Direction, type Phase, paletteVars } from "./palettes";
import "./directions.css";

/** The root of every comp: fonts, the phase palette as CSS variables, and the base rules. */
export function CompRoot({
  direction,
  phase,
  screen,
  children,
}: {
  direction: Direction;
  phase: Phase;
  screen: "quest" | "sign-in" | "journal";
  children: ReactNode;
}) {
  return (
    <div
      className={`dir dir-${direction} dir-screen-${screen} ${directionFonts[direction]}`}
      data-phase={phase}
      style={paletteVars(direction, phase) as CSSProperties}
    >
      {children}
    </div>
  );
}

// One small drawn icon set, 1.75 stroke on a 24 grid, shared by the three directions.
type IconName = "arrow" | "arrow-up-right" | "check" | "close" | "walk" | "clock" | "download" | "menu" | "pin";

const PATHS: Record<IconName, ReactNode> = {
  arrow: <path d="M4 12h15M13 6l6 6-6 6" />,
  "arrow-up-right": <path d="M7 17 17 7M9 7h8v8" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  walk: (
    <>
      <circle cx="13" cy="4.5" r="1.8" />
      <path d="m10 21 2-6 3 3v3M8 12l2.5-4.5 3.5 1 2 3.5 2.5 1M12 15l-1-5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  download: <path d="M12 4v11m-5-5 5 5 5-5M5 20h14" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  pin: (
    <>
      <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
};

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="dir-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
