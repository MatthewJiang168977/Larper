"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { DemoReason, Located, LocationState } from "@/hooks/use-location";
import { type CheckinResult, questProps, setDemo, track } from "@/lib/analytics";
import { ApiError, describeError, postWasOpen, postWorthIt, type DeckItem, type Me, type QuestView, type SkipReason, type Today, type useApi, type WasOpenAnswer, type WorthItAnswer } from "@/lib/api";
import { DEMO_MIDTOWN, DEMO_SPOT } from "@/lib/demo-spot";
import { startErrorReportsWhenIdle } from "@/lib/errors";
import { formatDistance } from "@/lib/format";
import { getPreciseFix } from "@/lib/precise-fix";

// The quest screen's state and actions, for every look (docs/plans/real-screens.md). A view
// draws what this returns and calls its actions. It never fetches, decides what's allowed or
// rewords a message. What belongs to one look stays in its view: sizes, what covers the map,
// focus, animation.

export const SURVEY_POLL_MS = 4000;

// A full page load on purpose: the location hook reads ?at= when the page starts.
const atUrl = (p: { lat: number; lng: number }) => new URL(`/?at=${p.lat},${p.lng}`, window.location.origin).href;
const demoAreaUrl = () => atUrl(DEMO_SPOT);
// Where "nothing here" and "outside New York City" send a real account: Midtown is dense
// and loaded, so it always has quests.
const seeMidtown = { text: "see Midtown's quests", onClick: () => window.location.assign(atUrl(DEMO_MIDTOWN)) };
// Already there (the demo account's fallback, or ?at= Midtown): no point offering it.
export const isMidtown = (p: { lat: number; lng: number }) =>
  Math.abs(p.lat - DEMO_MIDTOWN.lat) < 0.005 && Math.abs(p.lng - DEMO_MIDTOWN.lng) < 0.005;
// An area's ingest takes about a minute (longer on a one-core VM). Past this, stop
// polling and say so: the ingest-worker may be down, and the API keeps reporting the
// area as pending while its job waits or retries.
export const SURVEY_MAX_MS = 3 * 60_000;

// The shared demo account (Me.demo) never sits on an empty map: when the visitor's
// own position can't give a deck (location off or unavailable, or outside the demo
// region), it goes to Midtown, and the notice says why. A ?at= override is kept.
export function demoAccountLocation(loc: Located | null, outside: boolean): Located | null {
  if (!loc || loc.source === "override") return loc;
  const reason = loc.source === "demo" ? loc.reason : outside ? "outside" : null;
  return reason ? { ...DEMO_MIDTOWN, source: "demo", reason, spot: "Midtown" } : loc;
}

// After "not today", one optional tap says why. Only "not my thing" counts against the
// place's kind of spot (the usual skip penalty); the rest are just recorded.
export const SKIP_REASONS: { reason: SkipReason; label: string }[] = [
  { reason: "not_my_thing", label: "not my thing" },
  { reason: "too_far", label: "too far" },
  { reason: "not_today", label: "not today" },
  { reason: "closed", label: "closed" },
];

// The map's start-up (the MapLibre module, then WebGL) holds the main thread for a good
// while, so it waits for the first answer to be on screen: the sheet, or the card in its
// place. Without one by this long, it starts anyway rather than leave the page blank.
export const MAP_WAIT_MS = 3000;

// "not-today" sets an accepted quest aside without counting against the place.
export type QuestAction = "accept" | "skip" | "not-today" | "complete";

/**
 * A check-in's result, shown next to the button that caused it: checked in, a simulated
 * check-in (the demo account away from the place), or not checked in (too far, or a fix too
 * rough to tell) with a way to check again.
 */
export interface SheetNote {
  tone: "done" | "simulated" | "rejected";
  label: string;
  text: string;
  action?: { label: string; onClick: () => void; pending?: boolean };
}

/** Something failed while the quest is on screen. */
export interface Banner {
  text: string;
  retry: (() => void) | null;
  label: string;
  pending: boolean;
  dismiss: () => void;
}

/** What's on screen instead of the quest, in words every look shares. */
export interface StateMessage {
  kind:
    | "locating" | "me-error" | "today-error" | "loading"
    | "surveying" | "survey-overdue" | "outside-demo" | "outside-city" | "empty";
  /** An alert interrupts a screen reader; a status waits its turn. */
  role: "status" | "alert";
  label: string;
  body?: string;
  action?: { text: string; onClick: () => void; disabled?: boolean };
  /** The quest is on its way: hold its place. */
  placeholder?: boolean;
}

