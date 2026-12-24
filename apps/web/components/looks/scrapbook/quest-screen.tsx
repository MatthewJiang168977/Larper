"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";
import { DEMO_REASONS } from "@/components/quest/demo-notice";
import type { MapPhase } from "@/components/map/map-daylight";
import type { QuestScreenModel, StateMessage } from "@/components/quest/use-quest-screen";
import { useProgress } from "@/components/quest/use-progress";
import { humanize } from "@/components/quest/why-lines";
import type { DeckItem, QuestView, SkipReason } from "@/lib/api";
import { fit, STATE_ART } from "./art";
import gingham from "./art/gingham.webp";
import plaid from "./art/plaid.webp";
import { BLOB_LINES, type BlobLine } from "./blob-lines";
import { Dock } from "./dock";
import { FinishedCard } from "./finished-card";
import { Mascot } from "./mascot";
import { Progress } from "./progress";
import { distanceWords, Note, PosterFrame, QuestActions, QuestCard, standsIn } from "./quest-card";
import "./fonts.css";
import "./tokens.css";
import "./quest-screen.css";

// The four files every quest screen shows, asked for with the page, not once its text is drawn.
const FONTS = [
  new URL("./fonts/dela-basic.woff2", import.meta.url),
  new URL("./fonts/daruma-blob.woff2", import.meta.url),
  new URL("./fonts/zen-500-basic.woff2", import.meta.url),
  new URL("./fonts/zen-700-basic.woff2", import.meta.url),
].map(String);

const QuestMap = dynamic(() => import("./quest-map"), { ssr: false });

/** Half a sticker below what the blob says over the map. */
const UNDER_BUBBLE = 152;
/** Room for the map's credit under the pins. quest-map.css puts the credit itself back down in it. */
const CREDIT = 24;

type Side = "card" | "map";

// Room for the card and the map side by side. quest-screen.css has the same width.
const WIDE = "(min-width: 900px)";
const onWide = (changed: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", changed);
  return () => m.removeEventListener("change", changed);
};
const useWide = () => useSyncExternalStore(onWide, () => window.matchMedia(WIDE).matches, () => false);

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

/** How much of the bottom of the map the sheet covers, which changes with what's in it. */
function useCovered(sheet: HTMLElement | null) {
  const [covered, setCovered] = useState(260);
  useEffect(() => {
    const screen = sheet?.offsetParent;
    if (!sheet || !screen) return;
    const measure = () => setCovered(Math.round(screen.getBoundingClientRect().bottom - sheet.getBoundingClientRect().top));
    const sizes = new ResizeObserver(measure);
    sizes.observe(sheet);
    sizes.observe(screen);
    return () => sizes.disconnect();
  }, [sheet]);
  return covered;
}

