const WAVE = `M12 11q12-7 25 0${"t25 0".repeat(11)}`;
const FROM = 12;
const LENGTH = 300;

/** #192's wavy line: how much of the way they've come since accepting. */
export function Progress({ share }: { share: number }) {
  const x = share * LENGTH;
  // The same wave as the line, near enough for the dot to ride it.
  const y = -3.5 * Math.sin((x / 25) * Math.PI);
  return (
    <svg className="sb-progress" viewBox="0 0 326 22" role="img" aria-label={`${Math.round(share * 100)}% of the way since you accepted`}>
      <path d={WAVE} fill="none" stroke="#8fb1d8" strokeWidth="4" strokeLinecap="round" />
      <path d={WAVE} fill="none" stroke="var(--sb-cherry)" strokeWidth="4" strokeLinecap="round" pathLength={100} strokeDasharray={`${share * 100} 100`} opacity={share > 0 ? 1 : 0} />
      <circle cx={FROM} cy="11" r="8" fill="var(--sb-cherry)" stroke="#fff" strokeWidth="2.5" style={{ transform: `translate(${x}px, ${y}px)` }} />
    </svg>
  );
}
