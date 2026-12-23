import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LocationState } from "@/hooks/use-location";
import { ApiError, type QuestStatus, type Today } from "@/lib/api";
import { useQuestScreen } from "./use-quest-screen";

// The hook with no view at all: whatever a look draws, this is what it gets. The states and
// messages themselves are covered through today's view (quest-home.test.tsx).

vi.mock("@/lib/precise-fix", () => ({ getPreciseFix: () => Promise.resolve({ lat: 40.73, lng: -73.99, accuracyM: 8 }) }));

const location: LocationState = {
  loc: { lat: 40.7295, lng: -73.9965, source: "gps", accuracyM: 20 }, retry: () => {}, retrying: false,
};
const place = (name: string) => ({
  id: name, name, lat: 40.73, lng: -73.99, category: "cafe", tags: [], distanceM: 100, website: null, instagram: null, phone: null,
});
const reasons = { liked: [], rarest: null, indie: false };

let status: QuestStatus;
let writes: { path: string; body: unknown }[];
let refuse: ApiError | null;
/** Only calls ending in this are refused. */
let refuseOnly: string;
const api = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  if (path === "/me") return { id: "u1", onboarded: true, topTags: [] } as T;
  if (path.startsWith("/quests/today")) {
    return {
      quest: { id: "q1", status, score: 1, reasons, createdAt: "", place: place("Cafe Uno"), wasOpen: null, worthIt: null },
      deck: [{ score: 0.5, reasons, place: place("Bar Dos") }], cache: "hit", surveying: null,
    } satisfies Today as T;
  }
  writes.push({ path, body: init?.body ? JSON.parse(String(init.body)) : null });
  if (refuse && path.endsWith(refuseOnly)) throw refuse;
  if (path.endsWith("/accept")) status = "accepted";
  if (path.endsWith("/complete")) status = "completed";
  return null as T;
};

beforeEach(() => {
  status = "offered";
  writes = [];
  refuse = null;
  refuseOnly = "";
});

async function open() {
  const hook = renderHook(() => useQuestScreen({ api, location }));
  await act(async () => {});
  return hook.result;
}

describe("useQuestScreen, without a view", () => {
  it("goes from an offer to a check-in", async () => {
    const screen = await open();
    expect(screen.current.shown).toEqual({ kind: "quest" });
    expect(screen.current.quest?.place.name).toBe("Cafe Uno");
    expect(screen.current.deck.map((d) => d.place.name)).toEqual(["Bar Dos"]);

    await act(() => screen.current.act("accept"));
    expect(screen.current.quest?.status).toBe("accepted");
    expect(screen.current.busy).toBe(false);

    await act(() => screen.current.act("complete"));
    expect(screen.current.quest?.status).toBe("completed");
    expect(screen.current.checkIn).toMatchObject({ tone: "done", label: "Checked in" });
    expect(screen.current.stampSlam).toBe(true);
    expect(screen.current.wasOpen).toMatchObject({ answer: null });
    expect(screen.current.deck).toEqual([]);
    expect(writes).toEqual([
      { path: "/quests/q1/accept", body: null },
      { path: "/quests/q1/complete", body: { lat: 40.73, lng: -73.99, accuracy: 8 } },
    ]);
  });

  it("says a failed action failed, and lets it be dismissed", async () => {
    const screen = await open();
    refuse = new ApiError("boom", 500);
    await act(() => screen.current.act("accept"));
    expect(screen.current.quest?.status).toBe("offered");
    expect(screen.current.banner?.text).toBe("Something went wrong on our end.");
    act(() => screen.current.banner!.dismiss());
    expect(screen.current.banner).toBeNull();
  });

  it.each(["offered", "accepted"] as const)("sets a quest that is %s aside with its reason, in that order", async (from) => {
    status = from;
    const screen = await open();
    let done;
    await act(async () => { done = await screen.current.setAsideBecause("too_far"); });
    expect(done).toBe(true);
    expect(writes).toEqual([
      { path: "/quests/q1/not-today", body: null },
      { path: "/quests/q1/reason", body: { reason: "too_far" } },
    ]);
    expect(screen.current.whyNot).toBeNull();
    expect(screen.current.banner).toBeNull();
    expect(screen.current.busy).toBe(false);
  });

  it("offers to send the reason again when only the reason failed", async () => {
    const screen = await open();
    refuse = new ApiError("boom", 500);
    refuseOnly = "/reason";
    let done;
    await act(async () => { done = await screen.current.setAsideBecause("closed"); });
    expect(done).toBe(true);
    expect(screen.current.banner?.text).toBe("Set aside for today, but your reason wasn't saved. Something went wrong on our end.");
    refuse = null;
    await act(async () => screen.current.banner!.retry!());
    expect(writes.map((w) => w.path)).toEqual(["/quests/q1/not-today", "/quests/q1/reason", "/quests/q1/reason"]);
    expect(writes.at(-1)!.body).toEqual({ reason: "closed" });
    expect(screen.current.banner).toBeNull();
  });

  it("sends no reason when setting it aside failed", async () => {
    const screen = await open();
    refuse = new ApiError("boom", 500);
    let done;
    await act(async () => { done = await screen.current.setAsideBecause("closed"); });
    expect(done).toBe(false);
    expect(writes.map((w) => w.path)).toEqual(["/quests/q1/not-today"]);
    expect(screen.current.banner?.text).toBe("Something went wrong on our end.");
    expect(screen.current.busy).toBe(false);
  });

  it("gives a state to show, in words, when there's no location yet", () => {
    const { result } = renderHook(() => useQuestScreen({ api, location: { ...location, loc: null } }));
    expect(result.current.shown).toMatchObject({ kind: "locating", role: "status", label: "finding you…" });
    expect(result.current.showMap).toBe(false);
  });
});
