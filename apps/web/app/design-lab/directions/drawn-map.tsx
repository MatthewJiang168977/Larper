import type { ReactNode } from "react";
import type { Direction } from "./palettes";

// A made-up neighbourhood drawn by hand for the comps: a tilted street grid, one diagonal,
// a river and a park. No map tiles and no map data. Colours come from the phase
// (--map-* on the comp root); each direction draws the lines its own way.

const W = 1440;
const H = 1000;
const avenues = [-500, -300, -100, 100, 300, 500, 700]; // across the tilted grid
const streets = Array.from({ length: 22 }, (_, i) => -1000 + i * 95);

export const QUEST_PIN = { x: 770, y: 250 };
export const YOU = { x: 680, y: 560 };

function Grid({ className }: { className: string }) {
  return (
    <g className={className} transform={`rotate(-29 ${W / 2} ${H / 2}) translate(${W / 2} ${H / 2})`}>
      {avenues.map((x) => <line key={`a${x}`} x1={x} y1={-1100} x2={x} y2={1100} className="dm-avenue" />)}
      {streets.map((y) => <line key={`s${y}`} x1={-1100} y1={y} x2={1100} y2={y} className="dm-street" />)}
    </g>
  );
}

/** `pin` is drawn in SVG units with the quest location at 0,0. */
export function DrawnMap({ direction, pin }: { direction: Direction; pin: ReactNode }) {
  return (
    <svg
      className={`drawn-map drawn-map--${direction}`}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <pattern id={`hatch-${direction}`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="9" className="dm-hatch" />
        </pattern>
        <filter id={`grain-${direction}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.16 0" />
        </filter>
      </defs>
      <rect width={W} height={H} className="dm-land" />
      {/* the river along the east edge */}
      <path d="M1180 -20 C1120 180 1210 360 1150 560 S1120 900 1190 1020 L1460 1020 L1460 -20 Z" className="dm-river" />
      {/* the park */}
      <g transform={`rotate(-29 ${W / 2} ${H / 2})`}>
        <rect x={W / 2 - 290} y={H / 2 + 160} width="170" height="250" className="dm-park" />
        <rect x={W / 2 - 290} y={H / 2 + 160} width="170" height="250" className="dm-park-hatch" fill={`url(#hatch-${direction})`} />
      </g>
      {direction === "print" && <g className="dm-offset"><Grid className="dm-grid dm-grid--offset" /></g>}
      <Grid className="dm-grid" />
      {/* the one diagonal street */}
      <path d="M180 -20 L1260 1020" className="dm-diagonal" />
      {direction === "field-guide" && (
        <g className="dm-contours">
          <path d="M240 160 C420 90 560 220 520 330 S300 430 240 160 Z" />
          <path d="M290 190 C410 150 500 230 470 300 S320 360 290 190 Z" />
          <path d="M880 700 C1000 640 1100 720 1060 820 S900 880 880 700 Z" />
        </g>
      )}
      {/* the walk: from you to the quest */}
      <path d={`M${YOU.x} ${YOU.y} L${YOU.x + 40} ${YOU.y - 120} L${QUEST_PIN.x} ${QUEST_PIN.y + 30}`} className="dm-route" />
      <circle cx={YOU.x} cy={YOU.y} r="11" className="dm-you" />
      <circle cx={YOU.x} cy={YOU.y} r="24" className="dm-you-ring" />
      <g transform={`translate(${QUEST_PIN.x} ${QUEST_PIN.y})`}>{pin}</g>
      {direction === "print" && <rect width={W} height={H} filter={`url(#grain-${direction})`} className="dm-grain" />}
    </svg>
  );
}
