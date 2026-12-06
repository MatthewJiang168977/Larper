// PLACEHOLDER drawing, to be replaced by the hand-drawn mascot sketch. It matches the blob on
// the design canvas (quest and check-in boards): one wobbly outline, plain dot eyes, a small
// pink nose, a small smile and two little feet. No hair, no ring eyes, no frown.
// Every emote is the same blob with a new mouth and one prop, nothing borrowed from a meme,
// cartoon or streamer emote.

export type Mood =
  | "idle"
  | "look"
  | "talk"
  | "ask"
  | "proud"
  | "made-it"
  | "worth-it"
  | "closed"
  | "lost"
  | "line-too-long"
  | "suspicious";

const NOSE = "#f4a3b5";
const INK = "#111";
const GOLD = "#ffc23d";

const LABEL: Record<Mood, string> = {
  idle: "larper's blob",
  look: "larper's blob, looking at today's quest",
  talk: "larper's blob, talking",
  ask: "larper's blob, asking how it went",
  proud: "larper's blob, proud",
  "made-it": "made it",
  "worth-it": "worth it",
  closed: "closed",
  lost: "lost",
  "line-too-long": "line too long",
  suspicious: "suspicious",
};

// The canvas blob, and its feet.
const BLOB = "M22 78C12 46 34 14 62 16C92 18 108 48 100 80C96 98 72 104 58 102C40 104 26 96 22 78Z";
const FEET = "M40 92q-6 10-2 14M78 94q6 9 2 13";

type Eyes = { dx?: number; dy?: number };
/** Two plain dots. The group blinks. */
function Dots({ dx = 0, dy = 0 }: Eyes) {
  return (
    <g className="a1-pet-eyes">
      <circle cx={50 + dx} cy={54 + dy} r="4.6" fill={INK} stroke="none" />
      <circle cx={76 + dx} cy={52 + dy} r="4.6" fill={INK} stroke="none" />
    </g>
  );
}
const Nose = ({ y = 66 }: { y?: number }) => <ellipse cx="63" cy={y} rx="7" ry="5" fill={NOSE} stroke="none" />;
const Star = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M0-8l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L0 4 -5 6.2l1.2-5.6L-8-2.2l5.6-.6z"
    fill={GOLD}
    strokeWidth="2"
  />
);

function Pose({ mood }: { mood: Mood }) {
  switch (mood) {
    case "talk":
      return (
        <>
          <g className="a1-pet-gaze"><Dots dx={4} /><Nose y={67} /></g>
          <path d="M57 77q6 9 12 0z" fill={INK} />
        </>
      );
    case "ask":
      return (
        <>
          <g className="a1-pet-gaze"><Dots dx={-1} dy={-1} /><Nose y={66} /></g>
          <ellipse cx="63" cy="79" rx="3.4" ry="4.2" fill={INK} />
          <path d="M96 30q0-12 9-12t9 8q0 6-7 9-2 1.6-2 5M105 45v.5" fill="none" strokeWidth="3" />
        </>
      );
    case "proud":
      return (
        <>
          <Dots dy={-1} />
          <Nose />
          <path d="M50 74q13 15 26 0" fill="none" />
          <ellipse cx="42" cy="68" rx="5" ry="3" fill={NOSE} stroke="none" opacity="0.8" />
          <ellipse cx="84" cy="66" rx="5" ry="3" fill={NOSE} stroke="none" opacity="0.8" />
          <Star x={63} y={92} s={1.2} />
        </>
      );
    case "closed":
      return (
        <>
          <path d="M43 57q7 6 14 0M69 55q7 6 14 0" fill="none" />
          <Nose />
          <path d="M57 77q6 4 12 0" fill="none" />
          <path className="a1-pet-z" d="M92 34h12l-12 13h12M108 14h8l-8 9h9" fill="none" strokeWidth="2.6" />
        </>
      );
    case "made-it":
      return (
        <>
          <Dots dy={-1} />
          <Nose />
          <path d="M49 73q14 17 28 0z" fill={INK} />
          <path d="M104 52V16" fill="none" />
          <path d="M104 16l13 5-13 6z" fill="#ff5f57" />
        </>
      );
    case "worth-it":
      return (
        <>
          <Dots dy={-1} />
          <Nose />
          <path d="M51 75q12 12 24 0" fill="none" />
          <Star x={24} y={24} />
          <Star x={102} y={26} s={0.8} />
        </>
      );
    case "lost":
      return (
        <>
          <Dots dx={5} dy={-5} />
          <Nose y={65} />
          <path d="M53 79q5-5 10 0t10 0" fill="none" />
          <path d="M18 34q0-10 8-10t8 7q0 5-6 8-2 1-2 5M26 46v.5" fill="none" strokeWidth="3" />
        </>
      );
    case "line-too-long":
      return (
        <>
          <Dots dx={3} />
          <Nose />
          <ellipse cx="63" cy="80" rx="5" ry="6" fill={INK} />
          <path d="M104 38q7 9 2 14-6 2-6-4z" fill="#8cc8ff" />
        </>
      );
    case "suspicious":
      return (
        <>
          <Dots dx={5} dy={2} />
          <path d="M40 45l20 5M70 50l20-5" fill="none" />
          <Nose />
          <path d="M54 78h18" fill="none" />
        </>
      );
    default:
      return (
        <>
          <g className="a1-pet-gaze"><Dots /><Nose /></g>
          <path d="M55 77q8 5 16-1" fill="none" />
        </>
      );
  }
}

export function Mascot({ mood = "idle", size = 48 }: { mood?: Mood; size?: number }) {
  return (
    <svg
      className={`a1-pet is-${mood}`}
      width={size}
      height={Math.round(size * 0.94)}
      viewBox="0 0 120 112"
      role="img"
      aria-label={`${LABEL[mood]} (placeholder drawing)`}
    >
      <g className="a1-pet-body" stroke={INK} strokeWidth={size < 60 ? 4.6 : 3.4} strokeLinecap="round" strokeLinejoin="round">
        <path d={FEET} fill="none" />
        <path d={BLOB} fill="#fff" />
        <Pose mood={mood} />
      </g>
    </svg>
  );
}

/** The small head for the header bar: no feet, no motion. */
export function MascotIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="8 8 104 104" aria-hidden className="a1-pet-icon">
      <g stroke={INK} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={BLOB} fill="#fff" />
        <circle cx="50" cy="56" r="5.5" fill={INK} stroke="none" />
        <circle cx="76" cy="54" r="5.5" fill={INK} stroke="none" />
        <ellipse cx="63" cy="68" rx="8" ry="5.6" fill={NOSE} stroke="none" />
      </g>
    </svg>
  );
}
