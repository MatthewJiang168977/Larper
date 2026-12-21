"use client";

import { animate, motion, useDragControls, useMotionValue, useReducedMotion, type PanInfo } from "motion/react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import type { DeckItem, PlaceView, QuestView, Reasons, WasOpenAnswer, WorthItAnswer } from "@/lib/api";
import { formatDistance } from "@/lib/format";
import { estimateWalk, walkLabel, type LatLng } from "@/lib/walk";
import { directionsUrl, telUrl, webUrl } from "@/lib/web-url";
import { readHours } from "@/lib/hours";
import { CopyQuestLink } from "./copy-quest-link";
import { DOCK_MIN_WIDTH_PX, DOCK_RESERVED_PX } from "./dock";
import { fullHeight, offsetFor, resolveSnap, type Snap, snapForKey } from "./sheet-snap";
import { PlaceHoursNote } from "./place-hours-note";
import { WasOpenQuestion } from "./was-open-question";
import { WorthItQuestion } from "./worth-it-question";
import { humanize, whyLines } from "./why-lines";

// "not-today" sets an accepted quest aside without counting against the place.
export type QuestAction = "accept" | "skip" | "not-today" | "complete";

/**
 * A check-in's result, shown at the top of the sheet's peek, next to the button that
 * caused it: checked in, a simulated check-in (the demo account away from the place), or
 * not checked in (too far, or a fix too rough to tell) with a way to check again.
 */
export interface SheetNote {
  tone: "done" | "simulated" | "rejected";
  label: string;
  text: string;
  action?: { label: string; onClick: () => void; pending?: boolean };
}

interface Props {
  quest: QuestView | null;
  deck: DeckItem[];
  selectedId: string | null;
  onSelect: (placeId: string) => void;
  onAction: (action: QuestAction) => void;
  busy: boolean;
  /** Where the notices end, in px from the top: full stops below it. */
  topLimit: number;
  /** What the settled sheet covers, so fly-to keeps pins in the part you can see. */
  onCoveredChange: (c: Covered) => void;
  note?: SheetNote | null;
  onDismissNote?: () => void;
  /** The shared demo account: its next quest comes on the next visit, not tomorrow. */
  demo?: boolean;
  /** Slam the Done stamp down: once, right after a check-in (never for a quest already done). */
  stampSlam?: boolean;
  /** Called as the slam starts, so a later re-render can't play it again. */
  onStampSlammed?: () => void;
  /**
   * The optional "was it open?" under a done quest: null when it shouldn't be asked (a
   * simulated check-in, already answered, an API without it). `answer` is what's saved.
   */
  wasOpen?: { answer: WasOpenAnswer | null; onAnswer: (answer: WasOpenAnswer) => Promise<void> } | null;
  /** The optional "worth it?" beside it, on the same terms, and skippable. */
  worthIt?: {
    answer: WorthItAnswer | null;
    onAnswer: (answer: WorthItAnswer) => Promise<void>;
    onSkip: () => void;
  } | null;
  /** Each snap the sheet goes to (and peek again as it goes away). */
  onSnapChange?: (snap: Snap) => void;
  /** Where the user is now. Distances and walking times are worked out from here as it moves. */
  from?: LatLng | null;
}

/** Map space reserved for the bottom sheet on a phone or the right dock on desktop. */
export interface Covered {
  bottom: number;
  right: number;
}

// Whole metres, as the count-up shows them when it lands.
const DISTANCE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const HANDLE_HINT_KEY = "larper:quest-handle-hint-seen";
const SPRING = { type: "spring", stiffness: 420, damping: 40 } as const;
/** Peek's share of the screen, at most. */
export const PEEK_MAX = 0.5;

// Peek shows the place and primary actions. Full opens the scrollable facts and leads.
export function QuestSheet(props: Props) {
  return <BottomSheet {...props} />;
}

function useFocused({ quest, deck, selectedId }: Pick<Props, "quest" | "deck" | "selectedId">) {
  const leadIndex = deck.findIndex((d) => d.place.id === selectedId);
  const isQuest = !!quest && (selectedId === null || selectedId === quest.place.id);
  const focused = isQuest ? quest : leadIndex >= 0 ? deck[leadIndex] : null;
  const label = isQuest ? `Today's quest · ${quest!.status === "completed" ? "done" : quest!.status}` : `Lead ${leadIndex + 1}`;
  return { focused, isQuest, label };
}

