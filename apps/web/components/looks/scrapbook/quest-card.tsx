"use client";

import { useEffect, useRef, useState } from "react";
import { CopyQuestLink } from "@/components/quest/copy-quest-link";
import { STALE, UNVERIFIED } from "@/components/quest/hours-words";
import { placeTypeOf } from "@/components/quest/place-types";
import { POSTER_LINES } from "@/components/quest/poster-lines";
import { questFacts } from "@/components/quest/quest-facts";
import { type QuestScreenModel, SKIP_REASONS } from "@/components/quest/use-quest-screen";
import { humanize, whyLines } from "@/components/quest/why-lines";
import type { DeckItem, PlaceView, QuestView, SkipReason } from "@/lib/api";
import { formatDistance } from "@/lib/format";
import { readHours } from "@/lib/hours";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { estimateWalk } from "@/lib/walk";
import { directionsUrl, hoursSearchUrl, telUrl, webUrl } from "@/lib/web-url";
import { fit, stickerFor } from "./art";

/** Distances are from a spot we picked, not from the person. */
export const standsIn = ({ loc, demo }: QuestScreenModel) => loc?.source === "demo" && !demo;

/** "909 m · about 11 min walk", or null when it would be made up. */
export function distanceWords(screen: QuestScreenModel, place: PlaceView) {
  if (standsIn(screen)) return null;
  const walk = estimateWalk(screen.loc, place, place.distanceM);
  return `${formatDistance(walk.distanceM)} · about ${walk.minutes} min walk`;
}

interface Props {
  screen: QuestScreenModel;
  /** The quest, or the backup being looked at. */
  item: QuestView | DeckItem;
  asking: boolean;
  onAsk: (asking: boolean) => void;
  onReason: (reason: SkipReason) => void;
  /** Turn to the map; missing when it's already beside the card. */
  onMap?: () => void;
}

/**
 * The poster, the facts and the actions. As the facts scroll, the poster slides away to a thin
 * strip with the place's name under it. The name and the actions are always on screen.
 */
