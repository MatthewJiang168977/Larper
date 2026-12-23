import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { cloneElement, forwardRef, type ReactElement, type ReactNode, useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Located } from "@/hooks/use-location";
import { ApiError, type Me, type Today } from "@/lib/api";
import { QuestHome } from "./quest-home";
import { checkedIn, demoAccountLocation, MAP_WAIT_MS, SKIP_REASONS, SURVEY_MAX_MS, SURVEY_POLL_MS } from "./use-quest-screen";

vi.mock("@/app/larper-os", () => ({ larperOsClassName: "larper-os" }));

// --- the component's world, replaced -------------------------------------------

type UserButtonProps = { appearance?: unknown; userProfileMode?: string; userProfileUrl?: string };
const userButton = vi.fn<(props: UserButtonProps) => null>(() => null);
const signOut = vi.fn();
let clerkUser: { hasImage: boolean; firstName: string | null; lastName: string | null } | null = null;
vi.mock("@clerk/nextjs", () => ({
  UserButton: Object.assign((p: UserButtonProps) => userButton(p), {
    MenuItems: ({ children }: { children?: ReactNode }) => <>{children}</>,
    Link: () => null,
    Action: () => null,
  }),
  SignOutButton: ({ children }: { children: ReactElement<{ onClick?: () => void }> }) =>
    cloneElement(children, { onClick: signOut }),
  useUser: () => ({ user: clerkUser }),
}));
// The WebGL map: a stand-in that keeps the props it got and marks where it sits in the page.
const mapProps = vi.hoisted(() => ({ last: null as Record<string, unknown> | null }));
vi.mock("next/dynamic", () => ({
  default: () =>
    function QuestMap(p: Record<string, unknown>) {
      mapProps.last = p;
      return <div data-testid="map" />;
    },
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

let location: Located | null;
let retrying = false;
const retryLocation = vi.fn();
vi.mock("@/hooks/use-location", () => ({ useLocation: () => ({ loc: location, retry: retryLocation, retrying }) }));

// One stable api function (it's an effect dependency), answering from `routes`.
type Route = (path: string, init?: RequestInit) => Promise<unknown>;
const routes: Record<string, Route> = {};
const calls: string[] = [];
const bodies: { path: string; body: unknown }[] = [];
const api = vi.fn((path: string, init?: RequestInit) => {
  calls.push(path);
  if (init?.body) bodies.push({ path, body: JSON.parse(String(init.body)) });
  const route = Object.keys(routes).find((p) => path.startsWith(p));
  return route ? routes[route](path, init) : Promise.reject(new Error(`no route for ${path}`));
});
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  useApi: () => api,
}));

// Analytics (lib/analytics.ts): what would be recorded.
const tracked = vi.hoisted(() => ({ events: [] as [string, unknown?][], demo: [] as boolean[] }));
vi.mock("@/lib/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/analytics")>()),
  track: (event: string, props?: unknown) => void tracked.events.push(props === undefined ? [event] : [event, props]),
  setDemo: (d: boolean) => void tracked.demo.push(d),
}));

// The fresh check-in reading: each test decides what it returns (default: none).
const preciseFix = vi.fn<() => Promise<{ lat: number; lng: number; accuracyM: number } | null>>();
vi.mock("@/lib/precise-fix", () => ({ getPreciseFix: () => preciseFix() }));

// What the stand-in sheet's "Answer yes" came to.
const answerResult: string[] = [];

// The peek height the stand-in sheet reports.
const SHEET_PEEK = 333;

// The sheet has its own tests (quest-sheet.test.tsx); here it only has to show what it
// got and act, and report what it covers the way the real one does.
vi.mock("./quest-sheet", () => ({
  QuestSheet: forwardRef<
    HTMLDivElement,
    {
      quest: Today["quest"];
      deck: Today["deck"];
      onAction: (a: string) => void;
      busy: boolean;
      topLimit: number;
      onCoveredChange: (c: { bottom: number; right: number }) => void;
      note?: { tone: string; label: string; text: string; action?: { label: string; onClick: () => void; pending?: boolean } } | null;
      onDismissNote?: () => void;
      demo?: boolean;
      stampSlam?: boolean;
      onStampSlammed?: () => void;
      onSnapChange?: (s: "peek" | "full") => void;
      wasOpen?: { answer: string | null; onAnswer: (a: "yes" | "no" | "didnt_check") => Promise<void> } | null;
      worthIt?: { answer: string | null; onAnswer: (a: "yes" | "meh" | "no") => Promise<void>; onSkip: () => void } | null;
    }
  >(function QuestSheet({ quest, deck, onAction, busy, topLimit, onCoveredChange, note, onDismissNote, demo, stampSlam, onStampSlammed, onSnapChange, wasOpen, worthIt }, ref) {
    useEffect(() => onCoveredChange({ bottom: SHEET_PEEK, right: 0 }), [onCoveredChange]);
    return (
      <section ref={ref} data-top-limit={topLimit}>
        {note && (
          <div role={note.tone === "rejected" ? "alert" : "status"} data-tone={note.tone}>
            <p>{note.label}</p>
            <p>{note.text}</p>
            {note.action && (
              <button onClick={note.action.onClick} disabled={note.action.pending}>
                {note.action.label}
              </button>
            )}
            <button aria-label="Dismiss" className="hit-target" onClick={onDismissNote}>
              ×
            </button>
          </div>
        )}
        <p>quest: {quest?.place.name ?? "none"}</p>
        <p>deck: {deck.length}</p>
        <p>status: {quest?.status ?? "none"}</p>
        <p>busy: {String(busy)}</p>
        <p>demo: {String(!!demo)}</p>
        <p>slam: {String(!!stampSlam)}</p>
        <p>was open: {wasOpen ? `asked (${wasOpen.answer ?? "unanswered"})` : "not asked"}</p>
        <button onClick={() => wasOpen?.onAnswer("yes").then(() => void answerResult.push("ok"), () => void answerResult.push("failed"))}>
          Answer yes
        </button>
        <p>worth it: {worthIt ? `asked (${worthIt.answer ?? "unanswered"})` : "not asked"}</p>
        <button onClick={() => void worthIt?.onAnswer("meh")}>Worth meh</button>
        <button onClick={() => worthIt?.onSkip()}>Worth skip</button>
        <button onClick={onStampSlammed}>Slammed</button>
        <button onClick={() => onAction("accept")}>Accept</button>
        <button onClick={() => onAction("complete")}>I went</button>
        <button onClick={() => onAction("not-today")}>Set aside</button>
        <button onClick={() => onAction("skip")}>Skip</button>
        <button onClick={() => onSnapChange?.("full")}>Open sheet</button>
        <button onClick={() => onSnapChange?.("peek")}>Close sheet</button>
      </section>
    );
  }),
}));

// --- fixtures -------------------------------------------------------------------