function BottomSheet(props: Props) {
  const { topLimit, onCoveredChange, onSnapChange } = props;
  const { focused, isQuest, label } = useFocused(props);
  const reduce = useReducedMotion();
  const restId = useId();
  const titleId = useId();
  const hintId = useId();
  const [showHint, setShowHint] = useState(false);
  const hasPlace = !!focused;
  useEffect(() => {
    if (!hasPlace) return;
    const frame = requestAnimationFrame(() => {
      try {
        // Only read here: the key is written when the sheet is actually opened (go).
        if (!window.localStorage.getItem(HANDLE_HINT_KEY)) setShowHint(true);
      } catch {}
    });
    return () => cancelAnimationFrame(frame);
  }, [hasPlace]);
  const sectionRef = useRef<HTMLElement>(null);
  const peekRef = useRef<HTMLDivElement>(null);
  const peekContentRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const restRef = useRef<HTMLDivElement>(null);
  const restContentRef = useRef<HTMLDivElement>(null);
  // Whether the current press turned into a drag: its release also fires a click, which
  // mustn't toggle the sheet a second time. (motion may end the drag a frame after that
  // click, so a timestamp from onDragEnd would be too late.)
  const pressDragged = useRef(false);
  const dragControls = useDragControls();
  const y = useMotionValue(0);
  // The stamp's impact: a 2 px shake, side to side (y belongs to the drag).
  const x = useMotionValue(0);
  const shake = useCallback(() => {
    if (!reduce) animate(x, [0, -2, 2, -1, 0], { duration: 0.1, ease: "linear" });
  }, [reduce, x]);
  // Where it starts: open beside the map on a desktop viewport (the side dock is there to
  // show the details), at peek on a phone. Read once, as initial state, so the first render
  // is already settled: nothing springs open, and nothing is announced, focused or stored
  // (only `go` does those, for what the person does). The sheet only mounts on the client,
  // after the quest has loaded, so there's no server render for this to disagree with.
  const [snap, setSnap] = useState<Snap>(() =>
    typeof window !== "undefined" && window.innerWidth >= DOCK_MIN_WIDTH_PX ? "full" : "peek",
  );
  const [handleH, setHandleH] = useState(0);
  // Peek's content at its natural height (the part under the handle).
  const [peekContentH, setPeekContentH] = useState(0);
  const [restH, setRestH] = useState(0);
  const [viewH, setViewH] = useState(0);
  const [viewW, setViewW] = useState(0);
  const [dockGap, setDockGap] = useState(10);
  const [announce, setAnnounce] = useState("");
  // Peek as shown: the handle and its content, up to PEEK_MAX of the screen. Past that,
  // peek's content scrolls; open, the whole sheet scrolls as one (a peek that fills the
  // sheet would leave the rest no room).
  const peekCap = Math.round(viewH * PEEK_MAX);
  const overflows = viewH > 0 && handleH + peekContentH > peekCap;
  const peekH = overflows ? Math.max(handleH, peekCap) : handleH + peekContentH;
  const capPeek = overflows && snap === "peek";
  const asOne = overflows && snap === "full";
  // Full is as tall as its content, up to just below the notices (then it scrolls).
  const fullH = Math.min(fullHeight(viewH - dockGap, topLimit, peekH), handleH + peekContentH + restH);
  const range = Math.max(0, fullH - peekH);

  // Measure peek (the visible part when collapsed) and the screen it sits on.
  useLayoutEffect(() => {
    const handle = handleRef.current?.parentElement;
    const peek = peekContentRef.current;
    const host = sectionRef.current?.offsetParent as HTMLElement | null;
    if (!handle || !peek) return;
    const content = restContentRef.current;
    const measure = () => {
      setHandleH(handle.offsetHeight);
      setPeekContentH(peek.offsetHeight);
      setRestH(content?.offsetHeight ?? 0);
      setViewH(host?.clientHeight || window.innerHeight);
      setViewW(host?.clientWidth || window.innerWidth);
      setDockGap(Number.parseFloat(getComputedStyle(sectionRef.current!).bottom) || 10);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(handle);
    ro.observe(peek);
    if (content) ro.observe(content);
    if (host) ro.observe(host);
    return () => ro.disconnect();
  }, []);

  // Rest at the current snap whenever it or the measurements change: animated on a snap
  // change, straight there on a resize (or always, with reduced motion). Before paint, so
  // the first frame isn't the sheet wide open.
  const lastSnap = useRef(snap);
  useLayoutEffect(() => {
    const to = offsetFor(snap, fullH, peekH);
    const changed = lastSnap.current !== snap;
    lastSnap.current = snap;
    if (changed && !reduce) {
      const a = animate(y, to, SPRING);
      return () => a.stop();
    }
    y.set(to);
  }, [snap, fullH, peekH, reduce, y]);

  // Keep pins left of the dock on desktop and above the collapsed sheet on phones.
  useEffect(() => {
    if (peekH <= 0) return;
    if (viewW >= DOCK_MIN_WIDTH_PX) onCoveredChange({ bottom: 0, right: DOCK_RESERVED_PX });
    else if (snap === "peek") onCoveredChange({ bottom: peekH + dockGap, right: 0 });
  }, [snap, peekH, viewW, dockGap, onCoveredChange]);

  useEffect(() => {
    onSnapChange?.(snap);
    return () => onSnapChange?.("peek");
  }, [snap, onSnapChange]);

  const go = useCallback(
    (next: Snap) => {
      setSnap(next);
      if (next === "full") {
        setShowHint(false);
        try {
          window.localStorage.setItem(HANDLE_HINT_KEY, "1");
        } catch {}
      }
      setAnnounce(next === "full" ? "Quest details expanded" : "Quest details collapsed");
      if (next !== "peek") return;
      // Collapsing hides the rest: don't leave focus on something you can't see.
      if (restRef.current?.contains(document.activeElement)) handleRef.current?.focus();
      // And shows peek from its top again (it may have scrolled, on its own or as one).
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
      if (peekRef.current) peekRef.current.scrollTop = 0;
    },
    [],
  );

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const next = resolveSnap(y.get(), info.velocity.y, range, snap, info.offset.y);
    // Settle from wherever it was let go, even back to the snap it started at (the
    // snap effect only runs on a change, so it wouldn't move it).
    const to = offsetFor(next, fullH, peekH);
    if (reduce) y.set(to);
    else animate(y, to, SPRING);
    go(next);
  };

  return (
    <motion.section
      ref={sectionRef}
      aria-labelledby={titleId}
      drag="y"
      dragListener={false}
      dragControls={dragControls}
      dragConstraints={{ top: 0, bottom: range }}
      dragElastic={0.08}
      dragMomentum={false}
      onDragStart={() => (pressDragged.current = true)}
      onDragEnd={onDragEnd}
      onKeyDown={(e) => {
        if (e.key === "Escape" && snap === "full") {
          e.stopPropagation();
          go("peek");
          handleRef.current?.focus();
        }
      }}
      style={{ x, y, height: fullH || undefined }}
      data-snap={snap}
      className="larper-quest-dock larper-quest-sheet"
    >
      {/* The handle strip: drag it, tap it, or use the keyboard on it. Outside the
          scrolling part, so it's always there to close the sheet. */}
      <div className="larper-quest-titlebar shrink-0 px-5">
        <button
          ref={handleRef}
          type="button"
          aria-expanded={snap === "full"}
          aria-controls={restId}
          aria-describedby={showHint ? hintId : undefined}
          aria-label={snap === "full" ? "Quest details, show less" : "Quest details, show more"}
          aria-keyshortcuts="ArrowUp ArrowDown Home End"
          onPointerDown={(e) => {
            pressDragged.current = false;
            dragControls.start(e);
          }}
          onClick={(e) => {
            // A pointer press that dragged already settled the sheet. Keyboard clicks
            // (detail 0) always count, whatever an earlier drag left behind.
            if (e.detail !== 0 && pressDragged.current) return;
            go(snap === "peek" ? "full" : "peek");
          }}
          onKeyDown={(e) => {
            const next = snapForKey(e.key);
            if (next) {
              e.preventDefault();
              go(next);
            }
          }}
          className="larper-quest-handle -mx-5 flex min-h-11 w-[calc(100%+2.5rem)] touch-none items-center justify-center"
        >
          <span className="larper-quest-grille" aria-hidden />
          <span id={titleId}>Quest details</span>
          <span className="larper-quest-grille" aria-hidden />
          <svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden
            style={{ rotate: snap === "full" ? "180deg" : undefined }}><path d="m2 8 5-5 5 5" /></svg>
        </button>
        {showHint && snap === "peek" && <p id={hintId} className="larper-quest-hint">tap or drag up for details</p>}
      </div>

      {/* Peek over the rest. Usually only the rest scrolls; when peek overflows, peek
          scrolls on its own at peek, and open, this whole part scrolls as one. */}
      <div
        ref={bodyRef}
        data-testid="sheet-body"
        className={`flex min-h-0 flex-1 flex-col ${asOne ? "overflow-y-auto overscroll-contain" : ""}`}
      >
        <div
          ref={peekRef}
          data-testid="sheet-peek"
          style={capPeek ? { maxHeight: peekH - handleH } : undefined}
          className={`shrink-0 px-5 ${capPeek ? "overflow-y-auto overscroll-contain" : ""}`}
        >
          <div ref={peekContentRef} className="pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {props.note && <NoteBlock note={props.note} onDismiss={props.onDismissNote} />}
            {focused ? <Peek place={focused.place} label={label} {...props} isQuest={isQuest} onImpact={shake} /> : <Empty />}
          </div>
        </div>

        <div
          ref={restRef}
          id={restId}
          inert={snap === "peek"}
          className={asOne ? "shrink-0 px-5" : "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5"}
        >
          <div ref={restContentRef} className="pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {focused && <Rest {...props} focused={focused} isQuest={isQuest} />}
          </div>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
    </motion.section>
  );
}

