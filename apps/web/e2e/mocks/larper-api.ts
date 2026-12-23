import type { Route } from "@playwright/test";
import type { DeckItem, JournalEntry, Me, PlaceView, QuestStatus, QuestView, Today, VibeCard } from "@/lib/api";
import { formatDistance } from "@/lib/format";
import { straightLineM } from "@/lib/walk";
import { corsHeaders } from "./cors";

export interface Position {
  latitude: number;
  longitude: number;
  accuracy: number;
}

// Sample places, not real ones. Far enough from Washington Square, where the app goes with
// location off, that the two can't be taken for each other.
const place = (id: string, name: string, category: string, lat: number, lng: number): PlaceView => ({
  id, name, category, lat, lng,
  tags: ["vinyl", "underground"], distanceM: 380, website: "https://example.com/", instagram: null, phone: null,
});
export const RECORD_SHOP = place("record-shop", "The Basement Record Shop", "record_store", 40.7336, -74.0027);
export const TEA_COUNTER = place("tea-counter", "The Tea Counter", "tea_room", 40.7345, -74.0011);
export const PHOTO_BOOTH = place("photo-booth", "The Photo Booth", "arcade", 40.7322, -74.0041);

export const AT_THE_DOOR: Position = { latitude: 40.7337, longitude: -74.0027, accuracy: 10 }; // of the record shop
export const BLOCKS_AWAY: Position = { latitude: 40.7302, longitude: -74.0027, accuracy: 10 }; // 378 m from it

export const VIBES: VibeCard[] = [
  { id: "vinyl", title: "Crate digging", blurb: "Dusty records and strong opinions." },
  { id: "tea", title: "A quiet cup", blurb: "Somewhere to sit for an hour." },
  { id: "neon", title: "Neon and noise", blurb: "Arcades, late." },
];

const reasons = { liked: ["vinyl"], rarest: { tag: "underground", nearby: 2 }, indie: true };
const deckItem = (p: PlaceView): DeckItem => ({ place: p, score: 0.5, reasons });

// The check-in rule in apps/api/src/quests/checkin.ts, so a test sets where the phone is
// rather than what the API answers.
const CHECKIN_RADIUS_M = 75;
const MAX_ACCURACY_BONUS_M = 50;

const MOVES: Record<string, { from: QuestStatus[]; to: QuestStatus }> = {
  accept: { from: ["offered"], to: "accepted" },
  skip: { from: ["offered"], to: "skipped" },
  "not-today": { from: ["offered", "accepted"], to: "skipped" },
  complete: { from: ["accepted"], to: "completed" },
};

class Refusal extends Error {
  constructor(readonly status: number, readonly body: { message: string } & Record<string, unknown>) {
    super(body.message);
  }
}

/** Larper's API in memory: one account, its quests, and what the page asked of it. */
export class LarperApi {
  me: Me = {
    id: "user_e2e", onboarded: true, topTags: ["vinyl"], demo: false, everCheckedIn: false,
    privacy: { export: false, deleteHistory: false, deleteAccount: false },
  };
  journal: JournalEntry[] = [];
  /** Every write, in order, e.g. { call: "POST /quests/quest-1/accept", body: null }. */
  readonly writes: { call: string; body: unknown }[] = [];
  /** Calls this mock has no answer for: a test with any fails (fixtures.ts). */
  readonly unanswered: string[] = [];
  private readonly failing = new Set<string>();
  private readonly offers = [RECORD_SHOP, TEA_COUNTER, PHOTO_BOOTH];
  private quest: QuestView | null = null;
  private questCount = 0;

  /** Every `call` (e.g. "GET /quests") answers 500 until `recover`. */
  fail(call: string) {
    this.failing.add(call);
  }
  recover(call: string) {
    this.failing.delete(call);
  }

