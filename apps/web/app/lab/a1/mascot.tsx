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
  | "suspicious"
  // the roaming pet's own faces
  | "happy"
  | "held"
  | "dizzy"
  | "angry"
  | "cry"
  | "ko"
  | "cool"
  | "fine";

const NOSE = "#f4a3b5";
const INK = "#111";
const GOLD = "#ffc23d";
const TEAR = "#8cc8ff";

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
  happy: "larper's blob, pleased",
  held: "larper's blob, picked up",
  dizzy: "larper's blob, dizzy",
  angry: "larper's blob, fed up",
  cry: "larper's blob, crying",
  ko: "larper's blob, fainted",
  cool: "larper's blob in sunglasses",
  fine: "larper's blob, fine",
};

// The canvas blob, and its feet (two paths, so it can walk).
const BLOB = "M22 78C12 46 34 14 62 16C92 18 108 48 100 80C96 98 72 104 58 102C40 104 26 96 22 78Z";
const FOOT_L = "M40 92q-6 10-2 14";
const FOOT_R = "M78 94q6 9 2 13";

/** A two-turn spiral, for dizzy eyes. */
function spiral(cx: number, cy: number) {
  let d = "";
  for (let i = 0; i <= 26; i++) {
    const t = i * 0.5;
    const r = 0.4 + t * 0.5;
    d += `${i ? "L" : "M"}${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)}`;
  }
  return d;
}
const SPIRAL_L = spiral(50, 54);
const SPIRAL_R = spiral(76, 52);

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
    case "happy":
      return (
        <>
          <path d="M44 56q6-8 12 0M70 54q6-8 12 0" fill="none" />
          <Nose />
          <path d="M51 73q12 13 24 0" fill="none" />
          <ellipse cx="40" cy="67" rx="6" ry="3.4" fill={NOSE} stroke="none" opacity="0.9" />
          <ellipse cx="86" cy="65" rx="6" ry="3.4" fill={NOSE} stroke="none" opacity="0.9" />
        </>
      );
    case "held":
      return (
        <>
          <circle cx="50" cy="50" r="5.6" fill={INK} stroke="none" />
          <circle cx="76" cy="48" r="5.6" fill={INK} stroke="none" />
          <Nose y={64} />
          <ellipse cx="63" cy="80" rx="4.2" ry="5.4" fill={INK} />
          <path d="M102 34q8 9 2 15-7 2-6-5z" fill={TEAR} />
        </>
      );
    case "dizzy":
      return (
        <>
          <path className="a1-pet-spiral" d={SPIRAL_L} fill="none" strokeWidth="2.4" />
          <path className="a1-pet-spiral" d={SPIRAL_R} fill="none" strokeWidth="2.4" />
          <Nose y={67} />
          <path d="M51 80q4-5 8 0t8 0t8 0" fill="none" />
        </>
      );
    case "angry":
      return (
        <>
          <Dots dy={3} />
          <path d="M39 43l18 8M87 41l-18 8" fill="none" strokeWidth="4" />
          <Nose />
          <path d="M51 76h24v8H51z" fill="#fff" />
          <path d="M51 80h24M59 76v8M67 76v8" fill="none" strokeWidth="2" />
          <ellipse cx="38" cy="68" rx="6" ry="3.6" fill="#ff8a7a" stroke="none" opacity="0.8" />
          <ellipse cx="88" cy="66" rx="6" ry="3.6" fill="#ff8a7a" stroke="none" opacity="0.8" />
          <g className="a1-pet-steam" fill="#fff" strokeWidth="2.4">
            <path d="M14 30a6 6 0 0 1 10-6a5 5 0 0 1 8 5a5 5 0 0 1-4 9h-11a5 5 0 0 1-3-8z" />
            <path d="M98 22a5 5 0 0 1 8-5a4 4 0 0 1 7 4a4 4 0 0 1-3 7h-9a4 4 0 0 1-3-6z" />
          </g>
        </>
      );
    case "cry":
      return (
        <>
          <path d="M42 51l10 4-10 4M84 49l-10 4 10 4" fill="none" />
          <Nose y={67} />
          <path d="M53 84q4-9 10-3q6-6 10 3z" fill={INK} />
          <path className="a1-pet-tear" d="M45 62q-4 8 0 11q4-3 0-11z" fill={TEAR} strokeWidth="2" />
          <path className="a1-pet-tear is-late" d="M82 60q-4 8 0 11q4-3 0-11z" fill={TEAR} strokeWidth="2" />
        </>
      );
    case "ko":
      return (
        <>
          <path d="M45 49l10 10M55 49l-10 10M71 47l10 10M81 47l-10 10" fill="none" />
          <Nose />
          <path d="M54 78q9-4 18 0" fill="none" />
          <path d="M64 79q0 9 5 8q4-1 1-8" fill={NOSE} strokeWidth="2.4" />
        </>
      );
    case "cool":
      return (
        <>
          <path d="M36 47h56v3c0 9-6 13-12 13s-10-5-11-10h-8c-1 5-5 10-11 10s-14-4-14-13z" fill={INK} />
          <path d="M44 51l5-3M72 50l5-3" fill="none" stroke="#fff" strokeWidth="2" />
          <Nose y={69} />
          <path d="M56 80q9 3 17-4" fill="none" />
        </>
      );
    case "fine":
      return (
        <>
          <Dots />
          <Nose />
          <path d="M54 77q9 6 18-1" fill="none" />
          <path d="M103 36q7 9 2 14-6 2-6-4z" fill={TEAR} />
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

/** `label={null}` hides the drawing from screen readers when its parent already names it. */
export function Mascot({ mood = "idle", size = 48, label }: { mood?: Mood; size?: number; label?: string | null }) {
  const name = label === null ? undefined : (label ?? `${LABEL[mood]} (placeholder drawing)`);
  return (
    <svg
      className={`a1-pet is-${mood}`}
      width={size}
      height={Math.round(size * 0.94)}
      viewBox="0 0 120 112"
      role={name ? "img" : undefined}
      aria-label={name}
      aria-hidden={name ? undefined : true}
    >
      <g stroke={INK} strokeWidth={size < 60 ? 4.6 : 3.4} strokeLinecap="round" strokeLinejoin="round">
        <path className="a1-pet-foot is-l" d={FOOT_L} fill="none" />
        <path className="a1-pet-foot is-r" d={FOOT_R} fill="none" />
        <g className="a1-pet-body">
          <path d={BLOB} fill="#fff" />
          <Pose mood={mood} />
        </g>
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