export function QuestCard({ screen, item, asking, onAsk, onReason, onMap }: Props) {
  const { place } = item;
  const quest = item === screen.quest ? screen.quest : null;
  const type = placeTypeOf(place.tags);
  const art = stickerFor(type);
  const no = useRef<HTMLButtonElement>(null);
  const whyNot = useRef<HTMLHeadingElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    // The question, not an answer: a focused answer looks already picked.
    if (asking) whyNot.current?.focus({ preventScroll: true });
    else if (asked.current) no.current?.focus({ preventScroll: true });
    asked.current = asking;
  }, [asking]);
  const scroller = useRef<HTMLDivElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const { moved, more } = useScrolled(scroller, moreButton);
  const reduce = useReducedMotion();

  return (
    <section className="sb-card" aria-label={quest ? "Quest details" : "Backup details"} data-asking={asking || undefined} data-backup={!quest || undefined} data-moved={moved || undefined}>
      <div className="sb-view">
        {/* Focusable so arrow keys can scroll it. */}
        <div ref={scroller} className="sb-scroller" tabIndex={0} role="group" aria-label="Place details">
          <div className="sb-scrolled">
            <div className="sb-title">
              <h1 className="sb-name" tabIndex={-1}>{place.name}</h1>
              <p className="sb-sub">
                <span>{humanize(place.category)}</span>
                {onMap && <button className="sb-link sb-map-link" onClick={onMap}>see it on the map</button>}
              </p>
            </div>
            {asking ? (
              <div className="sb-inside sb-why-not">
                <h2 ref={whyNot} id="why-not" tabIndex={-1}>why not?</h2>
                <ul aria-labelledby="why-not">
                  {SKIP_REASONS.map(({ reason, label }) => (
                    <li key={reason}>
                      <button disabled={screen.busy} onClick={() => onReason(reason)}>
                        {/* They got here by tapping "not today", so here it's the reason why. */}
                        {reason === "not_today" ? "busy" : label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="sb-inside">
                <Facts place={place} screen={screen} />
                <Why place={place} item={item} />
                <Links place={place} shareable={!!quest} />
                <Backups screen={screen} current={place.id} />
              </div>
            )}
            <PosterFrame type={type} line={POSTER_LINES[type]} />
          </div>
        </div>
        {more && !asking && (
          <button ref={moreButton} className="sb-more" onClick={() => scroller.current?.scrollBy({ top: scroller.current.clientHeight * 0.6, behavior: reduce ? "auto" : "smooth" })}>
            more <span aria-hidden="true">↓</span>
          </button>
        )}
      </div>
      <div className="sb-foot">
        {quest && <Note screen={screen} />}
        <div className="sb-actions">
          {asking ? (
            <button className="sb-button" data-wide onClick={() => onAsk(false)}>wait, show me again</button>
          ) : !quest ? (
            screen.quest && <button className="sb-button" data-wide onClick={() => screen.select(screen.quest!.place.id)}>back to today&apos;s quest</button>
          ) : (
            <QuestActions screen={screen} status={quest.status} noRef={no} onNo={() => onAsk(true)} />
          )}
        </div>
      </div>
      {/* Outside the part that scrolls, which would cut it off at the card's edge. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
      <span className="sb-hero"><img src={art.src} alt="" {...fit(art, 160, 222)} /></span>
    </section>
  );
}

/**
 * Whether it has been scrolled, and whether there's enough below to be worth saying so. The button
 * that says so takes a row from what scrolls, so that row doesn't count: it would keep itself there.
 */
function useScrolled(ref: React.RefObject<HTMLDivElement | null>, button: React.RefObject<HTMLButtonElement | null>) {
  const [state, setState] = useState({ moved: false, more: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const moved = el.scrollTop > 8;
      const more = !moved && el.scrollHeight - el.clientHeight - (button.current?.offsetHeight ?? 0) > 40;
      setState((s) => (s.moved === moved && s.more === more ? s : { moved, more }));
    };
    const ro = new ResizeObserver(read);
    ro.observe(el);
    ro.observe(el.firstElementChild!);
    el.addEventListener("scroll", read, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", read);
    };
  }, [ref, button]);
  return state;
}

/** Yes and no, for wherever the quest is up to. */
export function QuestActions({ screen, status, noRef, onNo }: {
  screen: QuestScreenModel;
  status?: QuestView["status"];
  noRef?: React.Ref<HTMLButtonElement>;
  onNo: () => void;
}) {
  if (status !== "offered" && status !== "accepted") return null;
  const offered = status === "offered";
  return (
    <>
      <button ref={noRef} className="sb-button" disabled={screen.busy} onClick={onNo}>{offered ? "not today" : "drop it"}</button>
      <button className="sb-button" data-main disabled={screen.busy} onClick={() => void screen.act(offered ? "accept" : "complete")}>
        {offered ? "accept quest" : "i'm here"}
      </button>
    </>
  );
}

export function PosterFrame({ type, line, children }: { type?: string; line: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="sb-poster" data-type={type}>
      <svg className="sb-poster-bars" viewBox="0 0 362 196" preserveAspectRatio="none" aria-hidden="true">
        <path d="M232 24h140v15H232zM250 50h122v15H250zM232 76h140v15H232zM262 102h110v15H262zM240 128h132v15H240zM0 168h210v9H0zM0 182h180v14H0z" />
      </svg>
      <div className="sb-poster-line">{line}</div>
      {children && <span className="sb-hero">{children}</span>}
    </div>
  );
}

function Facts({ place, screen }: { place: PlaceView; screen: QuestScreenModel }) {
  const [now] = useState(() => new Date());
  const { rows, warning, regular, source, stale, confirmed } = questFacts(place, { from: screen.loc, standIn: standsIn(screen), now });
  const tel = warning === UNVERIFIED ? telUrl(place.phone) : null;
  return (
    <>
      {rows.length > 0 && (
        <div className="sb-facts">
          <h2>quest facts</h2>
          <p>serves 1, or bring someone</p>
          <dl>{rows.map(({ name, value }) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        </div>
      )}
      <div className="sb-small">
        {warning && (
          <p className="sb-warning">
            {warning}. <Out href={hoursSearchUrl(place)}>check hours</Out>
            {tel && <> or <a className="sb-link" href={tel}>call {place.phone}</a></>}
          </p>
        )}
        {regular.map(({ name, value }) => <p key={name}>{name === "today" ? "usually today" : name}: {value}</p>)}
        {source && (
          <p>
            hours {source.from}
            {source.href ? <Out href={source.href}>{source.label}</Out> : source.label}
            {source.age && ` · ${source.age}`}
            {stale && ` · ${STALE}`}
          </p>
        )}
        {confirmed && <p>{confirmed}</p>}
      </div>
    </>
  );
}

function Why({ place, item }: { place: PlaceView; item: QuestView | DeckItem }) {
  const lines = whyLines(place, item.reasons);
  const tags = place.tags.slice(0, 6).map(humanize).join(" · ");
  if (!lines.length && !tags) return null;
  return (
    <div className="sb-why">
      {lines.length > 0 && (
        <>
          <h2>why this place</h2>
          <ul aria-label="Why this place">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
        </>
      )}
      {tags && <p className="sb-small"><span className="sr-only">Tags: </span>{tags}</p>}
    </div>
  );
}

function Links({ place, shareable }: { place: PlaceView; shareable: boolean }) {
  // Only web addresses go into an href (these strings come from the API).
  const website = webUrl(place.website);
  const instagram = webUrl(place.instagram);
  const known = readHours(place.hours).status === "known";
  const tel = known ? telUrl(place.phone) : null;
  return (
    <div className="sb-links">
      <Out href={directionsUrl(place)}>directions</Out>
      {website && <Out href={website}>website</Out>}
      {instagram && <Out href={instagram}>instagram</Out>}
      {tel && <a className="sb-link" href={tel}>call</a>}
      {/* Otherwise it's beside the warning, where it's needed. */}
      {known && <Out href={hoursSearchUrl(place)}>check hours</Out>}
      {shareable && <CopyQuestLink key={place.id} place={place} />}
    </div>
  );
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return <a className="sb-link" href={href} target="_blank" rel="noreferrer">{children}</a>;
}

/** The leads: what comes next if today's quest is skipped. */
function Backups({ screen, current }: { screen: QuestScreenModel; current: string }) {
  if (!screen.deck.length) return null;
  return (
    <nav className="sb-backups" aria-label="Backups nearby">
      <h2>backups nearby</h2>
      {/* No promise about what a skip brings: the next quest is often not number 1 (quests.service, pickQuest). */}
      <p className="sb-small">backups nearby, not today&apos;s quest.</p>
      <ol>
        {screen.deck.map(({ place }, i) => {
          const art = stickerFor(placeTypeOf(place.tags));
          return (
            <li key={place.id}>
              <button aria-pressed={place.id === current} onClick={() => screen.select(place.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
                <span className="sb-thumb"><img src={art.src} alt="" {...fit(art, 40, 44)} /></span>
                <span>
                  <b>{i + 1}. {place.name}</b>
                  <span className="sb-small">
                    {[humanize(place.category), !standsIn(screen) && formatDistance(estimateWalk(screen.loc, place, place.distanceM).distanceM)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** What just happened, right above the buttons that caused it. */
export function Note({ screen }: { screen: QuestScreenModel }) {
  const { fixing, checkIn, banner } = screen;
  if (fixing) return <p className="sb-note" role="status">getting a precise location…</p>;
  const note = checkIn
    ? { bad: checkIn.tone === "rejected", label: checkIn.label, text: checkIn.text, action: checkIn.action, dismiss: screen.dismissCheckIn }
    : banner && {
        bad: true, label: null, text: banner.text, dismiss: banner.dismiss,
        action: banner.retry ? { label: banner.label, onClick: banner.retry, pending: banner.pending } : undefined,
      };
  if (!note) return null;
  return (
    <div className="sb-note" role={note.bad ? "alert" : "status"} data-bad={note.bad || undefined}>
      <div>
        {note.label && <b>{note.label}</b>}
        <p>{note.text}</p>
        {note.action && (
          <button className="sb-link" onClick={note.action.onClick} disabled={note.action.pending}>
            {note.action.pending ? "checking…" : note.action.label}
          </button>
        )}
      </div>
      <button className="sb-x" aria-label="Dismiss" onClick={note.dismiss}>×</button>
    </div>
  );
}
