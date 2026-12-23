import type { PlaceView } from "@/lib/api";
import { formatDistance } from "@/lib/format";
import { readHours } from "@/lib/hours";
import { estimateWalk, type LatLng } from "@/lib/walk";
import { confirmedBy, hoursWords, MAY_DIFFER, STALE, UNVERIFIED } from "./hours-words";
import { humanize } from "./why-lines";

export interface Fact {
  name: "walk" | "kind" | "hours" | "today" | "kitchen" | "bar";
  value: string;
}

/**
 * The "quest facts" label (docs/plans/real-screens.md): only what we have. A fact we don't
 * know has no row, and hours we aren't sure of are a `warning` under the label, never a row.
 */
export function questFacts(
  place: PlaceView,
  { from, standIn, now }: {
    from: LatLng | null;
    /** `from` is a spot we picked, not where they are: a distance from it would be made up. */
    standIn: boolean;
    now: Date;
  },
) {
  const rows: Fact[] = [];
  const walk = standIn ? null : estimateWalk(from, place, place.distanceM);
  if (walk) rows.push({ name: "walk", value: `about ${walk.minutes} min · ${formatDistance(walk.distanceM)}, estimated` });
  if (place.category) rows.push({ name: "kind", value: humanize(place.category) });

  const hours = readHours(place.hours);
  const words = hours.status === "known" ? hoursWords(hours, now) : null;
  const sure = words !== null && words.state !== "unknown";
  if (words) {
    const regular: Fact[] = [
      ...(words.today ? [{ name: "today" as const, value: words.today }] : []),
      ...words.services.map((s) => ({ name: s.kind, value: s.text })),
    ];
    if (sure) rows.push({ name: "hours", value: words.stale ? `${words.now} · ${STALE}` : words.now }, ...regular);
    return {
      rows,
      warning: sure ? null : MAY_DIFFER,
      /** The regular hours, for under the warning when today's are in doubt. */
      regular: sure ? [] : regular,
      source: words.source,
      confirmed: confirmedBy(place.openConfirmations),
    };
  }
  return { rows, warning: UNVERIFIED, regular: [], source: null, confirmed: confirmedBy(place.openConfirmations) };
}
