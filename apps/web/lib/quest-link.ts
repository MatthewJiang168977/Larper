// A link that carries a quest's place with it: /quest#?name=…&category=…&lat=…&lng=…
//
// The API only gives a quest to its owner, so the link holds what the public page
// (app/quest) shows. Only the place: never who shared it, the quest's ID, how far away it
// was or where they were.
//
// It sits in the fragment, which browsers don't send to any server. The "?" after the "#"
// is for lib/sentry-scrub.ts, which removes "?key=value…" from everything it reports.
import type { PlaceView } from "./api";
import { regionAt } from "./regions";

export type SharedQuest = Pick<PlaceView, "name" | "category" | "lat" | "lng">;

const MAX_NAME = 200;
const CATEGORY = /^[a-z0-9_-]{1,80}$/;

export function questLink({ name, category, lat, lng }: SharedQuest, origin: string): string {
  const params = new URLSearchParams({ name: name.slice(0, MAX_NAME), category, lat: lat.toFixed(5), lng: lng.toFixed(5) });
  return `${origin}/quest#?${params}`;
}

/**
 * The quest in a link's fragment, or null without a name and a position Larper covers.
 * Anyone can edit a link, so nothing in it is trusted: a category that doesn't look like
 * one is left empty.
 */
export function readQuestLink(hash: string): SharedQuest | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const name = params.get("name")?.trim() ?? "";
  const category = params.get("category") ?? "";
  const lat = Number.parseFloat(params.get("lat") ?? "");
  const lng = Number.parseFloat(params.get("lng") ?? "");
  if (!name || name.length > MAX_NAME || !regionAt(lat, lng)) return null;
  return { name, category: CATEGORY.test(category) ? category : "", lat, lng };
}
