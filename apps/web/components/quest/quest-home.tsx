"use client";

import { UserButton, useUser } from "@clerk/nextjs";
import { larperOsClassName } from "@/app/larper-os";
import "./quest-screen.css";
import "@/components/larper-os/primitives.css";
import { OSWindow } from "@/components/larper-os/primitives";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { avatarInitialsAppearance, larperOsAccountMenuAppearance } from "@/components/auth/clerk-appearance";
import { accountMenuItems } from "@/components/auth/account-menu-items";
import { DemoAccountMenu } from "@/components/auth/demo-account-menu";
import "@/components/auth/larper-os-account-menu.css";
import { useLocation } from "@/hooks/use-location";
import { useApi, type Me } from "@/lib/api";
import { DOCK_MIN_WIDTH_PX, DOCK_RESERVED_PX } from "./dock";
import { DemoNotice } from "./demo-notice";
import { StateCard } from "./state-card";
import { type Covered, QuestSheet } from "./quest-sheet";
import type { Snap } from "./sheet-snap";
import { SKIP_REASONS, useQuestScreen } from "./use-quest-screen";

export const USER_BUTTON_APPEARANCE = larperOsAccountMenuAppearance(larperOsClassName);

// Plus ink initials in place of Clerk's generated avatar, for a user with no photo.
export function userButtonAppearance(user: Parameters<typeof avatarInitialsAppearance>[0]) {
  const initials = avatarInitialsAppearance(user);
  return initials ? { elements: { ...USER_BUTTON_APPEARANCE.elements, ...initials.elements } } : USER_BUTTON_APPEARANCE;
}

// WebGL map: client only, and loaded after the shell so first paint isn't blocked on it.
const QuestMap = dynamic(() => import("@/components/map/larper-os-quest-map"), { ssr: false });

const accountMenu = { children: accountMenuItems({ weeklyEmail: process.env.NEXT_PUBLIC_WEEKLY_EMAIL_ENABLED === "1" }) };

export function QuestHome() {
  const api = useApi();
  const { user } = useUser();
  const location = useLocation();
  const userButton = useMemo(() => ({
    appearance: userButtonAppearance(user),
    // "manage account" opens the account page (an OS window), not Clerk's modal.
    userProfileMode: "navigation" as const,
    userProfileUrl: "/account",
  }), [user]);
  return (
    <QuestScreen
      key={user?.id}
      api={api}
      location={location}
      renderAccountControl={(me) => me && !me.demo ? <UserButton {...userButton} {...accountMenu} /> : <DemoAccountMenu />}
    />
  );
}