/** The one thing the screen shows. "onboarding" replaces the whole screen. */
export type Shown = { kind: "onboarding" } | { kind: "quest" } | StateMessage;

export type QuestScreenModel = ReturnType<typeof useQuestScreen>;

export function useQuestScreen({ api, location }: { api: ReturnType<typeof useApi>; location: LocationState }) {
  const { loc: located } = location;
  const [me, setMe] = useState<Me | null>(null);
  // The demo account's GPS position turned out to be outside the demo region.
  const [outside, setOutside] = useState(false);
  const loc = useMemo(
    () => (me?.demo ? demoAccountLocation(located, outside) : located),
    [me?.demo, located, outside],
  );
  // For a check-in, which waits seconds for a precise reading: where the map is by then.
  const latestLoc = useRef(loc);
  useEffect(() => {
    latestLoc.current = loc;
  }, [loc]);
  const [meError, setMeError] = useState<unknown>(null);
  const [meTries, setMeTries] = useState(0);
  const [today, setToday] = useState<Today | null>(null);
  const [todayError, setTodayError] = useState<unknown>(null);
  // Which request the latest answer (or failure) belongs to: anything else is in flight.
  const [answered, setAnswered] = useState<string | null>(null);
  const [surveyStart, setSurveyStart] = useState<number | null>(null);
  const [surveyOverdue, setSurveyOverdue] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The quest just checked in. The sheet stays on it for the rest of the visit (one quest
  // a day), whatever the next refresh offers: the API keeps a real account on it until
  // midnight anyway, but offers the shared demo account a new one straight away.
  const [finished, setFinished] = useState<QuestView | null>(null);
  // Set by a successful check-in, cleared as the stamp starts: it slams down once, and
  // never for a quest that loads already done.
  const [stampSlam, setStampSlam] = useState(false);
  // "Was it open?" this visit, by quest: the answer sent, or "off" where it mustn't be
  // asked (a simulated check-in; an API that has no such call).
  const [wasOpenLocal, setWasOpenLocal] = useState<Record<string, WasOpenAnswer | "off">>({});
  // The same for "worth it?"; "off" also once skipped.
  const [worthItLocal, setWorthItLocal] = useState<Record<string, WorthItAnswer | "off">>({});
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<{ text: string; retry: (() => void) | null } | null>(null);
  const [fixing, setFixing] = useState(false);
  // The last check-in's result, shown in the sheet beside "I went".
  const [checkIn, setCheckIn] = useState<SheetNote | null>(null);
  // The quest just set aside with "not today", while its reasons are on offer.
  const [setAside, setSetAside] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);

  // The first /me answer, for a /quests/today request that started before it came in. The
  // answer itself is read from `latestMe`: this screen outlives a trip to onboarding (Next
  // keeps the page alive), and comes back to a newer /me than the one it first waited for.
  const [meReady] = useState(() => {
    let resolve!: () => void;
    const promise = new Promise<void>((r) => (resolve = r));
    return { promise, resolve };
  });
  const latestMe = useRef<Me | null>(null);
  useEffect(() => {
    api<Me>("/me").then(
      (m) => {
        setDemo(!!m.demo);
        setMe(m);
        setMeError(null);
        latestMe.current = m;
        meReady.resolve();
      },
      setMeError,
    );
  }, [api, meTries, meReady]);

  // Refetch on a new location, after an action, a retry or a survey poll. `stale` drops
  // a slow response for an old location that lands after a newer one.
  // Keyed on the coordinates, not the object: a new note (e.g. a location retry that
  // ends on the same demo spot) is not a new place.
  // The first request doesn't wait for /me: both start at once, and the answer is read
  // once /me is in (a failed /me's retry included). An account that isn't onboarded
  // never sees it (onboarding comes first, as before). Only the demo spot waits for /me:
  // which spot it is depends on the account (demoAccountLocation).
  const lat = loc?.lat;
  const lng = loc?.lng;
  const canAsk = me ? me.onboarded : located?.source !== "demo";
  const request = lat !== undefined && canAsk ? `${lat},${lng}#${reloads}` : null;
  const loading = request !== null && answered !== request;
  useEffect(() => {
    if (request === null) return;
    const key = request;
    let stale = false;
    const settled = api<Today>(`/quests/today?lat=${lat}&lng=${lng}`).then(
      (t) => ({ t }),
      (e: unknown) => ({ e }),
    );
    Promise.all([settled, meReady.promise]).then(([res]) => {
      const m = latestMe.current;
      if (stale || !m?.onboarded) return;
      if ("e" in res) {
        setTodayError(res.e);
        setAnswered(key);
        return;
      }
      const t = res.t;
      // The demo account outside the demo region, with nothing loaded here: Midtown
      // instead (demoAccountLocation), and this empty answer is never shown.
      const empty = !t.quest && !t.deck.length && !(t.surveying?.pending.length ?? 0);
      if (m.demo && loc?.source === "gps" && empty && (t.surveying?.outside?.length ?? 0) > 0) {
        setOutside(true);
        return;
      }
      setToday(t);
      setSelectedId(t.quest?.place.id ?? t.deck[0]?.place.id ?? null);
      setTodayError(null);
      const pending = (t.surveying?.pending.length ?? 0) > 0;
      setSurveyStart((s) => (pending ? (s ?? Date.now()) : null));
      if (!pending) setSurveyOverdue(false);
      setAnswered(key);
    });
    return () => {
      stale = true;
    };
    // The request key covers the coordinates, the reload count and whether to ask at
    // all; loc's source only matters with new coordinates. /me landing on an onboarded
    // account doesn't change the key, so it doesn't refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, request, meReady]);

  // The map mounts once the first answer has painted (a frame, then a task: after the
  // paint), or after MAP_WAIT_MS. It fills in behind the sheet, which doesn't move.
  const [showMap, setShowMap] = useState(false);
  const firstAnswer = !!(today || todayError || meError);
  const hasLoc = loc !== null;
  useEffect(() => {
    if (showMap || !hasLoc) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    let raf: number | undefined;
    if (firstAnswer) raf = requestAnimationFrame(() => (t = setTimeout(() => setShowMap(true), 0)));
    else t = setTimeout(() => setShowMap(true), MAP_WAIT_MS);
    return () => {
      if (raf !== undefined) cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [showMap, hasLoc, firstAnswer]);

  // Error reports start after the first answer too (lib/errors.ts).
  useEffect(() => {
    if (firstAnswer) startErrorReportsWhenIdle();
  }, [firstAnswer]);

  // While areas are being surveyed, check back until the ingest-worker finishes. Every
  // finished request, failed or not, schedules the next check, up to SURVEY_MAX_MS.
  // After a 429 the next check waits as long as the API asked.
  const surveying = (today?.surveying?.pending.length ?? 0) > 0;
  const pollDelay =
    todayError instanceof ApiError && todayError.retryAfterS
      ? Math.max(SURVEY_POLL_MS, todayError.retryAfterS * 1000)
      : SURVEY_POLL_MS;
  useEffect(() => {
    if (!surveying || surveyOverdue || loading) return;
    const t = setTimeout(() => {
      if (surveyStart !== null && Date.now() - surveyStart > SURVEY_MAX_MS) setSurveyOverdue(true);
      else setReloads((n) => n + 1);
    }, pollDelay);
    return () => clearTimeout(t);
  }, [surveying, surveyOverdue, loading, surveyStart, answered, pollDelay]);

  // Each quest offered, once (refreshes and survey polls hand back the same one).
  const offered = useRef(new Set<string>());
  const offer = today?.quest?.status === "offered" ? today.quest : null;
  useEffect(() => {
    if (!offer || offered.current.has(offer.id)) return;
    offered.current.add(offer.id);
    track("quest_offered", questProps(offer.place));
  }, [offer]);

  const reload = () => setReloads((n) => n + 1);
  const retryMe = () => {
    setMeError(null);
    setMeTries((n) => n + 1);
  };
  const keepSurveying = () => {
    setSurveyOverdue(false);
    // eslint-disable-next-line react-hooks/purity -- runs on a tap, never while rendering
    setSurveyStart(Date.now());
    reload();
  };

  const act = async (action: QuestAction) => {
    if (!today?.quest) return;
    const quest = today.quest;
    const questId = quest.id;
    const placeName = quest.place.name;
    setBusy(true);
    setActionError(null);
    setCheckIn(null);
    setSetAside(null);
    try {
      // Checking in sends where you are; the API only accepts it near the place. The
      // map's position can be stale or coarse, so take one fresh, precise reading
      // first (not for a ?at= override: that's the position on purpose).
      let body: { lat: number; lng: number; accuracy?: number } | undefined;
      if (action === "complete") {
        let fix = null;
        if (latestLoc.current?.source !== "override") {
          setFixing(true);
          fix = await getPreciseFix();
          setFixing(false);
        }
        const map = latestLoc.current;
        // The map's stand-in spot isn't where they are, so it's never sent as if it were.
        // Only the demo account may: the API simulates its check-ins from anywhere.
        if (!fix && (!map || (map.source === "demo" && !me?.demo))) {
          track("checkin_attempted", { result: "no_location", simulated: false });
          setCheckIn({
            tone: "rejected",
            label: "Not checked in",
            text: needsLocation(map?.reason),
            action: { label: "try again", onClick: () => act("complete") },
          });
          return;
        }
        const at = fix ?? map!;
        body = { lat: at.lat, lng: at.lng, accuracy: at.accuracyM };
      }
      const res = await api<{ simulated?: boolean; distanceM?: number } | null>(`/quests/${questId}/${action}`, {
        method: "POST",
        body: body && JSON.stringify(body),
      });
      if (action === "accept") track("quest_accepted", questProps(quest.place));
      if (action === "skip") track("quest_skipped", questProps(quest.place));
      if (action === "not-today") track("quest_not_today", questProps(quest.place));
      if (action === "complete") track("checkin_attempted", { result: "checked_in", simulated: !!res?.simulated });
      if (action === "not-today") setSetAside(questId);
      if (action === "complete") {
        if (res?.simulated) {
          setWasOpenLocal((s) => ({ ...s, [questId]: "off" }));
          setWorthItLocal((s) => ({ ...s, [questId]: "off" }));
        }
        setCheckIn(checkedIn(placeName, res));
        setFinished({ ...quest, status: "completed" });
        setStampSlam(true);
      }
      reload();
    } catch (e) {
      if (action === "complete") track("checkin_attempted", { result: checkinFailure(e), simulated: false });
      // A rejected check-in (too far, or a fix too rough to tell) shows in the sheet, by
      // "I went", and is worth another go after a few steps or with precise location on.
      if (action === "complete" && e instanceof ApiError && e.status === 422) {
        setCheckIn({
          tone: "rejected",
          label: "Not checked in",
          text: describeError(e),
          action: { label: "check again", onClick: () => act("complete") },
        });
      } else {
        setActionError({ text: describeError(e), retry: null });
      }
    } finally {
      setFixing(false);
      setBusy(false);
    }
  };

  // Sends the answer. A 404/405 (an older API) or 409 (a simulated check-in) means this
  // isn't a question to ask: it goes quietly. Anything else rejects, and the sheet says so.
  const answerWasOpen = async (questId: string, answer: WasOpenAnswer) => {
    try {
      await postWasOpen(api, questId, answer);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 405 || e.status === 409)) {
        setWasOpenLocal((s) => ({ ...s, [questId]: "off" }));
        return;
      }
      throw e;
    }
    track("was_open_answered", { answer });
    setWasOpenLocal((s) => ({ ...s, [questId]: answer }));
  };

  const answerWorthIt = async (questId: string, answer: WorthItAnswer) => {
    try {
      await postWorthIt(api, questId, answer);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 405 || e.status === 409)) {
        setWorthItLocal((s) => ({ ...s, [questId]: "off" }));
        return;
      }
      throw e;
    }
    setWorthItLocal((s) => ({ ...s, [questId]: answer }));
  };

  const giveReason = async (reason: SkipReason) => {
    if (!setAside) return;
    setBusy(true);
    try {
      await api(`/quests/${setAside}/reason`, { method: "POST", body: JSON.stringify({ reason }) });
      track("not_today_reason", { reason });
    } catch (e) {
      setActionError({ text: describeError(e), retry: null });
    } finally {
      setSetAside(null);
      setBusy(false);
    }
  };

  /**
   * "not today" for a look that asks why first: nothing is sent until there's a reason, then
   * the skip and the reason go together. True once the quest is set aside, reason or not.
   */
  const setAsideBecause = async (reason: SkipReason): Promise<boolean> => {
    if (!today?.quest) return false;
    const { id, place } = today.quest;
    setBusy(true);
    setActionError(null);
    setCheckIn(null);
    setSetAside(null);
    try {
      await api(`/quests/${id}/not-today`, { method: "POST" });
    } catch (e) {
      setActionError({ text: describeError(e), retry: null });
      setBusy(false);
      return false;
    }
    track("quest_not_today", questProps(place));
    reload();
    await sendReason(id, reason);
    return true;
  };
  const sendReason = async (questId: string, reason: SkipReason) => {
    setBusy(true);
    setActionError(null);
    try {
      await api(`/quests/${questId}/reason`, { method: "POST", body: JSON.stringify({ reason }) });
      track("not_today_reason", { reason });
    } catch (e) {
      setActionError({
        text: `Set aside for today, but your reason wasn't saved. ${describeError(e)}`,
        retry: () => void sendReason(questId, reason),
      });
    } finally {
      setBusy(false);
    }
  };

  // What the map and the card show: the finished quest alone, or today's quest and leads.
  const quest = finished ?? today?.quest ?? null;
  // Asked of a completed quest this account hasn't answered for. The API that has the
  // question always sends `wasOpen` (null until answered); an older one omits it, and only
  // `null` counts (a quest completed this visit keeps the field it was loaded with).
  // Only once `me` has loaded, and never the shared demo account: its check-ins are mostly simulated, which the API
  // refuses, and a quest that loads already done doesn't say whether it was.
  const local = quest ? wasOpenLocal[quest.id] : undefined;
  const wasOpen =
    quest?.status === "completed" && me && !me.demo && local !== "off" && (local || quest.wasOpen === null)
      ? { answer: local ?? null, onAnswer: (a: WasOpenAnswer) => answerWasOpen(quest.id, a) }
      : null;
  // Not asked once they've said it wasn't open: there was nothing to rate.
  const worthLocal = quest ? worthItLocal[quest.id] : undefined;
  const closed = local === "no" || quest?.wasOpen === "no";
  const worthIt =
    quest?.status === "completed" && me && !me.demo && !closed && worthLocal !== "off" && (worthLocal || quest.worthIt === null)
      ? {
          answer: worthLocal ?? null,
          onAnswer: (a: WorthItAnswer) => answerWorthIt(quest.id, a),
          onSkip: () => setWorthItLocal((s) => ({ ...s, [quest.id]: "off" })),
        }
      : null;
  const deck: DeckItem[] = finished ? [] : (today?.deck ?? []);
  const selected = finished ? null : selectedId;

  // A failed refresh while a deck is already on screen: keep the deck, say so above it.
  const banner: Banner | null = actionError
    ? { text: actionError.text, retry: actionError.retry, label: "try again", pending: busy, dismiss: () => setActionError(null) }
    : today && todayError
      ? { text: describeError(todayError), retry: reload, label: "retry", pending: loading, dismiss: () => setTodayError(null) }
      : null;

  return {
    shown: whatToShow({
      me, meError, loc, today, todayError, loading, surveying, surveyOverdue,
      hasQuest: !!quest || deck.length > 0,
      completed: quest?.status === "completed",
      retryMe, reload, keepSurveying,
    }),

    /** The account, for its menu: null while it loads or if it can't. */
    account: meError ? null : me,
    demo: !!me?.demo,
    /** Where distances are measured from. Not always where they are (`source: "demo"`). */
    loc,
    retryLocation: location.retry,
    locating: location.retrying,

    // The quest and its leads. `selectedId` is the one being looked at (null: the quest).
    quest,
    deck,
    selectedId: selected,
    select: setSelectedId,
    act,
    setAsideBecause,
    busy,

    /** The last check-in's result. */
    checkIn: checkIn && checkIn.action ? { ...checkIn, action: { ...checkIn.action, pending: busy } } : checkIn,
    dismissCheckIn: () => setCheckIn(null),
    /** Play the stamp once; call `stampSlammed` as it starts. */
    stampSlam,
    stampSlammed: () => setStampSlam(false),
    // The two optional questions about a finished quest: null when not to ask.
    wasOpen,
    worthIt,

    // Notices beside the card.
    /** Taking a precise reading for a check-in. */
    fixing,
    survey: surveying ? { count: today!.surveying!.pending.length, overdue: surveyOverdue } : null,
    /** After "not today": the optional reason (SKIP_REASONS). */
    whyNot: setAside ? { questId: setAside, give: giveReason, dismiss: () => setSetAside(null) } : null,
    banner,

    /** The first answer has painted: the map may start. It must never hold up the card. */
    showMap: showMap && loc !== null,
  };
}

