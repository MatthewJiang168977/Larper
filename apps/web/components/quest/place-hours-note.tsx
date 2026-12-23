import type { OpenConfirmations, PlaceHours, PlaceView } from "@/lib/api";
import { type KnownHours, readHours } from "@/lib/hours";
import { telUrl } from "@/lib/web-url";
import { confirmedBy, hoursWords, STALE, UNVERIFIED } from "./hours-words";

const LINK = "hit-target larper-place-hours-link";

/**
 * What we know about when a place is open, as plain text and links (no live region:
 * it's reference, not news). `now` is injected for tests. This only mounts on the client,
 * after the quest has loaded, so the relative times below never meet a server render.
 */
export function PlaceHoursNote({
  hours = { status: "unverified" },
  openConfirmations,
  phone,
  now = new Date(),
}: {
  hours?: PlaceHours;
  openConfirmations?: OpenConfirmations | null;
  phone: PlaceView["phone"];
  now?: Date;
}) {
  const safe = readHours(hours);
  const confirmed = confirmedBy(openConfirmations);
  return (
    <div className="larper-place-hours mt-4 space-y-1 text-sm" data-testid="place-hours">
      {safe.status === "known" ? <Known hours={safe} now={now} /> : <Unverified phone={phone} />}
      {confirmed && <p>{confirmed}</p>}
    </div>
  );
}

function Unverified({ phone }: Pick<PlaceView, "phone">) {
  const tel = telUrl(phone);
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <p>{UNVERIFIED}</p>
      {tel && (
        <a className={LINK} href={tel}>
          {phone}
        </a>
      )}
    </div>
  );
}

function Known({ hours, now }: { hours: KnownHours; now: Date }) {
  const w = hoursWords(hours, now);
  return (
    <>
      <p>{w.now}</p>
      {w.today && <p>{w.closedToday ? w.today : `today: ${w.today}`}</p>}
      {w.services.map((s) => <p key={s.kind}>{s.kind}: {s.text}</p>)}
      <p>
        {w.source.from}
        {w.source.href ? (
          <a className={LINK} href={w.source.href} target="_blank" rel="noreferrer">{w.source.label}</a>
        ) : (
          w.source.label
        )}
        {w.source.age && ` · ${w.source.age}`}
        {w.stale && ` · ${STALE}`}
      </p>
    </>
  );
}
