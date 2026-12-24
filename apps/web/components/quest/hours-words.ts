import type { ConfirmationRecency, HoursSource } from "@/lib/api";
import { ageDays, formatAge, formatClock, formatSpans } from "@/lib/format";
import { type KnownHours, readConfirmations } from "@/lib/hours";
import { webUrl } from "@/lib/web-url";

// What every look says about a place's hours. A look decides where the words go, never what
// they are: hours we aren't sure of must not come out sounding sure.

export const UNVERIFIED = "hours unverified, check before you go";
export const MAY_DIFFER = "hours may differ today, check before you go";
export const STALE = "may be out of date";
/** Older than this, the hours get the STALE note. */
export const STALE_DAYS = 180;

const OSM_COPYRIGHT = "https://www.openstreetmap.org/copyright";

const SOURCES: Record<HoursSource, string> = {
  osm: "OpenStreetMap",
  website: "the venue's website",
  nyc_open_data: "NYC Open Data",
  alltheplaces: "AllThePlaces",
  manual: "checked by Larper",
  "hand-verified": "checked by Larper",
};

const RECENCY: Record<ConfirmationRecency, string> = {
  this_week: "this week",
  this_month: "this month",
  a_while_ago: "a while ago",
};

/** "confirmed open by 5 people, most recently this week", or null when too few have. */
export function confirmedBy(raw: unknown): string | null {
  const c = readConfirmations(raw);
  return c && `confirmed open by ${c.count} people, most recently ${RECENCY[c.last]}`;
}

export function hoursWords(hours: KnownHours, now: Date) {
  const { state, nextChange } = hours;
  // Tomorrow's change says so: "opens tomorrow 9 am", never a bare clock that reads as today.
  const clock = nextChange && formatClock(nextChange.at);
  const at = clock && nextChange?.day === "tomorrow" ? `tomorrow ${clock}` : clock;
  const spans = formatSpans(hours.today);
  const closedToday = !spans && hours.today.length === 0 && state === "closed";
  const days = hours.fetchedAt ? ageDays(hours.fetchedAt, now) : null;
  const age = hours.fetchedAt ? formatAge(hours.fetchedAt, now) : null;
  const manual = hours.source === "manual" || hours.source === "hand-verified";
  const label = Object.hasOwn(SOURCES, hours.source) ? SOURCES[hours.source] : null;
  // OpenStreetMap's licence asks for the credit to link to its copyright page (or the
  // object); the venue's website links to the page the hours came from.
  const href = hours.source === "osm" ? (webUrl(hours.sourceUrl) ?? OSM_COPYRIGHT) : hours.source === "website" ? webUrl(hours.sourceUrl) : null;
  return {
    state,
    /** Whether it's open right now, in words. */
    now:
      state === "open"
        ? `open now${at && nextChange?.to === "closed" ? ` · closes ${at}` : ""}`
        : state === "closed"
          ? `closed now${at && nextChange?.to === "open" ? ` · opens ${at}` : ""}`
          : MAY_DIFFER,
    /** Today's regular hours, or "closed today"; null when there are none to show. */
    today: spans || (closedToday ? "closed today" : null),
    closedToday,
    /** `now` says when it closes. */
    closes: state === "open" && !!at && nextChange?.to === "closed",
    services: hours.services.flatMap((s) => {
      const text = formatSpans(s.today) || (s.today.length === 0 && s.state === "closed" ? "closed today" : null);
      return text ? [{ kind: s.kind, text }] : [];
    }),
    /** Where they came from: `from` goes before `label`, which links to `href` when there is one. */
    source: {
      from: label && !manual ? "from " : "",
      label,
      href: label ? href : null,
      age: age && `${manual && label ? "" : "checked "}${age}`,
    },
    stale: days !== null && days > STALE_DAYS,
  };
}