const HERE: Located = { lat: 40.7295, lng: -73.9965, source: "gps", accuracyM: 20 };
const demoSpot = (reason: Located["reason"]): Located => ({ lat: 40.7308, lng: -73.9973, source: "demo", reason });
const ME: Me = { id: "u1", onboarded: true, topTags: [] };
const place = (name: string) => ({
  id: name,
  name,
  lat: 40.73,
  lng: -73.99,
  category: "cafe",
  tags: [],
  distanceM: 100,
  website: null,
  instagram: null,
  phone: null,
});
const reasons = { liked: [], rarest: null, indie: false };
const withQuest: Today = {
  quest: { id: "q1", status: "offered", score: 1, reasons, createdAt: "", place: place("Cafe Uno") },
  deck: [{ score: 0.5, reasons, place: place("Bar Dos") }],
  cache: "miss",
  surveying: null,
};
const empty: Today = { quest: null, deck: [], cache: "miss", surveying: null };
const surveyingEmpty: Today = { ...empty, surveying: { pending: ["dr72h"], failed: [] } };

const ok = (v: unknown) => () => Promise.resolve(v);
const fail = (e: unknown) => () => Promise.reject(e);
const never = () => new Promise<never>(() => {});
const todayCalls = () => calls.filter((c) => c.startsWith("/quests/today")).length;

// window.location.assign, caught for the length of `run`.
async function catchAssign(run: (assign: ReturnType<typeof vi.fn>) => Promise<void>) {
  const assign = vi.fn();
  const real = window.location;
  Object.defineProperty(window, "location", { configurable: true, value: { ...real, assign } });
  try {
    await run(assign);
  } finally {
    Object.defineProperty(window, "location", { configurable: true, value: real });
  }
}
const MIDTOWN_URL = `${window.location.origin}/?at=40.7549,-73.984`;

// Lets pending promises settle and React re-render, with fake or real timers.
const settle = () => act(async () => {});
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  location = HERE;
  clerkUser = null;
  userButton.mockClear();
  signOut.mockClear();
  retrying = false;
  retryLocation.mockClear();
  preciseFix.mockReset();
  preciseFix.mockResolvedValue(null);
  bodies.length = 0;
  calls.length = 0;
  tracked.events.length = 0;
  tracked.demo.length = 0;
  answerResult.length = 0;
  for (const k of Object.keys(routes)) delete routes[k];
  routes["/me"] = ok(ME);
});

describe("QuestHome: never stuck on 'Surveying…'", () => {
  it("says 'Finding you…' until there's a location", async () => {
    location = null;
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("finding you…")).toBeTruthy();
    expect(todayCalls()).toBe(0);
  });

  it("loads in the sheet's shell: a status card with an outline of the peek", async () => {
    routes["/quests/today"] = never;
    render(<QuestHome />);
    await settle();
    const card = screen.getByTestId("state-card");
    expect(card.getAttribute("role")).toBe("status");
    expect(card.textContent).toContain("loading your quest…");
    expect(screen.getByTestId("peek-outline").getAttribute("aria-hidden")).toBe("true");
  });

  it("says 'Loading your quest…', not 'Surveying', while the request is in flight", async () => {
    routes["/quests/today"] = never;
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("loading your quest…")).toBeTruthy();
    expect(screen.queryByText(/Surveying/)).toBeNull();
  });

  it("shows an error with Retry when /me fails, and recovers", async () => {
    routes["/me"] = fail(new ApiError("boom", 503));
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("couldn't load your journal")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("Something went wrong on our end.");
    expect(screen.queryByText(/Surveying|Loading your quest/)).toBeNull();

    routes["/me"] = ok(ME);
    fireEvent.click(screen.getByText("retry"));
    await settle();
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
  });

  it("shows an error with Retry when /quests/today fails, and recovers", async () => {
    routes["/quests/today"] = fail(new ApiError("Internal server error", 500));
    render(<QuestHome />);
    await settle();
    expect(screen.getByRole("alert").textContent).toContain("couldn't load your quest");
    expect(screen.getByText("Something went wrong on our end.")).toBeTruthy();
    expect(screen.queryByTestId("peek-outline")).toBeNull();

    routes["/quests/today"] = ok(withQuest);
    fireEvent.click(screen.getByText("retry"));
    await settle();
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says the server is slow when the request times out", async () => {
    routes["/quests/today"] = fail(new ApiError("timed out", 0, "timeout"));
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("The server is taking too long to answer.")).toBeTruthy();
    expect(screen.getByText("retry")).toBeTruthy();
  });

  it("when nothing is nearby, offers Midtown's quests instead of asking the same again", async () => {
    routes["/quests/today"] = ok(empty);
    await catchAssign(async (assign) => {
      render(<QuestHome />);
      await settle();
      expect(screen.getByRole("status").textContent).toContain("Nothing quest-worthy within reach here. Try somewhere livelier.");
      expect(screen.queryByText("try again")).toBeNull();
      const before = todayCalls();
      fireEvent.click(screen.getByRole("button", { name: "see Midtown's quests" }));
      expect(assign).toHaveBeenCalledWith(MIDTOWN_URL);
      expect(todayCalls()).toBe(before);
    });
  });

  it("offers nothing when it's Midtown that's empty", async () => {
    routes["/quests/today"] = ok(empty);
    location = { lat: 40.7549, lng: -73.984, source: "override" };
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("uncharted")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "see Midtown's quests" })).toBeNull();
  });

  it("says the survey failed when the area's ingest is dead, and when it's tried again", async () => {
    routes["/quests/today"] = ok({ ...empty, surveying: { pending: [], failed: ["dr72h"] } });
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("Couldn't survey this area just now. Larper tries again within the hour.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "see Midtown's quests" })).toBeTruthy();
  });

  it("polls while surveying and shows the quest once the area lands", async () => {
    vi.useFakeTimers();
    routes["/quests/today"] = ok(surveyingEmpty);
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("uncharted territory")).toBeTruthy();
    expect(screen.getByTestId("notices").textContent).toContain("Surveying the area");

    await advance(SURVEY_POLL_MS);
    expect(todayCalls()).toBe(2);

    routes["/quests/today"] = ok(withQuest);
    await advance(SURVEY_POLL_MS);
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    const after = todayCalls();
    await advance(SURVEY_POLL_MS * 3);
    expect(todayCalls()).toBe(after); // done surveying: no more polls
  });

  it("keeps polling through a failed poll, with the error shown", async () => {
    vi.useFakeTimers();
    routes["/quests/today"] = ok(surveyingEmpty);
    render(<QuestHome />);
    await settle();

    routes["/quests/today"] = fail(new ApiError("Bad gateway", 502));
    await advance(SURVEY_POLL_MS);
    expect(screen.getByRole("alert").textContent).toContain("Something went wrong on our end.");
    expect(screen.getByText("uncharted territory")).toBeTruthy(); // the last good answer stays

    routes["/quests/today"] = ok(withQuest);
    await advance(SURVEY_POLL_MS);
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("after a 429, waits as long as the API asks before polling again", async () => {
    vi.useFakeTimers();
    routes["/quests/today"] = ok(surveyingEmpty);
    render(<QuestHome />);
    await settle();

    const limited = "Too many requests. Try again in 30 s.";
    routes["/quests/today"] = fail(new ApiError(limited, 429, "http", "rate_limited", 30));
    await advance(SURVEY_POLL_MS);
    expect(screen.getByRole("alert").textContent).toContain(limited);
    const after = todayCalls();

    routes["/quests/today"] = ok(withQuest);
    await advance(29_000);
    expect(todayCalls()).toBe(after); // not every 4 s
    await advance(1_000);
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
  });

  it("stops polling after SURVEY_MAX_MS and offers Check again", async () => {
    vi.useFakeTimers();
    routes["/quests/today"] = ok(surveyingEmpty); // the ingest never finishes
    render(<QuestHome />);
    await settle();

    // One poll at a time, so React re-arms the next one between ticks.
    for (let t = 0; t <= SURVEY_MAX_MS + SURVEY_POLL_MS; t += SURVEY_POLL_MS) await advance(SURVEY_POLL_MS);
    expect(screen.getByText("taking longer than usual")).toBeTruthy();
    expect(screen.getByTestId("notices").textContent).toContain("Still surveying");
    const stopped = todayCalls();
    await advance(SURVEY_POLL_MS * 5);
    expect(todayCalls()).toBe(stopped);

    routes["/quests/today"] = ok(withQuest);
    fireEvent.click(screen.getByText("check again"));
    await settle();
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
  });

  it("shows an action's error with Dismiss and clears it on the next action", async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = fail(new ApiError("You're 360 ft away", 422));
    render(<QuestHome />);
    await settle();

    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(screen.getByRole("alert").textContent).toContain("You're 360 ft away");
    fireEvent.click(screen.getByLabelText("Dismiss"));
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(screen.getByRole("alert")).toBeTruthy();
    routes["/quests/q1/complete"] = ok({});
    fireEvent.click(screen.getByText("I went"));
    expect(screen.queryByRole("alert")).toBeNull(); // cleared as the next action starts
  });
});

