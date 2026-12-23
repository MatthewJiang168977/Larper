"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { placeTypeOf } from "@/components/quest/place-types";
import { POSTER_LINES } from "@/components/quest/poster-lines";
import { questFacts } from "@/components/quest/quest-facts";
import { type QuestScreenModel, SKIP_REASONS } from "@/components/quest/use-quest-screen";
import { humanize } from "@/components/quest/why-lines";
import type { PlaceView, QuestView } from "@/lib/api";
import { formatDistance } from "@/lib/format";
import { estimateWalk } from "@/lib/walk";
import { fit, type Mood, stickerFor } from "./art";
import gingham from "./art/gingham.webp";
import plaid from "./art/plaid.webp";
import { Dock } from "./dock";
import { Mascot } from "./mascot";
import "./fonts.css";
import "./tokens.css";
import "./quest-screen.css";

const QuestMap = dynamic(() => import("@/components/map/larper-os-quest-map"), { ssr: false });

type Side = "card" | "map";

/** True once `ready` has painted and the browser has nothing better to do. */
function useIdleAfter(ready: boolean) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!ready || idle) return;
    if (!window.requestIdleCallback) {
      const t = setTimeout(() => setIdle(true), 500); // Safari
      return () => clearTimeout(t);
    }
    const id = window.requestIdleCallback(() => setIdle(true), { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }, [ready, idle]);
  return idle;
}

/** The map's distances are from a spot we picked, not from the person. */
const standsIn = ({ loc, demo }: QuestScreenModel) => loc?.source === "demo" && !demo;

/** Scrapbook's quest screen (#192). What it shows and does is useQuestScreen's. */
export function ScrapbookQuestScreen({ screen, previewControls }: { screen: QuestScreenModel; previewControls?: React.ReactNode }) {
  const { shown, quest, loc } = screen;
  // The card before you accept, the map after. The other is a tap away, until the quest moves on.
  const stage = quest ? `${quest.id} ${quest.status}` : "";
  const [turned, setTurned] = useState<{ stage: string; side: Side } | null>(null);
  const onQuest = shown.kind === "quest";
  const side: Side = !onQuest || !quest ? "card" : turned?.stage === stage ? turned.side : quest.status === "accepted" ? "map" : "card";
  const turn = (to: Side) => setTurned({ stage, side: to });
  const [controls, setControls] = useState<HTMLDivElement | null>(null);
  // The map gets ready behind the card, after it, so turning to it shows it at once.
  const idle = useIdleAfter(screen.showMap && onQuest);

  if (shown.kind === "onboarding") {
    return (
      <Frame side="card">
        <Page mood="smug" says="hi. you're new.">
          <section className="sb-card sb-state">
            <h1>First, what are you into?</h1>
            <p>Swipe through a few vibes so the quests fit you.</p>
            <div className="sb-actions"><Link href="/onboarding" className="sb-button" data-main>set your vibes</Link></div>
          </section>
        </Page>
      </Frame>
    );
  }

  return (
    <Frame side={side} previewControls={previewControls} onHome={() => turn("card")}>
      {!onQuest && (
        <Page mood="sleepy" says="hang on.">
          <section key={shown.kind} className="sb-card sb-state" role={shown.role}>
            <h1>{shown.label}</h1>
            {shown.body && <p>{shown.body}</p>}
            {shown.action && (
              <div className="sb-actions">
                <button className="sb-button" data-main onClick={shown.action.onClick} disabled={shown.action.disabled}>{shown.action.text}</button>
              </div>
            )}
          </section>
        </Page>
      )}
      {onQuest && quest && (side === "card"
        ? <QuestPage key={stage} screen={screen} quest={quest} onMap={() => turn("map")} />
        : <MapSheet screen={screen} quest={quest} onCard={() => turn("card")} />)}
      {loc && screen.showMap && (idle || side === "map") && (
        <div className="sb-map" inert={side !== "map"}>
          <div ref={setControls} className="sb-map-controls" />
          <QuestMap me={loc} quest={quest} deck={screen.deck} selectedId={screen.selectedId} onSelect={screen.select} bottomInset={260} controlsHost={controls} />
        </div>
      )}
    </Frame>
  );
}

function Frame({ side, children, previewControls, onHome }: {
  side: Side;
  children: React.ReactNode;
  previewControls?: React.ReactNode;
  onHome?: () => void;
}) {
  return (
    <main className="scrapbook sb-quest" data-side={side}>
      <header className="sb-top">
        <Mascot mood="mark" width={32} height={30} />
        <b>larper</b>
      </header>
      {previewControls && <div className="sb-preview">{previewControls}</div>}
      {children}
      <Dock at="quest" onHere={onHome} />
    </main>
  );
}