function NoteBlock({ note, onDismiss }: { note: SheetNote; onDismiss?: () => void }) {
  const tone = note.tone === "rejected" ? "border-oxblood text-oxblood" : "border-rule text-ink";
  // A simulated check-in still arrived (labelled as such), so it gets the done colour too.
  const labelTone = note.tone === "rejected" ? "text-oxblood" : "text-moss";
  return (
    <div
      role={note.tone === "rejected" ? "alert" : "status"}
      className={`mb-3 flex items-start gap-3 rounded border bg-paper px-3 py-2 text-sm ${tone}`}
    >
      <div className="min-w-0 flex-1">
        <p className={`field-label ${labelTone}`}>{note.label}</p>
        <p className="mt-0.5">{note.text}</p>
      </div>
      {note.action && (
        <button
          onClick={note.action.onClick}
          disabled={note.action.pending}
          className="hit-target shrink-0 self-center font-medium underline disabled:opacity-50"
        >
          {note.action.pending ? "checking…" : note.action.label}
        </button>
      )}
      {onDismiss && (
        <button onClick={onDismiss} aria-label="Dismiss" className="hit-target shrink-0 px-1">
          ×
        </button>
      )}
    </div>
  );
}

function Empty() {
  return <p className="py-6 text-center text-ink-soft">Nothing on the map yet.</p>;
}