describe("QuestHome: the first quest, fast", () => {
  // /me, held until the test answers it.
  const heldMe = () => {
    let answer!: (m: Me) => void;
    let failWith!: (e: unknown) => void;
    routes["/me"] = () => new Promise((resolve, reject) => ((answer = resolve), (failWith = reject)));
    return { answer: (m: Me) => answer(m), fail: (e: unknown) => failWith(e) };
  };

  it("asks for today's quest without waiting for /me, and shows it once /me is in", async () => {
    const me = heldMe();
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(calls).toEqual(["/me", "/quests/today?lat=40.7295&lng=-73.9965"]);
    expect(screen.queryByText("quest: Cafe Uno")).toBeNull(); // not before /me

    me.answer(ME);
    await settle();
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    expect(todayCalls()).toBe(1); // /me landing doesn't ask again
  });

  it("drops the deck and goes to onboarding when /me says the account isn't onboarded", async () => {
    const me = heldMe();
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    me.answer({ ...ME, onboarded: false });
    await settle();
    expect(screen.getByText("Set your vibes")).toBeTruthy();
    expect(screen.queryByText("quest: Cafe Uno")).toBeNull();
    expect(todayCalls()).toBe(1);
  });

  it("keeps the answer through a failed /me, and shows it after Retry without asking again", async () => {
    const me = heldMe();
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    me.fail(new ApiError("boom", 503));
    await settle();
    expect(screen.getByText("couldn't load your journal")).toBeTruthy();

    routes["/me"] = ok(ME);
    fireEvent.click(screen.getByText("retry"));
    await settle();
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    expect(todayCalls()).toBe(1);
  });

  it("waits for /me on the demo spot, which is Midtown for the demo account only", async () => {
    location = demoSpot("denied");
    const me = heldMe();
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(todayCalls()).toBe(0);
    me.answer({ ...ME, demo: true });
    await settle();
    expect(calls.filter((c) => c.startsWith("/quests/today"))).toEqual(["/quests/today?lat=40.7549&lng=-73.984"]);
  });

  it("the demo account from outside the region still goes to Midtown when its first answer beat /me", async () => {
    const me = heldMe();
    location = { lat: 41.88, lng: -87.63, source: "gps", accuracyM: 20 };
    routes["/quests/today"] = (path) =>
      Promise.resolve(
        path.includes("40.7549") ? withQuest : { ...empty, surveying: { pending: [], failed: [], outside: ["dr5ru"] } },
      );
    render(<QuestHome />);
    await settle();
    expect(todayCalls()).toBe(1);
    me.answer({ ...ME, demo: true });
    await settle();
    await settle();
    expect(calls.filter((c) => c.startsWith("/quests/today"))).toEqual([
      "/quests/today?lat=41.88&lng=-87.63",
      "/quests/today?lat=40.7549&lng=-73.984",
    ]);
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
  });

  it("starts the map only once the sheet is on screen, a frame later", async () => {
    // Fake timers: the "frame later" is an animation frame, then a zero timeout, both driven
    // by the fake clock (the setup file restores real timers after each test).
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"] });
    let answer!: (t: Today) => void;
    routes["/quests/today"] = () => new Promise((resolve) => (answer = resolve));
    render(<QuestHome />);
    await settle();
    expect(screen.queryByTestId("map")).toBeNull();

    answer(withQuest);
    await settle();
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    expect(screen.queryByTestId("map")).toBeNull(); // not in the sheet's own frame
    await advance(50); // a frame (16 ms) plus the zero timeout, with room to spare
    expect(screen.getByTestId("map")).toBeTruthy();
  });

  it("starts the map anyway when the answer is slow", async () => {
    vi.useFakeTimers();
    routes["/quests/today"] = never;
    render(<QuestHome />);
    await settle();
    await advance(MAP_WAIT_MS - 1);
    expect(screen.queryByTestId("map")).toBeNull();
    await advance(1);
    expect(screen.getByTestId("map")).toBeTruthy();
    expect(screen.getByText("loading your quest…")).toBeTruthy();
  });

  it("starts the map behind an error card too", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"] });
    routes["/quests/today"] = fail(new ApiError("Internal server error", 500));
    render(<QuestHome />);
    await settle();
    await advance(50);
    expect(screen.getByText("couldn't load your quest")).toBeTruthy();
    expect(screen.getByTestId("map")).toBeTruthy();
  });
});