/** Denim, two scraps of cloth, the blob with something to say, and a card. */
function Page({ mood, says, children }: { mood: Mood; says: string; children: React.ReactNode }) {
  return (
    <div className="sb-page sb-cloth">
      {/* eslint-disable @next/next/no-img-element -- already baked small */}
      <img className="sb-scrap sb-gingham" src={gingham.src} width={170} height={236} alt="" />
      <img className="sb-scrap sb-plaid" src={plaid.src} width={190} height={226} alt="" />
      {/* eslint-enable @next/next/no-img-element */}
      <div className="sb-scroll">
        <div className="sb-hi">
          <Mascot mood={mood} width={88} height={84} />
          <p className="sb-say" role="status">{says}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

function QuestPage({ screen, quest, onMap }: { screen: QuestScreenModel; quest: QuestView; onMap: () => void }) {
  const { place } = quest;
  // "not today" only asks. Nothing is sent until there's a reason.
  const [asking, setAsking] = useState(false);
  const notToday = useRef<HTMLButtonElement>(null);
  const firstReason = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (asking) firstReason.current?.focus({ preventScroll: true });
    else if (asked.current) notToday.current?.focus({ preventScroll: true });
    asked.current = asking;
  }, [asking]);

  return (
    <Page mood={asking ? "no" : "smug"} says={asking ? "fine." : "ok this one's good. trust me"}>
      <section className="sb-card" aria-label="Quest details" data-asking={asking || undefined}>
        <div className="sb-body">
          <h1 className="sb-name">{place.name}</h1>
          <p className="sb-sub">{humanize(place.category)}</p>
          {asking ? (
            <div className="sb-why">
              <h2 id="why-not">why not?</h2>
              <ul aria-labelledby="why-not">
                {SKIP_REASONS.map(({ reason, label }, i) => (
                  <li key={reason}>
                    <button ref={i === 0 ? firstReason : undefined} disabled={screen.busy} onClick={() => void screen.setAsideBecause(reason)}>{label}</button>
                  </li>
                ))}
              </ul>
              <button className="sb-back" onClick={() => setAsking(false)}>wait, show me again</button>
            </div>
          ) : (
            <>
              <Facts place={place} screen={screen} />
              {quest.status === "offered" && (
                <div className="sb-actions">
                  <button ref={notToday} className="sb-button" disabled={screen.busy} onClick={() => setAsking(true)}>not today</button>
                  <button className="sb-button" data-main disabled={screen.busy} onClick={() => void screen.act("accept")}>accept quest</button>
                </div>
              )}
            </>
          )}
        </div>
        <Poster place={place} />
      </section>
      <p className="sb-under"><button onClick={onMap}>see it on the map</button></p>
    </Page>
  );
}

function Poster({ place }: { place: PlaceView }) {
  const type = placeTypeOf(place.tags);
  const art = stickerFor(type);
  return (
    <div className="sb-poster" data-type={type}>
      <svg className="sb-poster-bars" viewBox="0 0 362 196" preserveAspectRatio="none" aria-hidden="true">
        <path fill="var(--sb-mango-dark)" d="M232 24h140v15H232zM250 50h122v15H250zM232 76h140v15H232zM262 102h110v15H262zM240 128h132v15H240zM0 168h210v9H0zM0 182h180v14H0z" />
      </svg>
      <p className="sb-poster-line">{POSTER_LINES[type]}</p>
      <span className="sb-hero">
        {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
        <img src={art.src} alt="" {...fit(art, 160, 222)} />
      </span>
    </div>
  );
}

function Facts({ place, screen }: { place: PlaceView; screen: QuestScreenModel }) {
  const [now] = useState(() => new Date());
  const facts = questFacts(place, { from: screen.loc, standIn: standsIn(screen), now });
  return (
    <>
      {facts.rows.length > 0 && (
        <div className="sb-facts">
          <h2>quest facts</h2>
          <p>serves 1, or bring someone</p>
          <dl>{facts.rows.map(({ name, value }) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        </div>
      )}
      {facts.warning && <p className="sb-warning">{facts.warning}</p>}
    </>
  );
}

function MapSheet({ screen, quest, onCard }: { screen: QuestScreenModel; quest: QuestView; onCard: () => void }) {
  const { place, status } = quest;
  const walk = estimateWalk(screen.loc, place, place.distanceM);
  return (
    <section className="sb-sheet" aria-label="Quest details">
      <h1>{place.name}</h1>
      <p className="sb-sub">{standsIn(screen) ? humanize(place.category) : `${formatDistance(walk.distanceM)} · about ${walk.minutes} min walk, estimated`}</p>
      <div className="sb-actions">
        <button className="sb-button" onClick={onCard}>back to the card</button>
        {status === "offered" && <button className="sb-button" data-main disabled={screen.busy} onClick={() => void screen.act("accept")}>accept quest</button>}
        {status === "accepted" && <button className="sb-button" data-main disabled={screen.busy} onClick={() => void screen.act("complete")}>i&apos;m here</button>}
      </div>
    </section>
  );
}