function whatToShow({ me, meError, loc, today, todayError, loading, surveying, surveyOverdue, hasQuest, completed, retryMe, reload, keepSurveying }: {
  me: Me | null;
  meError: unknown;
  loc: Located | null;
  today: Today | null;
  todayError: unknown;
  loading: boolean;
  surveying: boolean;
  surveyOverdue: boolean;
  /** There's a quest or a lead to show. */
  hasQuest: boolean;
  completed: boolean;
  retryMe: () => void;
  reload: () => void;
  keepSurveying: () => void;
}): Shown {
  if (me && !me.onboarded) return { kind: "onboarding" };
  if (!loc) return { kind: "locating", role: "status", label: "finding you…", placeholder: true };
  if (meError && !me) {
    return {
      kind: "me-error", role: "alert", label: "couldn't load your journal",
      body: describeError(meError), action: { text: "retry", onClick: retryMe },
    };
  }
  if (!today && todayError) {
    return {
      kind: "today-error", role: "alert", label: "couldn't load your quest", body: describeError(todayError),
      action: { text: loading ? "retrying…" : "retry", onClick: reload, disabled: loading },
    };
  }
  if (!today) return { kind: "loading", role: "status", label: "loading your quest…", placeholder: true };
  if (surveying && !today.deck.length && !completed) {
    return surveyOverdue
      ? {
          kind: "survey-overdue", role: "status", label: "taking longer than usual",
          body: "This area is still being surveyed. Check again in a bit, or try somewhere else.",
          action: { text: "check again", onClick: keepSurveying },
        }
      : {
          kind: "surveying", role: "status", label: "uncharted territory",
          body: "Nobody's mapped this area yet. Surveying it now; your quest appears here in a minute or so.",
        };
  }
  if (hasQuest) return { kind: "quest" };
  // Nothing loaded here, and the API won't load it: Larper covers one city.
  if ((today.surveying?.outside?.length ?? 0) > 0 && !surveying) {
    return me?.demo
      ? {
          kind: "outside-demo", role: "status", label: "outside the demo area",
          body: "This demo covers New York City. Try it from Washington Square instead.",
          action: { text: "go to the demo area", onClick: () => window.location.assign(demoAreaUrl()) },
        }
      : {
          kind: "outside-city", role: "status", label: "outside New York City",
          body: "Larper covers New York City so far. You can look around Midtown in the meantime.",
          action: seeMidtown,
        };
  }
  // Nothing here. Asking again gives the same answer (a failed survey is retried
  // within the hour), so the action goes where there is something: Midtown.
  return {
    kind: "empty", role: "status", label: "uncharted",
    body: today.surveying?.failed.length
      ? "Couldn't survey this area just now. Larper tries again within the hour."
      : "Nothing quest-worthy within reach here. Try somewhere livelier.",
    action: isMidtown(loc) ? undefined : seeMidtown,
  };
}