describe("QuestHome: the map's stand-in area is labelled as such", () => {
  // The chip itself has its own tests (demo-notice.test.tsx); here, that QuestHome shows
  // it at the right times, with the right account's wording.
  beforeEach(() => sessionStorage.clear());

  it("says which area is showing and offers your location when the fallback kicks in", async () => {
    location = demoSpot("waiting");
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    const notice = screen.getByRole("region", { name: "Map area" });
    expect(notice.textContent).toContain("Washington Square");
    expect(notice.textContent).toContain("We couldn't find you yet.");
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy(); // the stand-in deck still works

    fireEvent.click(screen.getByText("use my location"));
    expect(retryLocation).toHaveBeenCalledTimes(1);
  });

  it("never says 'demo' to a regular account", async () => {
    location = demoSpot("denied");
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(screen.queryByRole("region", { name: "Demo area" })).toBeNull();
    expect(screen.getByRole("region", { name: "Map area" }).textContent).not.toMatch(/demo/i);
  });

  it("tells a user who denied location how to turn it back on", async () => {
    location = demoSpot("denied");
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(screen.getByRole("region", { name: "Map area" }).textContent).toContain("Allow it in your browser's settings");
    expect(screen.getByText("use my location")).toBeTruthy();
  });

  it("shows the retry as in progress, and none at all without GPS", async () => {
    location = demoSpot("waiting");
    retrying = true;
    routes["/quests/today"] = ok(withQuest);
    const { unmount } = render(<QuestHome />);
    await settle();
    expect((screen.getByText("looking…") as HTMLButtonElement).disabled).toBe(true);
    unmount();

    location = demoSpot("no-gps");
    retrying = false;
    render(<QuestHome />);
    await settle();
    expect(screen.getByRole("region", { name: "Map area" })).toBeTruthy();
    expect(screen.queryByText("use my location")).toBeNull();
  });

  it("shows no notice for a real fix", async () => {
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(screen.queryByRole("region", { name: "Map area" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Demo area" })).toBeNull();
  });

  it("doesn't refetch the deck when only the location's note changes", async () => {
    location = demoSpot("waiting");
    routes["/quests/today"] = ok(withQuest);
    const { rerender } = render(<QuestHome />);
    await settle();
    const before = todayCalls();
    location = demoSpot("denied"); // same coordinates, new object
    rerender(<QuestHome />);
    await settle();
    expect(todayCalls()).toBe(before);
  });
});

describe("QuestHome: touch targets", () => {
  it("applies the menu item styling to the Clerk trigger and Journal link", async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = fail(new ApiError("You're 360 ft away", 422));
    render(<QuestHome />);
    await settle();
    expect(userButton).toHaveBeenLastCalledWith({
      children: expect.anything(),
      appearance: {
        elements: expect.objectContaining({
          userButtonTrigger: "larper-quest-menu-link larper-quest-clerk-trigger",
          userButtonBox: "larper-quest-clerk-trigger-avatar",
          userButtonPopoverCard: "larper-os larper-os-account-menu",
          userButtonPopoverActionButton: "larper-os-account-menu-action",
          userButtonPopoverFooter: "larper-os-account-menu-footer",
        }),
      },
      userProfileMode: "navigation",
      userProfileUrl: "/account",
    });
    expect(screen.getByRole("link", { name: "journal" }).classList).toContain("larper-quest-menu-link");

    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(screen.getByLabelText("Dismiss").classList).toContain("hit-target");
  });

  it("keeps the menu trigger styling and draws initials inside the popover", async () => {
    clerkUser = { hasImage: false, firstName: "Ada", lastName: "Byron" };
    render(<QuestHome />);
    await settle();
    const { appearance } = userButton.mock.lastCall![0] as {
      appearance: { elements: Record<string, unknown> };
    };
    expect(appearance.elements.userButtonTrigger).toContain("larper-quest-menu-link");
    expect(appearance.elements.userButtonPopoverCard).toBe("larper-os larper-os-account-menu");
    expect(appearance.elements.avatarImage).toEqual({ display: "none" });
    expect(appearance.elements.avatarBox).toMatchObject({ "&::after": { content: '"AB"' } });
  });

  it("offers only sign out for the demo, wired to Clerk", async () => {
    routes["/me"] = ok({ ...ME, demo: true });
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(userButton).not.toHaveBeenCalled();

    const trigger = screen.getByRole("button", { name: "account" });
    fireEvent.click(trigger);
    const action = screen.getByRole("button", { name: "sign out" });
    expect(screen.queryByText(/manage account/i)).toBeNull();
    action.focus();
    fireEvent.keyDown(action, { key: "Escape" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("button", { name: "sign out" }));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("uses the sign-out-only menu until /me succeeds for a real account", async () => {
    let rejectMe!: (error: unknown) => void;
    routes["/me"] = () => new Promise((_, reject) => { rejectMe = reject; });
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    expect(screen.getByRole("button", { name: "account" })).toBeTruthy();
    expect(userButton).not.toHaveBeenCalled();

    rejectMe(new ApiError("boom", 503));
    await settle();
    expect(screen.getByRole("button", { name: "account" })).toBeTruthy();
    expect(userButton).not.toHaveBeenCalled();

    routes["/me"] = ok({ ...ME, demo: false });
    fireEvent.click(screen.getByRole("button", { name: "retry" }));
    await settle();
    expect(screen.queryByRole("button", { name: "account" })).toBeNull();
    expect(userButton).toHaveBeenCalled();
  });
});

describe("QuestHome: checking in", () => {
  it("gets a precise fix first, saying so, and sends that reading", async () => {
    let answer!: (f: { lat: number; lng: number; accuracyM: number }) => void;
    preciseFix.mockReturnValue(new Promise((r) => (answer = r)));
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    render(<QuestHome />);
    await settle();

    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(screen.getByText("Getting a precise fix…")).toBeTruthy();
    expect(calls).not.toContain("/quests/q1/complete"); // waits for the reading

    answer({ lat: 40.7301, lng: -73.9951, accuracyM: 8 });
    await settle();
    expect(screen.queryByText("Getting a precise fix…")).toBeNull();
    expect(bodies).toEqual([{ path: "/quests/q1/complete", body: { lat: 40.7301, lng: -73.9951, accuracy: 8 } }]);
  });

  it("falls back to the map's position when no precise reading comes", async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(bodies[0].body).toEqual({ lat: HERE.lat, lng: HERE.lng, accuracy: HERE.accuracyM });
  });

  it("uses a ?at= override as is, without asking the GPS", async () => {
    location = { lat: 40.7, lng: -74, source: "override", note: "Location set by this link" };
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(preciseFix).not.toHaveBeenCalled();
    expect(bodies[0].body).toEqual({ lat: 40.7, lng: -74 });
  });

  it("explains a fix too rough to tell, and Try again takes a new reading", async () => {
    routes["/quests/today"] = ok(withQuest);
    const rough = "Your location is too rough to tell (±0.6 mi). Turn on precise location or step outside, then try again.";
    routes["/quests/q1/complete"] = fail(new ApiError(rough, 422, "http", "too_rough"));
    render(<QuestHome />);
    await settle();

    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(screen.getByRole("alert").textContent).toContain(rough);

    preciseFix.mockResolvedValue({ lat: 40.7311, lng: -73.997, accuracyM: 6 });
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    fireEvent.click(screen.getByText("check again"));
    await settle();
    expect(preciseFix).toHaveBeenCalledTimes(2);
    expect(bodies.at(-1)?.body).toEqual({ lat: 40.7311, lng: -73.997, accuracy: 6 });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("offers Check again for 'too far' too, but not for other failures", async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = fail(new ApiError("You're 980 ft away. Check in when you're there.", 422, "http", "too_far"));
    const { unmount } = render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(screen.getByText("check again")).toBeTruthy();
    unmount();

    routes["/quests/q1/complete"] = fail(new ApiError("Internal server error", 500));
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(screen.getByRole("alert").textContent).toContain("Something went wrong on our end.");
    expect(screen.queryByText("check again")).toBeNull();
  });

  it("says plainly when it checked in", async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    const status = screen.getByRole("status", { name: "" });
    expect(status.textContent).toContain("Checked in");
    expect(status.textContent).toContain("Cafe Uno is in your journal.");
  });

  it("labels the demo account's check-in from afar as simulated", async () => {
    location = demoSpot("denied");
    routes["/me"] = ok({ ...ME, demo: true });
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed", simulated: true, distanceM: 306412 });
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    const note = document.querySelector('[data-tone="simulated"]')!;
    expect(note.getAttribute("role")).toBe("status");
    expect(note.textContent).toContain("Simulated check-in · demo account");
    expect(note.textContent).toContain("You're 190 mi from Cafe Uno, so the demo pretended you arrived.");
    expect(screen.queryByRole("alert")).toBeNull();
    // The demo account's stand-in spot is sent: the API is what simulates the arrival.
    expect(bodies).toEqual([{ path: "/quests/q1/complete", body: { lat: 40.7549, lng: -73.984 } }]);
  });

  it.each([
    ["denied", "off for this site"],
    ["waiting", "couldn't get it"], // the browser never answered
    ["unavailable", "couldn't get it"],
    ["no-gps", "this device doesn't have one"],
  ] as const)("with no position (%s), sends nothing, says it needs one, and a retry can succeed", async (reason, says) => {
    location = demoSpot(reason);
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(calls).not.toContain("/quests/q1/complete");
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Checking in needs your location");
    expect(alert.textContent).toContain(says);
    expect(screen.getByText("busy: false")).toBeTruthy();
    expect(tracked.events.filter(([e]) => e === "checkin_attempted")).toEqual([
      ["checkin_attempted", { result: "no_location", simulated: false }],
    ]);

    preciseFix.mockResolvedValue({ lat: 40.7301, lng: -73.9951, accuracyM: 8 });
    fireEvent.click(screen.getByText("try again"));
    await settle();
    expect(bodies).toEqual([{ path: "/quests/q1/complete", body: { lat: 40.7301, lng: -73.9951, accuracy: 8 } }]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("uses a real position the map found while the precise reading was pending", async () => {
    let answer!: (f: null) => void;
    preciseFix.mockReturnValue(new Promise((r) => (answer = r)));
    location = demoSpot("waiting");
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    const { rerender } = render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    location = HERE;
    rerender(<QuestHome />);
    answer(null);
    await settle();
    expect(bodies[0]?.body).toEqual({ lat: HERE.lat, lng: HERE.lng, accuracy: HERE.accuracyM });
  });
});

describe("QuestHome: was it open?", () => {
  const done = (over: Record<string, unknown> = {}): Today => ({
    ...withQuest,
    quest: { ...withQuest.quest!, status: "completed", wasOpen: null, ...over },
    deck: [],
  });
  const asked = (text: string) => screen.getByText(text);

  it("is asked of a completed quest nobody has answered for", async () => {
    routes["/quests/today"] = ok(done());
    render(<QuestHome />);
    await settle();
    asked("was open: asked (unanswered)");
  });

  it("is never asked by an API that doesn't send wasOpen, loaded done or checked in", async () => {
    routes["/quests/today"] = ok(done({ wasOpen: undefined }));
    render(<QuestHome />);
    await settle();
    asked("was open: not asked");
    cleanup();
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    asked("was open: not asked");
  });

  it("is asked after a real check-in", async () => {
    routes["/quests/today"] = ok({ ...withQuest, quest: { ...withQuest.quest!, wasOpen: null } });
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    render(<QuestHome />);
    await settle();
    asked("was open: not asked");
    fireEvent.click(screen.getByText("I went"));
    await settle();
    asked("was open: asked (unanswered)");
  });

  it("is not asked after a simulated check-in", async () => {
    location = demoSpot("denied");
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed", simulated: true, distanceM: 4000 });
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    asked("was open: not asked");
  });

  it("is not asked while who you are is still loading", async () => {
    routes["/me"] = never;
    routes["/quests/today"] = ok(done());
    render(<QuestHome />);
    await settle();
    expect(screen.queryByText(/^was open:/)).toBeNull();
  });

  it("is not asked once it has an answer, or of the shared demo account", async () => {
    routes["/quests/today"] = ok(done({ wasOpen: "no" }));
    render(<QuestHome />);
    await settle();
    asked("was open: not asked");
    cleanup();
    routes["/me"] = ok({ ...ME, demo: true });
    routes["/quests/today"] = ok(done());
    render(<QuestHome />);
    await settle();
    asked("was open: not asked");
  });

  it("sends the answer, counts it with the answer alone, and keeps it as answered", async () => {
    routes["/quests/today"] = ok(done());
    routes["/quests/q1/was-open"] = ok({ wasOpen: "yes" });
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("Answer yes"));
    await settle();
    expect(bodies.find((b) => b.path === "/quests/q1/was-open")?.body).toEqual({ answer: "yes" });
    expect(tracked.events).toContainEqual(["was_open_answered", { answer: "yes" }]);
    expect(answerResult).toEqual(["ok"]);
    asked("was open: asked (yes)");
  });

  it("rejects on a failure, tracks nothing, and keeps the question", async () => {
    routes["/quests/today"] = ok(done());
    routes["/quests/q1/was-open"] = fail(new ApiError("boom", 500));
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("Answer yes"));
    await settle();
    expect(answerResult).toEqual(["failed"]);
    expect(tracked.events.some(([e]) => e === "was_open_answered")).toBe(false);
    asked("was open: asked (unanswered)");
  });

  it.each([404, 405, 409])("drops the question quietly on a %i", async (status) => {
    routes["/quests/today"] = ok(done());
    routes["/quests/q1/was-open"] = fail(new ApiError("no", status));
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("Answer yes"));
    await settle();
    expect(answerResult).toEqual(["ok"]);
    expect(tracked.events.some(([e]) => e === "was_open_answered")).toBe(false);
    asked("was open: not asked");
  });
});

describe("QuestHome: one quest a day", () => {
  const next: Today = {
    quest: { id: "q2", status: "offered", score: 1, reasons, createdAt: "", place: place("Academy of Music") },
    deck: [{ score: 0.5, reasons, place: place("Bar Dos") }],
    cache: "miss",
    surveying: null,
  };

  it("stays on the quest just checked in, with no leads, even if the refresh offers a new one", async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = () => {
      routes["/quests/today"] = ok(next); // what the API offers the demo account straight away
      return Promise.resolve({ id: "q1", status: "completed" });
    };
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(todayCalls()).toBe(2); // it did refresh
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    expect(screen.getByText("status: completed")).toBeTruthy();
    expect(screen.getByText("deck: 0")).toBeTruthy();
    expect(screen.queryByText("quest: Academy of Music")).toBeNull();
  });

  it("asks the sheet to slam the stamp once after a check-in, never on load", async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/complete"] = ok({ id: "q1", status: "completed" });
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("slam: false")).toBeTruthy();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(screen.getByText("slam: true")).toBeTruthy();
    fireEvent.click(screen.getByText("Slammed")); // the sheet started it
    expect(screen.getByText("slam: false")).toBeTruthy();
  });

  it("shows a quest the API says is done for today", async () => {
    routes["/quests/today"] = ok({ ...withQuest, quest: { ...withQuest.quest!, status: "completed" }, deck: [] });
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    expect(screen.getByText("status: completed")).toBeTruthy();
    expect(screen.getByText("slam: false")).toBeTruthy(); // already done: no slam
  });

  it("shows it even while a new area is still being surveyed", async () => {
    routes["/quests/today"] = ok({
      ...withQuest,
      quest: { ...withQuest.quest!, status: "completed" },
      deck: [],
      surveying: { pending: ["dr72h"], failed: [] },
    });
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("status: completed")).toBeTruthy();
    expect(screen.queryByText("uncharted territory")).toBeNull();
  });

  it("tells the sheet when it's the demo account", async () => {
    routes["/me"] = ok({ ...ME, demo: true });
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("demo: true")).toBeTruthy();
  });
});