  /**
   * Answers a request the browser's test harness intercepted. Playwright answers the preflight
   * before this, and approves any method: only a test on a real server (e2e/api-server.ts)
   * checks what CORS allows.
   */
  async handle(route: Route, token: string | undefined) {
    const request = route.request();
    const { authorization, origin } = request.headers();
    const { status, json } = this.respond(
      request.method(), new URL(request.url()).pathname, request.postDataJSON(), authorization, token,
    );
    return route.fulfill({ status, json, headers: corsHeaders(origin) });
  }

  /** The API's answer to one request, for the account whose session token is `token`. */
  respond(method: string, path: string, body: unknown, authorization: string | undefined, token: string | undefined) {
    try {
      if (!token || authorization !== `Bearer ${token}`) throw new Refusal(401, { message: "Unauthorized" });
      return { status: 200, json: this.answer(method, path, body) as object };
    } catch (e) {
      if (!(e instanceof Refusal)) throw e;
      return { status: e.status, json: e.body };
    }
  }

  private answer(method: string, path: string, body: unknown): unknown {
    const call = `${method} ${path}`;
    if (method !== "GET") this.writes.push({ call, body });
    if (this.failing.has(call)) throw new Refusal(500, { message: "Internal server error" });

    if (call === "GET /me") return this.me;
    if (call === "DELETE /me/history") return { deleted: this.deleteHistory() };
    if (call === "DELETE /me") {
      return { deleted: { ...this.deleteHistory(), tasteProfile: true, account: true }, clerkUser: "deleted" };
    }
    if (call === "GET /onboarding/cards") return VIBES;
    if (call === "POST /onboarding") return (this.me = { ...this.me, onboarded: true });
    if (call === "GET /quests") return this.journal;
    if (call === "GET /quests/today") return this.today();
    const [, questId, action] = call.match(/^POST \/quests\/([^/]+)\/([^/]+)$/) ?? [];
    if (action === "reason") return { ok: true };
    if (action in MOVES) return this.move(questId, action, body as { lat: number; lng: number; accuracy?: number } | null);
    this.unanswered.push(call);
    throw new Refusal(501, { message: `not mocked: ${call}` });
  }

  private deleteHistory() {
    const quests = this.journal.length;
    this.journal = [];
    return { quests, checkInAttempts: 0, hoursAnswers: 0, savedPlaces: 0, events: 0 };
  }

  private today(): Today {
    this.quest ??= this.nextQuest();
    return { quest: this.quest, deck: this.offers.map(deckItem), cache: "hit", surveying: null };
  }

  private nextQuest(): QuestView | null {
    const next = this.offers.shift();
    if (!next) return null;
    return {
      id: `quest-${++this.questCount}`, status: "offered", score: 0.9, reasons, createdAt: "2026-01-15T15:00:00Z",
      place: next, wasOpen: null, worthIt: null,
    };
  }

  private move(questId: string, action: string, at: { lat: number; lng: number; accuracy?: number } | null) {
    const quest = this.quest;
    const { from, to } = MOVES[action];
    if (quest?.id !== questId || !from.includes(quest.status)) throw new Refusal(409, { message: `can't ${action} this quest` });
    let simulated = {};
    if (action === "complete") {
      if (!at) throw new Refusal(400, { message: "lat and lng are required" });
      const distanceM = Math.round(straightLineM(at, quest.place));
      const away = distanceM > CHECKIN_RADIUS_M + Math.min(at.accuracy ?? 0, MAX_ACCURACY_BONUS_M);
      if (away && this.me.demo) simulated = { simulated: true, distanceM };
      else if (away) {
        throw new Refusal(422, { code: "too_far", distanceM, message: `You're ${formatDistance(distanceM)} away. Check in when you're there.` });
      }
      this.me = { ...this.me, everCheckedIn: true };
    }
    this.journal = [
      {
        id: quest.id, status: to, createdAt: quest.createdAt, updatedAt: quest.createdAt,
        name: quest.place.name, category: quest.place.category, reasons,
      },
      ...this.journal.filter((entry) => entry.id !== quest.id),
    ];
    // A skipped quest makes way for the next; any other stays for the day.
    this.quest = to === "skipped" ? null : { ...quest, status: to };
    return { ok: true, ...simulated };
  }
}