// Larper OS's view of the quest screen. What it shows and does is useQuestScreen's.
export function QuestScreen({ api, location, renderAccountControl, previewControls }: {
  api: ReturnType<typeof useApi>;
  location: ReturnType<typeof useLocation>;
  renderAccountControl?: (me: Me | null) => React.ReactNode;
  previewControls?: React.ReactNode;
}) {
  const screen = useQuestScreen({ api, location });
  const { shown, loc, quest, deck, selectedId, survey, whyNot, banner } = screen;
  // What the bottom sheet or card covers, so fly-to keeps pins in view.
  const [covered, setCovered] = useState<Covered>({ bottom: 280, right: 0 });
  const onCoveredChange = useCallback(
    (c: Covered) => setCovered((p) => (p.bottom === c.bottom && p.right === c.right ? p : c)),
    [],
  );
  // The sheet is open (full): on a phone it then covers the map's bottom edge.
  const [sheetOpen, setSheetOpen] = useState(false);
  const onSnapChange = useCallback((s: Snap) => setSheetOpen(s === "full"), []);
  // After "not today", focus goes to the first reason, so the question is heard and
  // answerable where it appeared (the button pressed may be gone by then).
  const firstReasonRef = useRef<HTMLButtonElement>(null);
  // The state card on screen instead of the sheet (loading, errors, surveying), if any.
  const [cardEl, setCardEl] = useState<HTMLDivElement | null>(null);
  // The top bar: the notices start below it, however many lines it wraps to. The map's
  // buttons go in its second slot.
  const headerRef = useRef<HTMLElement>(null);
  const [noticesTop, setNoticesTop] = useState(64);
  const [controlsHost, setControlsHost] = useState<HTMLDivElement | null>(null);
  // Where the notices end: the quest sheet's full height stops below them.
  const noticesRef = useRef<HTMLDivElement>(null);
  const [noticesBottom, setNoticesBottom] = useState(64);

  // The state cards (loading, errors, surveying) report their height here; the quest
  // sheet reports its own settled height through onCoveredChange.
  useEffect(() => {
    const el = cardEl;
    if (!el) return;
    const measure = () => onCoveredChange(window.innerWidth >= DOCK_MIN_WIDTH_PX
      ? { bottom: 0, right: DOCK_RESERVED_PX }
      : { bottom: el.offsetHeight + (Number.parseFloat(getComputedStyle(el).bottom) || 10), right: 0 });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [cardEl, onCoveredChange]);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const measure = () => setNoticesTop(el.offsetTop + el.offsetHeight + 8);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = noticesRef.current;
    if (!el) return;
    const measure = () => setNoticesBottom(el.offsetTop + el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [noticesTop]);

  const asked = whyNot?.questId;
  useEffect(() => {
    if (asked) firstReasonRef.current?.focus();
  }, [asked]);

  if (shown.kind === "onboarding") {
    return (
      <Centered>
        <p className="field-label">New field journal</p>
        <h1 className="text-3xl font-semibold">First, what are you into?</h1>
        <p className="max-w-sm text-ink-soft">Swipe through a few vibes so the quests fit you.</p>
        <Link href="/onboarding" className="larper-os-button larper-os-button-primary">
          Set your vibes
        </Link>
      </Centered>
    );
  }

  return (
    <main className={`${larperOsClassName} larper-quest-screen relative h-dvh w-full overflow-hidden`}>
      {/* The pill and the map's buttons side by side, or the buttons on a second line
          (right-aligned) when both don't fit: large text, zoom, a narrow screen. */}
      <header
        ref={headerRef}
        className="larper-quest-menu"
      >
        {/* Wraps too, at the narrowest (200% zoom on a phone): rounded-3xl looks the same as
            rounded-full on one line and stays a card on two. */}
        <div className="larper-quest-navigation">
          <h1 className="larper-quest-brand">larper</h1>
          <Link
            href="/journal"
            className="larper-quest-menu-link"
          >
            journal
          </Link>
          {renderAccountControl?.(screen.account)}
        </div>
        {previewControls}
        <div ref={setControlsHost} data-testid="map-controls" className="larper-quest-map-controls" />
      </header>

      {/* Notices under the header, stacked so they never overlap. They stop above the
          sheet (or whatever card covers the bottom) and scroll if they don't fit, so they
          never cover the place or its action. */}
      <div
        ref={noticesRef}
        data-testid="notices"
        style={{ top: noticesTop, maxHeight: `calc(100% - ${noticesTop + covered.bottom + 8}px)` }}
        className="pointer-events-none absolute inset-x-3 z-20 flex flex-col items-center gap-2 overflow-y-auto overscroll-contain [&>*]:pointer-events-auto [&>*]:shrink-0"
      >
        {loc?.source === "demo" ? (
          <DemoNotice loc={loc} demo={screen.demo} onRetry={screen.retryLocation} retrying={screen.locating} />
        ) : (
          loc?.note && <p className="larper-quest-location-note field-label self-start rounded bg-paper/90 px-2 py-1">{loc.note}</p>
        )}

        {screen.fixing && (
          <p role="status" className="field-label motion-safe:animate-pulse rounded border border-rule bg-paper/95 px-3 py-1.5">
            Getting a precise fix…
          </p>
        )}

        {survey && (
          <p
            role="status"
            className={`field-label rounded border border-rule bg-paper/95 px-3 py-1.5 ${survey.overdue ? "" : "motion-safe:animate-pulse"}`}
          >
            {survey.overdue ? "Still surveying" : "Surveying the area…"} mapping {survey.count} new{" "}
            {survey.count === 1 ? "district" : "districts"}
          </p>
        )}

        {whyNot && (
          <div role="region" aria-label="Why not today?" className="w-full rounded border border-rule bg-paper/95 px-3 py-2 text-sm">
            <div className="flex items-center gap-3">
              <p id="why-not-today" className="flex-1">
                <span className="font-medium">Set aside for today.</span> Want to say why? It&apos;s optional.
              </p>
              <button onClick={whyNot.dismiss} aria-label="No reason" className="hit-target px-1">
                ×
              </button>
            </div>
            {/* Named by the question, so focus landing on the first reason reads it out. */}
            <div role="group" aria-labelledby="why-not-today" className="mt-2 flex flex-wrap gap-2">
              {SKIP_REASONS.map(({ reason, label }, i) => (
                <button
                  key={reason}
                  ref={i === 0 ? firstReasonRef : undefined}
                  onClick={() => whyNot.give(reason)}
                  disabled={screen.busy}
                  className="min-h-11 rounded-full border border-paper-edge bg-paper px-4 disabled:opacity-50"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {banner && (
          <div
            role="alert"
            className="flex w-full items-center gap-3 rounded border border-oxblood bg-paper px-3 py-2 text-sm text-oxblood"
          >
            <p className="flex-1">{banner.text}</p>
            {banner.retry && (
              <button onClick={banner.retry} disabled={banner.pending} className="font-medium underline disabled:opacity-50">
                {banner.pending ? "retrying…" : banner.label}
              </button>
            )}
            <button
              onClick={banner.dismiss}
              aria-label="Dismiss"
              className="hit-target px-1"
            >
              ×
            </button>
          </div>
        )}
      </div>

      {/* Keyed by state: a new state is a new card, so an alert is announced as one. */}
      {shown.kind !== "quest" ? (
        <StateCard
          key={shown.kind}
          ref={setCardEl}
          role={shown.role}
          label={shown.label}
          body={shown.body}
          action={shown.action}
          placeholder={shown.placeholder}
        />
      ) : (
        <QuestSheet
          quest={quest}
          deck={deck}
          selectedId={selectedId}
          onSelect={screen.select}
          onAction={screen.act}
          busy={screen.busy}
          topLimit={noticesBottom}
          onCoveredChange={onCoveredChange}
          note={screen.checkIn}
          onDismissNote={screen.dismissCheckIn}
          demo={screen.demo}
          wasOpen={screen.wasOpen}
          worthIt={screen.worthIt}
          stampSlam={screen.stampSlam}
          onStampSlammed={screen.stampSlammed}
          onSnapChange={onSnapChange}
          from={loc}
        />
      )}

      {/* After the header and the sheet, so the Tab order reaches today's quest before the
          map's pins and credit (the map draws underneath them all the same). */}
      {loc && screen.showMap && (
        <div className="absolute inset-x-0 bottom-0" style={{ top: Math.max(0, noticesTop - 8) }}>
          <QuestMap
            me={loc}
            quest={quest}
            deck={deck}
            selectedId={selectedId}
            onSelect={screen.select}
            bottomInset={covered.bottom}
            rightInset={covered.right}
            bottomCovered={sheetOpen && covered.right === 0}
            controlsHost={controlsHost}
          />
        </div>
      )}
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className={`${larperOsClassName} larper-quest-screen larper-quest-welcome`}>
      <OSWindow title="welcome.txt">{children}</OSWindow>
    </main>
  );
}