describe("checkedIn", () => {
  it("words a real check-in, and a simulated one with or without the distance", () => {
    expect(checkedIn("Cafe Uno", { })).toEqual({ tone: "done", label: "Checked in", text: "Cafe Uno is in your journal." });
    expect(checkedIn("Cafe Uno", null).tone).toBe("done");
    expect(checkedIn("Cafe Uno", { simulated: true, distanceM: 2840 }).text).toMatch(/^You're 1\.8 mi from Cafe Uno, so the demo pretended you arrived\./);
    expect(checkedIn("Cafe Uno", { simulated: true }).text).toMatch(/^You're not at the door, so/);
  });
});

describe("QuestHome: Not today", () => {
  const reasonsPrompt = () => screen.queryByRole("region", { name: "Why not today?" });
  const setAside = async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/not-today"] = ok({ id: "q1", status: "skipped" });
    routes["/quests/q1/reason"] = ok({});
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("Set aside"));
    await settle();
  };

  it("sets the quest aside with no reason, then offers the four reasons as optional", async () => {
    await setAside();
    expect(calls).toContain("/quests/q1/not-today");
    expect(calls.some((c) => c.endsWith("/reason"))).toBe(false); // neutral until the user says otherwise
    const prompt = reasonsPrompt()!;
    expect(prompt.textContent).toContain("optional");
    const chips = SKIP_REASONS.map(({ label }) => screen.getByRole("button", { name: label }));
    expect(chips.map((c) => c.textContent)).toEqual(["not my thing", "too far", "not today", "closed"]);
    for (const chip of chips) expect(chip.classList).toContain("min-h-11"); // 44 px tall
  });

  it.each(SKIP_REASONS)("records '$label' with one tap, and closes", async ({ reason, label }) => {
    await setAside();
    fireEvent.click(screen.getByRole("button", { name: label }));
    await settle();
    expect(bodies).toContainEqual({ path: "/quests/q1/reason", body: { reason } });
    expect(reasonsPrompt()).toBeNull();
  });

  it("closes without a reason when dismissed: nothing more is sent", async () => {
    await setAside();
    fireEvent.click(screen.getByRole("button", { name: "No reason" }));
    expect(reasonsPrompt()).toBeNull();
    expect(calls.some((c) => c.endsWith("/reason"))).toBe(false);
  });

  it("says so if the reason didn't save", async () => {
    await setAside();
    routes["/quests/q1/reason"] = fail(new ApiError("Network down", 0));
    fireEvent.click(screen.getByRole("button", { name: "too far" }));
    await settle();
    expect(screen.getByRole("alert").textContent).toContain("Network down");
    expect(reasonsPrompt()).toBeNull();
  });

  it("moves focus to the first reason, in a group named by the question, so it's read out where it appeared", async () => {
    await setAside();
    const first = screen.getByRole("button", { name: "not my thing" });
    expect(document.activeElement).toBe(first);
    const group = screen.getByRole("group", { name: "Set aside for today. Want to say why? It's optional." });
    expect(group.contains(first)).toBe(true);
  });

  it("asks nothing after a plain Skip", async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/skip"] = ok({});
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("Skip"));
    await settle();
    expect(calls).toContain("/quests/q1/skip");
    expect(reasonsPrompt()).toBeNull();
  });

  // The refresh after "not today" usually brings the next quest while the question is still up.
  const nextQuest = async () => {
    routes["/quests/today"] = ok(withQuest);
    routes["/quests/q1/not-today"] = () => {
      routes["/quests/today"] = ok({ ...withQuest, quest: { ...withQuest.quest!, id: "q2", place: place("Bar Dos") } });
      return Promise.resolve({});
    };
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("Set aside"));
    await settle();
    expect(screen.getByText("quest: Bar Dos")).toBeTruthy();
    expect(reasonsPrompt()).toBeTruthy();
  };

  it("sends the reason for the quest set aside, not for the one that replaced it", async () => {
    await nextQuest();
    routes["/quests/q1/reason"] = ok({});
    fireEvent.click(screen.getByRole("button", { name: "closed" }));
    await settle();
    expect(bodies).toEqual([{ path: "/quests/q1/reason", body: { reason: "closed" } }]);
  });

  it("stops asking about the last quest once you act on the next one", async () => {
    await nextQuest();
    routes["/quests/q2/accept"] = ok({});
    fireEvent.click(screen.getByText("Accept"));
    await settle();
    expect(calls).toContain("/quests/q2/accept");
    expect(reasonsPrompt()).toBeNull();
  });

  it("takes one reason: the chips are off while it's being sent, and the sheet is free after", async () => {
    await setAside();
    let saved!: (v: unknown) => void;
    routes["/quests/q1/reason"] = () => new Promise((resolve) => (saved = resolve));
    fireEvent.click(screen.getByRole("button", { name: "too far" }));
    fireEvent.click(screen.getByRole("button", { name: "closed" }));
    expect(bodies).toEqual([{ path: "/quests/q1/reason", body: { reason: "too_far" } }]);
    await act(async () => saved({}));
    expect(screen.getByText("busy: false")).toBeTruthy();
  });
});

