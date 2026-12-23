import { createHash } from 'node:crypto';
import { DOWNTOWN, NEIGHBORHOODS, type Neighborhood } from '../curation/neighborhoods';

// The pilot's hand-checked quests (docs/plans/quest-quality-pilot.md, section 5). To someone standing
// in a checked neighborhood, only places the curator marked great or verified in the last 90 days
// can be the day's quest. Everything else there is a lead. Elsewhere nothing changes.

/**
 * QUEST_HAND_CHECKED: "off" (the default), "downtown" for all three neighborhoods, or their slugs
 * with commas between. A typo throws at start, as with the gate's other settings.
 */
export function handCheckedAreasFromEnv(raw = process.env.QUEST_HAND_CHECKED): readonly Neighborhood[] {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === '' || v === 'off') return [];
  if (v === DOWNTOWN.slug) return NEIGHBORHOODS;
  const slugs = v.split(',').map((s) => s.trim());
  const areas = NEIGHBORHOODS.filter((n) => slugs.includes(n.slug));
  if (slugs.some((s) => !areas.some((n) => n.slug === s))) {
    const known = ['off', DOWNTOWN.slug, ...NEIGHBORHOODS.map((n) => n.slug)].join(', ');
    throw new Error(`QUEST_HAND_CHECKED must be one of ${known} (neighborhoods with commas between), got ${JSON.stringify(raw)}`);
  }
  return areas;
}

/** Whether the point is inside any of the areas (even-odd ray casting; the rings are small and simple). */
export function isInside(areas: readonly Neighborhood[], { lat, lng }: { lat: number; lng: number }): boolean {
  return areas.some(({ ring }) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });
}

/** Part of the deck cache key: a deck ranked without a place just checked could be missing it. */
export const checkedKey = (ids: ReadonlySet<string>): string =>
  createHash('sha256').update([...ids].sort().join()).digest('hex').slice(0, 8);