// Peek: what you came for. The place, how far, and the one action that matters now.
function Peek({
  place,
  label,
  isQuest,
  quest,
  onAction,
  busy,
  demo,
  stampSlam,
  onStampSlammed,
  onImpact,
  wasOpen,
  worthIt,
  from,
}: Props & { place: PlaceView; label: string; isQuest: boolean; onImpact: () => void }) {
  const done = isQuest && quest?.status === "completed";
  const walk = estimateWalk(from, place, place.distanceM);
  return (
    <div key={place.id}>
      <p className="field-label">{label}</p>
      {/* The name gets the full width (two lines at most: names run long); the action
          sits beside the distance underneath, or below it when there isn't room (large
          text, zoom). */}
      <h2 className="larper-quest-place">
        {place.name}
      </h2>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="min-w-[8rem] flex-1 text-ink-soft">
          {humanize(place.category)} ·{" "}
          <span className="tabular-nums">{DISTANCE.format(walk.distanceM)}</span>{" "}
          m, {walkLabel(walk)}
        </p>
        {isQuest && quest && (
          <div className="flex shrink-0 gap-2">
            <PrimaryAction status={quest.status} onAction={onAction} busy={busy} />
            {done && <DoneStamp slam={stampSlam} onSlammed={onStampSlammed} onImpact={onImpact} />}
            <SecondaryAction status={quest.status} onAction={onAction} busy={busy} />
          </div>
        )}
      </div>
      {done && <DoneForToday demo={demo} />}
      {done && wasOpen && <WasOpenQuestion answer={wasOpen.answer} onAnswer={wasOpen.onAnswer} />}
      {done && worthIt && <WorthItQuestion {...worthIt} />}
    </div>
  );
}

// The slam: from 130% and 8° further round, down past its size and back, in 300 ms; the
// ink sharpens as it lands. The impact (the sheet's shake, a 30 ms buzz) comes as the
// stamp bottoms out.
const STAMP_REST = -3; // degrees, as the journal's stamps sit
const SLAM_S = 0.3;
const SLAM_TIMES = [0, 0.75, 1];
const IMPACT_MS = SLAM_S * SLAM_TIMES[1] * 1000;