describe("QuestHome: accept and skip", () => {
  it.each([
    ["Accept", "accept", { ...withQuest, quest: { ...withQuest.quest!, status: "accepted" as const } }, "status: accepted"],
    ["Skip", "skip", { ...withQuest, quest: { ...withQuest.quest!, id: "q2", place: place("Bar Dos") } }, "quest: Bar Dos"],
  ])("%s holds the sheet's buttons while it's sent, then shows what's next", async (button, action, next, shown) => {
    routes["/quests/today"] = ok(withQuest);
    let answer!: (v: unknown) => void;
    routes[`/quests/q1/${action}`] = () => new Promise((resolve) => (answer = resolve));
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("busy: false")).toBeTruthy();

    fireEvent.click(screen.getByText(button));
    expect(screen.getByText("busy: true")).toBeTruthy();

    routes["/quests/today"] = ok(next);
    await act(async () => answer({}));
    expect(screen.getByText(shown)).toBeTruthy();
    expect(screen.getByText("busy: false")).toBeTruthy();
  });
});

describe("QuestHome: outside the demo region", () => {
  const outside: Today = { ...empty, surveying: { pending: [], failed: [], outside: ["gcpvj"] } };

  it("tells a real account Larper covers New York City so far, and offers Midtown, instead of 'nothing here'", async () => {
    routes["/quests/today"] = ok(outside);
    await catchAssign(async (assign) => {
      render(<QuestHome />);
      await settle();
      const card = screen.getByRole("status");
      expect(card.textContent).toContain("outside New York City");
      expect(card.textContent).toContain("Larper covers New York City so far.");
      expect(card.textContent).not.toMatch(/demo/i);
      expect(screen.queryByText("uncharted")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "see Midtown's quests" }));
      expect(assign).toHaveBeenCalledWith(MIDTOWN_URL);
    });
  });

  it("keeps the demo's words for the demo account (here at a ?at= outside)", async () => {
    routes["/me"] = ok({ ...ME, demo: true });
    routes["/quests/today"] = ok(outside);
    location = { lat: 41.88, lng: -87.63, source: "override" };
    await catchAssign(async (assign) => {
      render(<QuestHome />);
      await settle();
      expect(screen.getByText("outside the demo area")).toBeTruthy();
      expect(screen.getByText("This demo covers New York City. Try it from Washington Square instead.")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "go to the demo area" }));
      expect(assign).toHaveBeenCalledWith(`${window.location.origin}/?at=40.7308,-73.9973`);
    });
  });

  it("doesn't poll: there is nothing on its way", async () => {
    routes["/quests/today"] = ok(outside);
    render(<QuestHome />);
    await settle();
    const before = todayCalls();
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(todayCalls()).toBe(before);
  });

  it("shows the deck as usual when places are loaded there anyway", async () => {
    routes["/quests/today"] = ok({ ...withQuest, surveying: { pending: [], failed: [], outside: ["gcpvj"] } });
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    expect(screen.queryByText("outside the demo area")).toBeNull();
  });
});

