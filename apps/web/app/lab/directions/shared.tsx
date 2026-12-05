import type { CSSProperties, ReactNode } from "react";

export const SCREENS = ["quest card", "deck", "check-in", "journal entry", "profile"] as const;

/** One 390 x 844 screen. The label sits outside the phone so it never borrows its style. */
export function Phone({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <figure className="lab-shot">
      <figcaption className="lab-shot-label">{label}</figcaption>
      <div className={`lab-phone ${className ?? ""}`}>{children}</div>
    </figure>
  );
}

/** Gray stand-in for a real place photo. */
export function PhotoSlot({ className, style, label = "place photo" }: { className?: string; style?: CSSProperties; label?: string }) {
  return (
    <div className={`lab-photo ${className ?? ""}`} style={style} role="img" aria-label={`${label} (placeholder)`}>
      <span>{label}</span>
    </div>
  );
}

/**
 * Pixel art from strings: each character is a palette key, "." is empty.
 * Rendered as one SVG of crisp rects so it scales without blur.
 */
export function Pixel({ rows, palette, size = 32, title, className }: {
  rows: string[];
  palette: Record<string, string>;
  size?: number;
  title?: string;
  className?: string;
}) {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const rects: ReactNode[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      if (c === "." || c === " ") continue;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={palette[c] ?? "#f0f"} />);
    }
  });
  return (
    <svg
      className={className}
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={(size * h) / w}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {rects}
    </svg>
  );
}

/** Splits a note on :keyword: and swaps in that direction's emote. Unknown keywords stay text. */
export function Note({ text, emotes, className }: { text: string; emotes: Record<string, (props: { inline?: boolean }) => ReactNode>; className?: string }) {
  const parts = text.split(/(:[a-z-]+:)/g);
  return (
    <p className={className}>
      {parts.map((part, i) => {
        const key = /^:([a-z-]+):$/.exec(part)?.[1];
        const Emote = key ? emotes[key] : undefined;
        return Emote ? <span key={i} className="lab-emote-inline"><Emote inline /></span> : <span key={i}>{part}</span>;
      })}
    </p>
  );
}

type IconProps = { size?: number; className?: string; strokeWidth?: number };
function svgProps({ size = 22, className, strokeWidth = 1.8 }: IconProps) {
  return {
    width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    strokeWidth, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
    className, "aria-hidden": true as const,
  };
}

// A small authored icon set, one stroke weight. Directions recolour them with currentColor.
export const Icon = {
  walk: (p: IconProps) => (<svg {...svgProps(p)}><circle cx="13" cy="4.5" r="1.8" /><path d="M10 21l2.2-6.2L10 12l1.2-4.5 3.6 2.7 2.7.6M12.2 14.8l3 1.6 1.3 4.6M11.2 7.5 8 9.6 7.2 13" /></svg>),
  pin: (p: IconProps) => (<svg {...svgProps(p)}><path d="M12 21s-6.5-6.1-6.5-11.2A6.5 6.5 0 0 1 18.5 9.8C18.5 14.9 12 21 12 21z" /><circle cx="12" cy="9.8" r="2.3" /></svg>),
  clock: (p: IconProps) => (<svg {...svgProps(p)}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>),
  check: (p: IconProps) => (<svg {...svgProps(p)}><path d="M5 12.5l4.2 4.2L19 7" /></svg>),
  x: (p: IconProps) => (<svg {...svgProps(p)}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>),
  back: (p: IconProps) => (<svg {...svgProps(p)}><path d="M15 5l-7 7 7 7" /></svg>),
  more: (p: IconProps) => (<svg {...svgProps(p)}><circle cx="5.5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="18.5" cy="12" r="1.2" /></svg>),
  book: (p: IconProps) => (<svg {...svgProps(p)}><path d="M5 4.5h9.5A4.5 4.5 0 0 1 19 9v10.5H9.5A4.5 4.5 0 0 1 5 15z" /><path d="M5 15a4.5 4.5 0 0 1 4.5-4.5H19" /></svg>),
  user: (p: IconProps) => (<svg {...svgProps(p)}><circle cx="12" cy="8.5" r="3.7" /><path d="M4.8 20c1.2-3.6 4-5.3 7.2-5.3s6 1.7 7.2 5.3" /></svg>),
  compass: (p: IconProps) => (<svg {...svgProps(p)}><circle cx="12" cy="12" r="8.5" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>),
  layers: (p: IconProps) => (<svg {...svgProps(p)}><path d="M12 4l8 4.5-8 4.5-8-4.5z" /><path d="M4 12.5l8 4.5 8-4.5M4 16.5l8 4.5 8-4.5" /></svg>),
  camera: (p: IconProps) => (<svg {...svgProps(p)}><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3V18H4z" /><circle cx="12" cy="13" r="3.2" /></svg>),
  heart: (p: IconProps) => (<svg {...svgProps(p)}><path d="M12 19.5s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10z" /></svg>),
  share: (p: IconProps) => (<svg {...svgProps(p)}><path d="M12 15V4M8 8l4-4 4 4M5 13v6.5h14V13" /></svg>),
  skip: (p: IconProps) => (<svg {...svgProps(p)}><path d="M6 6l7 6-7 6zM17 6v12" /></svg>),
};