// What a successful check-in says. The shared demo account checks in from anywhere (its
// visitors are mostly far from the demo area); the API marks that one simulated, and so
// does this, plainly.
export function checkedIn(place: string, res: { simulated?: boolean; distanceM?: number } | null): SheetNote {
  if (res?.simulated) {
    const away = res.distanceM !== undefined ? `You're ${formatDistance(res.distanceM)} from ${place}, so` : "You're not at the door, so";
    return {
      tone: "simulated",
      label: "Simulated check-in · demo account",
      text: `${away} the demo pretended you arrived. With your own account, you check in at the door.`,
    };
  }
  return { tone: "done", label: "Checked in", text: `${place} is in your journal.` };
}

// Why a check-in can't start: there's no position to send.
export function needsLocation(reason?: DemoReason): string {
  if (reason === "denied") return "Checking in needs your location, and it's off for this site. Allow it in your browser's settings, then try again.";
  if (reason === "no-gps") return "Checking in needs your location, and this device doesn't have one. Open Larper on your phone to check in.";
  return "Checking in needs your location, and your device couldn't get it. Check that location is on, or step outside, then try again.";
}

// Why a check-in didn't go through, for analytics: the geofence's two refusals (a 422
// with the API's code), or anything else.
export function checkinFailure(e: unknown): CheckinResult {
  if (e instanceof ApiError && e.status === 422 && (e.code === "too_far" || e.code === "too_rough")) return e.code;
  return "failed";
}
