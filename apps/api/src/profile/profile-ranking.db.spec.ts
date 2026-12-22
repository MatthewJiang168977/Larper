import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import type { AreasService } from '../quests/areas.service';
import { QuestsService } from '../quests/quests.service';
import { MyProfileService } from './my-profile.service';
import { MBTI_TYPES, NO_PREFS, STAR_SIGNS } from './profile-prefs';
import type { TagsService } from './tags.service';
import { toVectorLiteral } from './taste';
import { ALL_TYPES, simSlotOf, simTagOf } from './type-simulation';

// The Larper type, MBTI and star sign never affect which quests someone gets: they are for
// show. Two checks: the ranking code can't see them, and a real deck doesn't move with them.

describe('ranking code', () => {
  it('never mentions the profile', () => {
    for (const dir of ['../quests', '../eval']) {
      const files = readdirSync(join(__dirname, dir)).filter((f) => f.endsWith('.ts'));
      expect(files.length).toBeGreaterThan(3);
      for (const f of files) {
        const text = readFileSync(join(__dirname, dir, f), 'utf8');
        expect(`${f}: ${/profile_prefs|profile-prefs|my-profile|larper-?type|color-?wave|mbti|star_?sign|shown_?type/i.exec(text)?.[0]}`).toBe(`${f}: undefined`);
      }
    }
  });
});

const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;
const HERE = { lat: -36.85, lng: 174.76 }; // where no other spec puts places
const TAGS = ['matcha', 'dive-bar', 'vinyl', 'museum', 'comedy', 'park', 'ramen', 'thrift'];

describeDb('a real deck (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let quests: QuestsService;
  let profile: MyProfileService;
  let userId: string;
  const placeIds: string[] = [];
  const unit = (weights: Record<string, number>) => {
    const v = new Array<number>(160).fill(0);
    for (const [t, w] of Object.entries(weights)) v[simSlotOf(t)!] = w;
    const norm = Math.hypot(...v);
    return toVectorLiteral(v.map((x) => x / norm));
  };

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'profile-ranking.db.spec');
    const tags = { ready: async () => undefined, slotOf: simSlotOf, tagOf: simTagOf } as unknown as TagsService;
    const cache = { getOrSet: async (_k: string, _t: number, fn: () => Promise<unknown>) => ({ value: await fn(), hit: false }) };
    const areas = { survey: async () => ({ pending: [], failed: [], outside: [] }) };
    quests = new QuestsService(pool, cache as unknown as CacheService, tags, areas as unknown as AreasService);
    profile = new MyProfileService(pool, tags);
    userId = (await owner.query<{ id: string }>(`INSERT INTO users (clerk_id) VALUES ('test_rank_' || gen_random_uuid()) RETURNING id::text`)).rows[0].id;
    await owner.query(`INSERT INTO taste_profiles (user_id, vec, source) VALUES ($1, $2::vector, 'onboarding')`, [
      userId,
      unit({ matcha: 0.8, vinyl: 0.5, 'dive-bar': 0.4, comedy: 0.2, park: -0.1 }),
    ]);
    for (const [i, tag] of TAGS.entries()) {
      const { rows } = await owner.query<{ id: string }>(
        `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
         VALUES ('test-rank-' || gen_random_uuid(), $1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
                 '{food_and_drink,cafe}', 'test-rank-' || gen_random_uuid(), ARRAY[$4], $5::vector, 0.9) RETURNING id::text`,
        [`Rank ${tag}`, HERE.lng, HERE.lat + i * 0.0005, tag, unit({ [tag]: 1 })],
      );
      placeIds.push(rows[0].id);
    }
  });
  afterAll(async () => {
    await owner.query('DELETE FROM users WHERE id = $1', [userId]);
    await owner.query('DELETE FROM places WHERE id = ANY($1::bigint[])', [placeIds]);
    await pool.end();
    await owner.end();
  });

  // The quest and the deck from a clean slate: places in order, with their scores.
  const deck = async () => {
    await owner.query('DELETE FROM quests WHERE user_id = $1', [userId]);
    const r = await quests.today(userId, HERE.lat, HERE.lng, 1500);
    return [r.quest!, ...r.deck].map((d) => ({ place: d.place.id, score: d.score, reasons: d.reasons }));
  };

  it('is the same whatever the type, MBTI and star sign', async () => {
    const before = await deck();
    expect(before).toHaveLength(TAGS.length);
    expect(new Set(before.map((d) => d.score)).size).toBeGreaterThan(3); // a real order, not a tie

    // Every value of all three, 16 rows at a time.
    for (const [i, type] of ALL_TYPES.entries()) {
      await profile.save(userId, { ...NO_PREFS, mbti: MBTI_TYPES[i], starSign: STAR_SIGNS[i % STAR_SIGNS.length] });
      await owner.query('UPDATE profile_prefs SET shown_type = $2 WHERE user_id = $1', [userId, type]);
      expect(await deck()).toEqual(before);
    }
  });

  it('is the same after opening the profile, which leaves the taste vector alone', async () => {
    const taste = async () => (await owner.query('SELECT vec::text, source, updated_at FROM taste_profiles WHERE user_id = $1', [userId])).rows[0];
    const [before, was] = [await deck(), await taste()];
    await profile.get(userId);
    expect(await taste()).toEqual(was);
    expect(await deck()).toEqual(before);
  });
});