/** Scrapbook's quest screen (#192). What it shows and does is useQuestScreen's. */
export function ScrapbookQuestScreen({ screen, previewControls, mapPhase }: {
  screen: QuestScreenModel;
  previewControls?: React.ReactNode;
  /** The map's time of day, for the preview. Without it, the real one. */
  mapPhase?: MapPhase;
}) {
  for (const href of FONTS) preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  const { shown, quest, deck, selectedId, loc } = screen;
  const wide = useWide();
  // The card before you accept, the map after. The other is a tap away, until the quest moves on.
  const stage = quest ? `${quest.id} ${quest.status}` : "";
  const [turned, setTurned] = useState<{ stage: string; side: Side } | null>(null);
  // "why not?" is open for this stage. It only asks: nothing is sent until there's a reason.
  const [askingAt, setAskingAt] = useState<string | null>(null);
  /** The quest they said no to, for what the blob says next. */
  const [dropped, setDropped] = useState<string | null>(null);
  const [controls, setControls] = useState<HTMLDivElement | null>(null);
  // The map gets ready behind the card, after it, so turning to it shows it at once.
  const onQuest = shown.kind === "quest";
  const idle = useIdleAfter(screen.showMap && onQuest);
  const [mapOpened, setMapOpened] = useState(false);
  // The cloth's pictures wait for a quiet moment: loading and painting them would hold up the quest.
  const quiet = useIdleAfter(true);
  const progress = useProgress(screen);
  const [sheet, setSheet] = useState<HTMLElement | null>(null);
  const covered = useCovered(sheet);
  const main = useRef<HTMLElement>(null);

  const backup = deck.find((d) => d.place.id === selectedId && d.place.id !== quest?.place.id);
  const item = backup ?? quest ?? deck[0];
  const asking = askingAt === stage && !backup;
  const side: Side = wide || !onQuest || !item ? "card" : turned?.stage === stage ? turned.side : quest?.status === "accepted" ? "map" : "card";
  // Opened before it was ready: it stays, or going back to the card would start it over.
  if (side === "map" && !mapOpened) setMapOpened(true);
  // What they tapped often goes away with the card it was on. Then focus moves to the new card's
  // name, so a keyboard or screen reader carries on from there.
  const showing = `${stage} ${side} ${item?.place.id}`;
  const before = useRef(showing);
  useEffect(() => {
    if (before.current === showing) return;
    before.current = showing;
    if (document.activeElement === document.body) main.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [showing]);

  if (shown.kind === "onboarding") {
    return (
      <Frame side="card">
        <Page line="newHere" quiet={quiet}>
          <section className="sb-card" data-state="onboarding">
            <div className="sb-foot">
              <p>Swipe through a few vibes so the quests fit you.</p>
              <div className="sb-actions"><Link href="/onboarding" className="sb-button" data-main>set your vibes</Link></div>
            </div>
            <PosterFrame line={<h1>first, what are you into?</h1>}>
              {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
              <img src={STATE_ART.onboarding!.src} alt="" {...fit(STATE_ART.onboarding!, 160, 222)} />
            </PosterFrame>
          </section>
        </Page>
      </Frame>
    );
  }

  const turn = (to: Side) => setTurned({ stage, side: to });
  const ask = (on: boolean) => {
    setAskingAt(on ? stage : null);
    if (on) turn("card");
  };
  const giveReason = async (reason: SkipReason) => {
    if (quest && (await screen.setAsideBecause(reason))) setDropped(quest.id);
  };
  const line = lineFor(screen, { asking, backup: item !== quest, dropped, side });

  return (
    <Frame side={wide && onQuest ? "both" : side} waiting={shown.kind !== "quest" && shown.placeholder} previewControls={previewControls} onHome={() => turn("card")} ref={main}>
      {side === "card" ? (
        <Page line={line} quiet={quiet} notice={<Notices screen={screen} />}>
          {onQuest && item && item === quest && quest.status === "completed" ? (
            <FinishedCard key={quest.id} screen={screen} quest={quest} />
          ) : onQuest && item ? (
            <>
              <QuestCard key={item.place.id} screen={screen} item={item} asking={asking} onAsk={ask} onReason={(r) => void giveReason(r)} onMap={wide ? undefined : () => turn("map")} />
              {!wide && <p className="sb-under"><button onClick={() => turn("map")}>see it on the map</button></p>}
            </>
          ) : (
            shown.kind !== "quest" && <StateCard key={shown.kind} state={shown} />
          )}
        </Page>
      ) : (
        <>
          <Top notice={<Notices screen={screen} />} />
          {item && <MapSheet screen={screen} item={item} line={line} progress={progress} onCard={() => turn("card")} onNo={() => ask(true)} ref={setSheet} />}
        </>
      )}
      {loc && screen.showMap && (idle || mapOpened) && (
        <div className="sb-map" inert={side !== "map" && !wide}>
          <div ref={setControls} className="sb-map-controls" />
          <QuestMap me={loc} quest={quest} deck={deck} selectedId={selectedId} onSelect={screen.select} bottomInset={(wide ? 0 : covered) + CREDIT} topInset={wide ? 90 : UNDER_BUBBLE} controlsHost={controls} standIn={standsIn(screen)} phase={mapPhase} />
        </div>
      )}
    </Frame>
  );
}

/** What the blob has to say about all this. */
function lineFor({ shown, quest, checkIn, banner, fixing }: QuestScreenModel, { asking, backup, dropped, side }: {
  asking: boolean; backup: boolean; dropped: string | null; side: Side;
}): BlobLine {
  switch (shown.kind) {
    case "onboarding": return "newHere";
    case "locating": return "locating";
    case "loading": return "loading";
    case "me-error": case "today-error": return "failed";
    case "surveying": return "surveying";
    case "survey-overdue": return "surveySlow";
    case "outside-city": case "outside-demo": return "outside";
    case "empty": return dropped ? "noneLeft" : "empty";
  }
  if (fixing) return "checking";
  if (checkIn?.tone === "rejected") return "notThere";
  if (banner) return "failed";
  if (asking) return "whyNot";
  if (backup) return "backup";
  if (quest?.status === "completed") return "done";
  if (quest?.status === "accepted") return side === "map" ? "walking" : "accepted";
  return dropped && dropped !== quest?.id ? "another" : "offered";
}

function Frame({ side, waiting, children, previewControls, onHome, ref }: {
  side: Side | "both";
  /** A quest is probably coming: on a wide screen the card waits where the quest's will be. */
  waiting?: boolean;
  children: React.ReactNode;
  previewControls?: React.ReactNode;
  onHome?: () => void;
  ref?: React.Ref<HTMLElement>;
}) {
  return (
    <main ref={ref} className="scrapbook sb-quest" data-side={side} data-waiting={waiting || undefined}>
      {previewControls && <div className="sb-preview">{previewControls}</div>}
      {children}
      <Dock at="quest" onHere={onHome} wait={waiting} />
    </main>
  );
}

function Top({ notice }: { notice?: React.ReactNode }) {
  return (
    <header className="sb-top">
      <Mascot mood="mark" width={32} height={30} />
      <b>larper</b>
      {notice}
    </header>
  );
}

function Blob({ line }: { line: BlobLine }) {
  return <p className="sb-say" role="status">{BLOB_LINES[line][1]}</p>;
}

/** Denim, two scraps of cloth, the blob with something to say, and a card. */
function Page({ line, quiet, notice, children }: { line: BlobLine; quiet: boolean; notice?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="sb-page sb-cloth" data-cloudy={quiet || undefined}>
      {/* The card doesn't wait for these to be drawn. */}
      {/* eslint-disable @next/next/no-img-element -- already baked small */}
      {quiet && (
        <>
          <img className="sb-scrap sb-gingham" src={gingham.src} width={170} height={236} alt="" decoding="async" />
          <img className="sb-scrap sb-plaid" src={plaid.src} width={190} height={226} alt="" decoding="async" />
        </>
      )}
      {/* eslint-enable @next/next/no-img-element */}
      <div className="sb-column">
        <Top notice={notice} />
        <div className="sb-hi">
          <Mascot mood={BLOB_LINES[line][0]} width={88} height={84} />
          <Blob line={line} />
        </div>
        {children}
      </div>
    </div>
  );
}

/** Instead of a quest: what's going on, and what to do about it. */
function StateCard({ state }: { state: StateMessage }) {
  const art = STATE_ART[state.kind];
  return (
    <section className="sb-card" data-state={state.kind} data-waiting={state.placeholder || undefined} role={state.role}>
      {state.placeholder ? (
        <>
          <div className="sb-blank" aria-hidden="true"><i /><i /><i /><i /></div>
          <WarmType />
        </>
      ) : (
        <div className="sb-foot">
          {state.body && <p>{state.body}</p>}
          {state.action && (
            <div className="sb-actions">
              <button className="sb-button" data-main onClick={state.action.onClick} disabled={state.action.disabled}>{state.action.text}</button>
            </div>
          )}
        </div>
      )}
      <PosterFrame line={<h1>{state.label}</h1>}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
        {art && <img src={art.src} alt="" {...fit(art, 160, 222)} />}
      </PosterFrame>
    </section>
  );
}

// The first text in a style costs the browser a few milliseconds of setting up, more on a phone,
// and the quest's card has several. Each is drawn once out of sight while the quest is on its
// way, one at a time and only when nothing else is going on, so they don't hold up the first tap.
// These are the sizes in quest-screen.css; a missing one is only slower.
const TYPE = ["700 19px var(--sb-ui)", "500 15px var(--sb-ui)", "700 15px var(--sb-ui)", "400 21px var(--sb-big)", "500 13.5px var(--sb-ui)", "700 17px var(--sb-ui)", "400 18px var(--sb-big)"];
function WarmType() {
  const [ready, setReady] = useState(0);
  useEffect(() => {
    if (ready === TYPE.length || !window.requestIdleCallback) return; // Safari has none, and sets type up quickly
    const id = window.requestIdleCallback(() => setReady(ready + 1));
    return () => window.cancelIdleCallback(id);
  }, [ready]);
  return <div className="sb-warm" aria-hidden="true">{TYPE.slice(0, ready).map((font) => <span key={font} style={{ font }}>about 9 min</span>)}</div>;
}

function MapSheet({ screen, item, line, progress, onCard, onNo, ref }: {
  screen: QuestScreenModel;
  item: QuestView | DeckItem;
  line: BlobLine;
  progress: number | null;
  onCard: () => void;
  onNo: () => void;
  ref: React.Ref<HTMLElement>;
}) {
  const { place } = item;
  const quest = item === screen.quest ? screen.quest : null;
  return (
    <>
      <div className="sb-talk"><Blob line={line} /></div>
      <section ref={ref} className="sb-sheet" aria-label={quest ? "Quest details" : "Backup details"}>
        <h1 tabIndex={-1}>{place.name}</h1>
        <p className="sb-sub">
          <span>{distanceWords(screen, place) ?? humanize(place.category)}</span>
          <button className="sb-link" onClick={onCard}>back to the card</button>
        </p>
        {quest && progress !== null && <Progress share={progress} />}
        {quest && <Note screen={screen} />}
        <div className="sb-actions">
          {quest
            ? <QuestActions screen={screen} status={quest.status} onNo={onNo} />
            : screen.quest && <button className="sb-button" data-wide onClick={() => screen.select(screen.quest!.place.id)}>back to today&apos;s quest</button>}
        </div>
      </section>
    </>
  );
}

/** What's true for the whole screen, as a tag in its corner: the words are a tap away. */
function Notices({ screen }: { screen: QuestScreenModel }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { loc, demo } = screen;
  // With nothing else to show, the card says it.
  const survey = screen.shown.kind === "quest" ? screen.survey : null;
  const away = loc?.source === "demo" ? loc : null;
  if (!away && !survey) return loc?.note ? <p className="sb-tag">{loc.note}</p> : null;
  const spot = away?.spot ?? "Washington Square";
  const reason = away?.reason ?? "unavailable";
  return (
    <section className="sb-notice" aria-label={away ? "Map area" : "Mapping"}>
      <button className="sb-tag" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {away ? (demo ? `demo · ${spot}` : `showing ${spot}`) : survey!.overdue ? "still mapping" : "mapping nearby…"}
        <span aria-hidden="true">{open ? " ▴" : " ▾"}</span>
      </button>
      <div id={id} hidden={!open} className="sb-notice-more">
        {away && (
          <>
            <p><b>{demo ? `You're exploring ${spot}, the demo's home base.` : `You're exploring ${spot}, not your own neighborhood.`}</b> {DEMO_REASONS[reason]}</p>
            {reason !== "no-gps" && reason !== "outside" && (
              <button className="sb-link" disabled={screen.locating} onClick={screen.retryLocation}>{screen.locating ? "looking…" : "use my location"}</button>
            )}
          </>
        )}
        {survey && <p>{survey.overdue ? "Still surveying" : "Surveying the area…"} mapping {survey.count} new {survey.count === 1 ? "district" : "districts"}</p>}
      </div>
    </section>
  );
}