describe("QuestHome: the demo account goes to Midtown", () => {
  const DEMO_ME: Me = { ...ME, demo: true };
  const outside: Today = { ...empty, surveying: { pending: [], failed: [], outside: ["dr5ru"] } };
  const MIDTOWN = "lat=40.7549&lng=-73.984";

  it("from outside the demo region: Midtown's deck, with a note and no 'outside' panel", async () => {
    routes["/me"] = ok(DEMO_ME);
    routes["/quests/today"] = (path) => Promise.resolve(path.includes(MIDTOWN) ? withQuest : outside);
    location = { lat: 41.88, lng: -87.63, source: "gps", accuracyM: 20 }; // Chicago
    render(<QuestHome />);
    await settle();
    await settle();
    expect(calls.filter((c) => c.startsWith("/quests/today"))).toEqual([
      "/quests/today?lat=41.88&lng=-87.63",
      `/quests/today?${MIDTOWN}`,
    ]);
    expect(screen.getByText("quest: Cafe Uno")).toBeTruthy();
    const notice = screen.getByRole("region", { name: "Demo area" });
    expect(notice.textContent).toContain("demo · Midtown");
    expect(notice.textContent).toContain("You're exploring Midtown");
    expect(notice.textContent).toContain("outside New York City");
    expect(screen.queryByText("use my location")).toBeNull();
    expect(screen.queryByText("outside the demo area")).toBeNull();
  });

  it("with location denied: Midtown, not Washington Square, still offering to retry", async () => {
    routes["/me"] = ok(DEMO_ME);
    routes["/quests/today"] = ok(withQuest);
    location = demoSpot("denied");
    render(<QuestHome />);
    await settle();
    expect(calls).toContain(`/quests/today?${MIDTOWN}`);
    expect(screen.getByRole("region", { name: "Demo area" }).textContent).toContain("demo · Midtown");
    expect(screen.getByText("use my location")).toBeTruthy();
  });

  it("keeps a ?at= override as is, outside or not", () => {
    const at: Located = { lat: 41.88, lng: -87.63, source: "override" };
    expect(demoAccountLocation(at, true)).toBe(at);
    expect(demoAccountLocation(null, true)).toBeNull();
  });

  it("keeps a real fix inside the region", async () => {
    routes["/me"] = ok(DEMO_ME);
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(calls).toContain("/quests/today?lat=40.7295&lng=-73.9965");
    expect(screen.queryByRole("region", { name: "Demo area" })).toBeNull();
  });

  it("is only for the demo account: anyone else outside still gets the 'outside' panel", async () => {
    routes["/quests/today"] = ok(outside);
    location = { lat: 41.88, lng: -87.63, source: "gps", accuracyM: 20 };
    render(<QuestHome />);
    await settle();
    expect(screen.getByText("outside New York City")).toBeTruthy();
    expect(calls.some((c) => c.includes(MIDTOWN))).toBe(false);
  });
});

describe("QuestHome: room for the quest sheet", () => {
  it("tells the sheet where the notices end", async () => {
    location = demoSpot("denied");
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    // jsdom has no layout, so the measured bottom is 0 here: it's passed, as a number.
    expect(screen.getByText("quest: Cafe Uno").closest("section")!.dataset.topLimit).toMatch(/^\d+$/);
  });

  it("keeps the notices above the sheet: they stop at its peek and scroll, never covering the place", async () => {
    location = demoSpot("denied");
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    const notices = screen.getByTestId("notices");
    // jsdom: the header measures 0 px, so the notices start 8 px down.
    expect(notices.style.top).toBe("8px");
    expect(notices.style.maxHeight).toBe(`calc(100% - ${8 + SHEET_PEEK + 8}px)`);
    expect(notices.className).toContain("overflow-y-auto");
  });

  it("gives the map's buttons a place in the top bar, which wraps them below the pill when both don't fit", async () => {
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    const slot = screen.getByTestId("map-controls");
    const header = slot.parentElement!;
    expect(header.tagName).toBe("HEADER");
    expect(header.classList.contains("larper-quest-menu")).toBe(true);
    expect(slot.classList.contains("larper-quest-map-controls")).toBe(true); // right-aligned on its own line too
    expect(header.contains(screen.getByRole("link", { name: "journal" }))).toBe(true);
  });
});

