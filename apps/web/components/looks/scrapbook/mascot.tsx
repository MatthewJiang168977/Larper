import { BLOB, fit, type Mood } from "./art";

/** The blob, in its scarf. With a label it's a picture with a name; without, decoration. */
export function Mascot({ mood, width, height, label = "" }: { mood: Mood; width: number; height: number; label?: string }) {
  const art = BLOB[mood];
  return (
    <span className="sb-mascot" style={{ width, height }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
      <img src={art.src} alt={label} {...fit(art, width, height)} draggable={false} />
    </span>
  );
}
