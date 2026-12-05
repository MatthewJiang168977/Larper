// PLACEHOLDER drawings, to be replaced by hand-drawn doodles. Larper's mascot is a lumpy
// blob with three hairs, odd eyes and a pink nose, in a deliberately bad single line.
// Every face here is new: no meme, cartoon character or streamer emote.

export type Mood = "idle" | "look" | "made-it" | "worth-it" | "closed" | "lost" | "line-too-long" | "suspicious";

const SKIN = "#fffdf6";
const NOSE = "#ff8fae";
const INK = "#161214";

const LABEL: Record<Mood, string> = {
  idle: "larper's blob",
  look: "larper's blob, looking at today's quest",
  "made-it": "made it",
  "worth-it": "worth it",
  closed: "closed",
  lost: "lost",
  "line-too-long": "line too long",
  suspicious: "suspicious",
};

// The body outline per pose. Wobbles and the overshooting ends are on purpose.
const BLOB = "M22 83C9 70 12 49 18 36C25 17 44 11 59 15C77 19 85 33 83 49C82 60 91 72 80 83C70 92 55 85 46 88C37 91 29 90 20 81";
const FLAT = "M6 86C4 77 18 74 27 72C37 68 48 70 58 69C74 68 95 76 95 84C94 92 76 89 63 91C45 93 25 91 12 90C8 89 6 88 8 84";
const TALL = "M31 94C26 74 33 58 31 42C29 24 33 6 50 5C66 4 71 19 69 34C67 52 74 74 70 93C58 97 44 92 30 95";

function Eye({ x, y, r, px = 0, py = 0 }: { x: number; y: number; r: number; px?: number; py?: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="#fff" />
      <circle cx={x + px} cy={y + py} r={r * 0.42} fill={INK} stroke="none" />
    </>
  );
}
const Nose = ({ x, y, rx = 8 }: { x: number; y: number; rx?: number }) => (
  <ellipse cx={x} cy={y} rx={rx} ry={rx * 0.68} fill={NOSE} transform={`rotate(-9 ${x} ${y})`} />
);
const Hairs = ({ x, y }: { x: number; y: number }) => <path fill="none" d={`M${x} ${y}q-6-9-3-12M${x + 4} ${y}q0-10 4-13M${x + 8} ${y + 1}q8-5 11-3`} />;

function Pose({ mood }: { mood: Mood }) {
  switch (mood) {
    case "closed":
      return (
        <>
          <path d={FLAT} fill={SKIN} />
          <Hairs x={44} y={70} />
          <path fill="none" d="M24 80q6 4 12 0M60 79q6 5 12 1M42 87q7-3 13 1" />
          <Nose x={49} y={80} />
          <path fill="none" d="M2 95q30-3 52 0t45-2" />
          <path className="a1-pet-z" fill="none" d="M66 38h13l-13 14h14M84 20h9l-9 10h10" />
        </>
      );
    case "line-too-long":
      return (
        <>
          <path d={TALL} fill={SKIN} />
          <Hairs x={45} y={6} />
          <Eye x={42} y={24} r={7} py={2} />
          <Eye x={60} y={26} r={5.5} py={1.5} />
          <path fill="none" d="M34 20q8-3 16 1M54 22q6-2 12 1M41 49q10-4 20 1" />
          <Nose x={52} y={37} />
          <path fill="#8fd0ff" d="M76 30q9 12 3 17q-8 2-7-6z" />
        </>
      );
    case "made-it":
      return (
        <>
          <path fill="none" d="M19 50Q4 40 8 22M80 47q17-10 12-29" />
          <path d={BLOB} fill={SKIN} />
          <Hairs x={46} y={15} />
          <path fill="none" d="M27 40q8-13 16-1M59 38q7-11 14 1" />
          <path fill="#7a1f2e" d="M31 61q20 6 42-2q-4 24-23 23q-15-1-19-21" />
          <path fill={NOSE} d="M42 79q8-10 18-2q-8 7-18 2" />
          <Nose x={53} y={50} />
        </>
      );
    case "worth-it":
      return (
        <>
          <path d={BLOB} fill={SKIN} />
          <Hairs x={46} y={15} />
          <path fill="#ffd12e" d="M33 24l5 11l12 2l-10 6l1 12l-8-9l-12 4l6-10l-7-9l11 2zM67 29l3 8l9 1l-7 5l2 9l-7-6l-8 4l3-9l-5-6h8z" />
          <path fill="none" d="M34 70q16 13 36-3" />
          <path fill={NOSE} d="M55 76q2 14 10 10q5-3 0-14" />
          <Nose x={52} y={58} />
          <path fill="#9fd8ff" d="M69 68q7 9 2 12q-6 1-2-12" />
        </>
      );
    case "lost":
      return (
        <>
          <path d={BLOB} fill={SKIN} />
          <Hairs x={40} y={16} />
          <path fill="none" d="M36 40q3-4 6 0q1 8-8 7q-8-3-4-11q7-9 16-1q6 10-2 17" />
          <Eye x={67} y={41} r={6} px={2} py={-2} />
          <path fill="none" d="M34 72q6-7 12 0t12-1t12 0" />
          <Nose x={53} y={57} />
          <path fill="none" d="M83 14q2-10 10-7q7 4 0 10q-5 3-4 8" />
          <circle cx="89" cy="33" r="2.4" fill={INK} />
        </>
      );
    case "suspicious":
      return (
        <>
          <path d={BLOB} fill={SKIN} />
          <Hairs x={46} y={15} />
          <path fill="#fff" d="M25 44q10-4 21 0q-9 10-21 0M57 42q9-3 18 0q-8 8-18 0" />
          <circle cx="40" cy="46" r="3" fill={INK} stroke="none" />
          <circle cx="70" cy="44" r="2.8" fill={INK} stroke="none" />
          <path fill="none" d="M22 36l26 6M55 36q10-8 22-5M38 71q14-2 30-1" />
          <Nose x={51} y={58} rx={9} />
        </>
      );
    default:
      return (
        <>
          <path d={BLOB} fill={SKIN} />
          <Hairs x={46} y={15} />
          <g className="a1-pet-gaze">
            <g className="a1-pet-eyes">
              <Eye x={37} y={41} r={10} px={1} py={1} />
              <Eye x={65} y={39} r={6.5} px={0.5} />
            </g>
          </g>
          <path fill="none" d="M40 70q9 6 17 1q5-3 10 1" />
          <Nose x={52} y={57} />
        </>
      );
  }
}

export function Mascot({ mood = "idle", size = 48 }: { mood?: Mood; size?: number }) {
  return (
    <svg
      className={`a1-pet is-${mood}`}
      width={size}
      height={size}
      viewBox="-2 -2 104 104"
      role="img"
      aria-label={`${LABEL[mood]} (placeholder drawing)`}
    >
      <g className="a1-pet-body" stroke={INK} strokeWidth={size < 44 ? 5 : 3.6} strokeLinecap="round" strokeLinejoin="round">
        <Pose mood={mood} />
      </g>
    </svg>
  );
}