describe("QuestHome: keyboard and screen readers", () => {
  it("makes the wordmark the page's h1", async () => {
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("larper");
  });

  it("puts the header and the sheet before the map in the page, so Tab reaches the quest first", async () => {
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    const map = await screen.findByTestId("map"); // it mounts a frame after the sheet
    const before = (el: Element) => !!(el.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(document.querySelector("header")!)).toBe(true);
    expect(before(screen.getByText("quest: Cafe Uno").closest("section")!)).toBe(true);
  });

  it("tells the map when the open sheet covers its bottom edge (its credit is hidden there)", async () => {
    routes["/quests/today"] = ok(withQuest);
    render(<QuestHome />);
    await settle();
    await screen.findByTestId("map"); // it mounts a frame after the sheet
    expect(mapProps.last?.bottomCovered).toBe(false);
    fireEvent.click(screen.getByText("Open sheet"));
    expect(mapProps.last?.bottomCovered).toBe(true);
    fireEvent.click(screen.getByText("Close sheet"));
    expect(mapProps.last?.bottomCovered).toBe(false);
  });

  it("doesn't pulse the surveying pill under reduced motion", async () => {
    routes["/quests/today"] = ok({ ...withQuest, surveying: { pending: ["dr72h"], failed: [] } });
    render(<QuestHome />);
    await settle();
    const pill = screen.getAllByRole("status").find((el) => /Surveying the area/.test(el.textContent ?? ""))!;
    expect(pill.className.split(" ")).toContain("motion-safe:animate-pulse");
    expect(pill.className.split(" ")).not.toContain("animate-pulse");
  });
});

describe("QuestHome: analytics", () => {
  // place() is a cafe 100 m away: that's all a quest is to analytics.
  const CAFE = { category: "cafe", distance_bucket: "<0.5km" };

  beforeEach(() => {
    routes["/quests/today"] = ok(withQuest);
  });

  it("records the demo flag from /me, and today's offer once, however often it's refreshed", async () => {
    routes["/me"] = ok({ ...ME, demo: true });
    routes["/quests/q1/skip"] = fail(new ApiError("Internal server error", 500));
    render(<QuestHome />);
    await settle();
    expect(tracked.demo).toEqual([true]);
    expect(tracked.events).toEqual([["quest_offered", CAFE]]);

    fireEvent.click(screen.getByText("Skip")); // fails: no event, and no refresh
    await settle();
    expect(tracked.events).toEqual([["quest_offered", CAFE]]);
  });

  it("records no offer for a quest that's already accepted", async () => {
    routes["/quests/today"] = ok({ ...withQuest, quest: { ...withQuest.quest!, status: "accepted" } });
    render(<QuestHome />);
    await settle();
    expect(tracked.events).toEqual([]);
  });

  it.each([
    ["Accept", "accept", "quest_accepted"],
    ["Skip", "skip", "quest_skipped"],
    ["Set aside", "not-today", "quest_not_today"],
  ])("records %s with only the category and distance bucket", async (button, action, event) => {
    routes[`/quests/q1/${action}`] = ok({});
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText(button));
    await settle();
    expect(tracked.events).toContainEqual([event, CAFE]);
    expect(JSON.stringify(tracked.events)).not.toContain("Cafe Uno");
  });

  it("records the reason after 'Not today' as a second event, and nothing when there's none", async () => {
    routes["/quests/q1/not-today"] = ok({});
    routes["/quests/q1/reason"] = ok({});
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("Set aside"));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "too far" }));
    await settle();
    expect(tracked.events.filter(([e]) => e === "not_today_reason")).toEqual([["not_today_reason", { reason: "too_far" }]]);

    fireEvent.click(screen.getByText("Set aside"));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "No reason" }));
    expect(tracked.events.filter(([e]) => e === "not_today_reason")).toHaveLength(1);
  });

  it.each([
    ["a check-in", ok({}), { result: "checked_in", simulated: false }],
    ["a simulated (demo) check-in", ok({ simulated: true, distanceM: 4000 }), { result: "checked_in", simulated: true }],
    ["too far", fail(new ApiError("You're 360 ft away", 422, "http", "too_far")), { result: "too_far", simulated: false }],
    ["too rough a fix", fail(new ApiError("Too rough", 422, "http", "too_rough")), { result: "too_rough", simulated: false }],
    ["a server error", fail(new ApiError("Internal server error", 500)), { result: "failed", simulated: false }],
  ])("records %s", async (_name, answer, props) => {
    routes["/quests/q1/complete"] = answer;
    render(<QuestHome />);
    await settle();
    fireEvent.click(screen.getByText("I went"));
    await settle();
    expect(tracked.events.filter(([e]) => e === "checkin_attempted")).toEqual([["checkin_attempted", props]]);
  });
});

describe("QuestHome: worth it?", () => {
  const done = (over: Record<string, unknown> = {}): Today => ({
    ...withQuest,
    quest: { ...withQuest.quest!, status: "completed", wasOpen: null, worthIt: null, ...over },
    deck: [],
  });
  const load = async (today: Today) => {
    routes["/quests/today"] = ok(today);
    render(<QuestHome />);
    await settle();
  };

  it("is asked beside was it open, sends the answer, and keeps it as answered", async () => {
    routes["/quests/q1/worth-it"] = ok({ worthIt: "meh" });
    await load(done());
    screen.getByText("worth it: asked (unanswered)");
    fireEvent.click(screen.getByText("Worth meh"));
    await settle();
    expect(bodies.find((b) => b.path === "/quests/q1/worth-it")?.body).toEqual({ answer: "meh" });
    screen.getByText("worth it: asked (meh)");
  });

  it("can be skipped", async () => {
    await load(done());
    fireEvent.click(screen.getByText("Worth skip"));
    await settle();
    screen.getByText("worth it: not asked");
    expect(bodies.some((b) => b.path === "/quests/q1/worth-it")).toBe(false);
  });

  it.each([
    ["already answered", { worthIt: "yes" }],
    ["it wasn't open", { wasOpen: "no" }],
    ["an API without the question", { worthIt: undefined }],
  ])("is not asked when %s", async (_why, over) => {
    await load(done(over));
    screen.getByText("worth it: not asked");
  });
});