// The journal's "Done" stamp, where the action was. With `slam`, it lands with a thud,
// once: the parent hears onSlammed as it starts, so a re-render never plays it again.
// With reduced motion, it's just there: no slam, no shake, no buzz.
function DoneStamp({ slam, onSlammed, onImpact }: { slam?: boolean; onSlammed?: () => void; onImpact: () => void }) {
  const reduce = useReducedMotion();
  // Whether this mount plays the slam: decided once, whatever the props do next.
  const [play] = useState(() => !!slam && !reduce);
  useEffect(() => {
    if (!slam) return;
    onSlammed?.();
    if (reduce) return;
    const t = setTimeout(() => {
      onImpact();
      try {
        navigator.vibrate?.(30);
      } catch {
        // Not allowed here (no user gesture, an iframe): the stamp is enough.
      }
    }, IMPACT_MS);
    return () => clearTimeout(t);
    // Once per mount: a slam that's started isn't restarted by new props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const className = "larper-quest-done inline-block shrink-0";
  if (!play) {
    return (
      <span className={className} style={{ rotate: `${STAMP_REST}deg` }}>
        Done
      </span>
    );
  }
  return (
    <motion.span
      className={className}
      data-slam=""
      initial={{ scale: 1.3, rotate: STAMP_REST - 8, opacity: 0, filter: "blur(1.5px)" }}
      animate={{
        scale: [1.3, 0.94, 1],
        rotate: [STAMP_REST - 8, STAMP_REST + 0.5, STAMP_REST],
        opacity: [0, 1, 1],
        filter: ["blur(1.5px)", "blur(0px)", "blur(0px)"],
      }}
      transition={{ duration: SLAM_S, times: SLAM_TIMES, ease: ["easeIn", "easeOut"] }}
    >
      Done
    </motion.span>
  );
}

// One quest a day: after a check-in the sheet stays on it, and says when the next one comes.
function DoneForToday({ demo }: { demo?: boolean }) {
  return (
    <p data-done-message tabIndex={-1} className="mt-3 text-sm text-ink-soft">
      {demo
        ? "That's the demo's quest done. With your own account, the next one comes tomorrow."
        : "Done for today. Your next quest comes tomorrow."}{" "}
      <Link href="/journal" className="hit-target font-medium text-ink underline">
        Open your journal
      </Link>
    </p>
  );
}

// Full: the leads, why this place, its tags and the links. (The quest's actions are all in peek.)
function Rest({
  quest,
  deck,
  selectedId,
  onSelect,
  focused,
  isQuest,
  from,
}: Props & { focused: QuestView | DeckItem; isQuest: boolean }) {
  const { place, reasons } = focused;
  return (
    <div className="larper-quest-rest pt-1">
      {deck.length > 0 && (
        <nav
          aria-label="Leads"
          className="larper-quest-leads"
        >
          {quest && (
            <Tab
              active={isQuest}
              onClick={() => onSelect(quest.place.id)}
              seal
              label="Quest"
              marker={<FlagMark />}
              place={quest.place}
              from={from}
            />
          )}
          {deck.map((d, i) => (
            <Tab
              key={d.place.id}
              active={selectedId === d.place.id}
              onClick={() => onSelect(d.place.id)}
              label={`${i + 1}. ${d.place.name}`}
              marker={i + 1}
              place={d.place}
              from={from}
            />
          ))}
        </nav>
      )}

      <div className="larper-quest-facts">
        <dl className="larper-quest-facts-table">
          <dt>habitat</dt><dd>{humanize(place.category)}</dd>
          <dt>distance</dt><dd>{formatDistance(estimateWalk(from, place, place.distanceM).distanceM)} on foot, estimated</dd>
        </dl>
        <Why place={place} reasons={reasons} />
        {place.tags.length > 0 && (
          <p className="mt-3 font-mono text-xs text-ink-label">
            <span className="sr-only">Tags: </span>
            {place.tags.slice(0, 6).map(humanize).join(" · ")}
          </p>
        )}
        <Links place={place} shareable={isQuest} />

        {!isQuest && (
          // Lead 1 is the best remaining one: a skip offers it next.
          <p className="mt-4 text-sm text-ink-soft">A backup nearby. If you skip today&apos;s quest, lead 1 moves up.</p>
        )}
      </div>
    </div>
  );
}

// Nothing that holds up: no list at all, rather than an empty ruled box.
function Why({ place, reasons }: { place: PlaceView; reasons: Reasons }) {
  const lines = whyLines(place, reasons);
  if (lines.length === 0) return null;
  return (
    <ul
      aria-label="Why this place"
      className="larper-quest-why"
    >
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function Tab({
  active,
  onClick,
  seal,
  label,
  marker,
  place,
  from,
}: {
  from?: LatLng | null;
  active: boolean;
  onClick: () => void;
  seal?: boolean;
  /** The pill's text on phones, and the row's accessible name everywhere. */
  label: string;
  /** The row's number (or the quest's flag) on wide screens. */
  marker: React.ReactNode;
  place: PlaceView;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      className="larper-quest-lead hit-target"
      data-quest={seal || undefined}
    >
      <span className="larper-quest-lead-icon" aria-hidden>{marker}</span>
      <span className="larper-quest-lead-copy">
        <span className="larper-quest-lead-name">{place.name}</span>
        <span className="larper-quest-lead-meta">{humanize(place.category)} · {formatDistance(estimateWalk(from, place, place.distanceM).distanceM)}</span>
      </span>
    </button>
  );
}


// The quest's mark in the lead list: the map pin's pennant, small.
function FlagMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 21V3" />
      <path d="M6 4h11l-3 4.5 3 4.5H6" />
    </svg>
  );
}

// Where we have no hours (most places), link to a maps search for the place,
// centred on it so a same-name place elsewhere doesn't win. A plain link: no API call,
// nothing stored. The documented `?api=1&query=` form has no way to centre the search,
// and a visitor from out of town would get the nearest same-name place to them.
export function hoursSearchUrl(place: Pick<PlaceView, "name" | "lat" | "lng">) {
  return `https://www.google.com/maps/search/${encodeURIComponent(place.name)}/@${place.lat},${place.lng},18z`;
}

function Links({ place, shareable }: { place: PlaceView; shareable: boolean }) {
  // Only web addresses go into an href (these strings come from the API).
  const website = webUrl(place.website);
  const instagram = webUrl(place.instagram);
  const tel = readHours(place.hours).status === "known" ? telUrl(place.phone) : null;
  return (
    <>
      {/* Each link has a 44 px hit area; the gaps keep neighbours' areas apart, also
          when they wrap onto a second line. */}
      <div className="larper-quest-links mt-4 flex flex-wrap gap-x-6 gap-y-6 text-sm">
        <a
          className="hit-target underline decoration-oxblood underline-offset-4"
          href={directionsUrl(place)}
          target="_blank"
          rel="noreferrer"
        >
          Directions
        </a>
        {website && (
          <a className="hit-target underline underline-offset-4" href={website} target="_blank" rel="noreferrer">
            Website
          </a>
        )}
        {instagram && (
          <a className="hit-target underline underline-offset-4" href={instagram} target="_blank" rel="noreferrer">
            Instagram
          </a>
        )}
        {tel && (
          <a className="hit-target underline underline-offset-4" href={tel}>
            Call
          </a>
        )}
        <a className="hit-target underline underline-offset-4" href={hoursSearchUrl(place)} target="_blank" rel="noreferrer">
          Check hours
        </a>
        {shareable && <CopyQuestLink key={place.id} place={place} />}
      </div>
      <PlaceHoursNote
        hours={place.hours}
        openConfirmations={place.openConfirmations}
        phone={place.phone}
      />
    </>
  );
}

const PRIMARY = "larper-os-button larper-os-button-primary";
const SECONDARY = "larper-os-button";

function PrimaryAction({ status, onAction, busy }: { status: QuestView["status"]; onAction: (a: QuestAction) => void; busy: boolean }) {
  if (status === "offered") {
    return (
      <button className={PRIMARY} disabled={busy} onClick={() => onAction("accept")}>
        accept quest
      </button>
    );
  }
  if (status === "accepted") {
    return (
      <button className={PRIMARY} disabled={busy} onClick={() => onAction("complete")}>
        i went
      </button>
    );
  }
  return null;
}

function SecondaryAction({
  status,
  onAction,
  busy,
}: {
  status: QuestView["status"];
  onAction: (a: QuestAction) => void;
  busy: boolean;
}) {
  if (status === "offered") {
    return <button className={SECONDARY} disabled={busy} onClick={() => onAction("skip")}>skip</button>;
  }
  if (status === "accepted") {
    return <button className={SECONDARY} disabled={busy} onClick={() => onAction("not-today")}>not today</button>;
  }
  return null;
}
