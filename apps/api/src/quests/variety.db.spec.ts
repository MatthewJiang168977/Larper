import { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import type { TagsService } from '../profile/tags.service';
import type { AreasService } from './areas.service';
import { QuestsService } from './quests.service';
import type { Scored } from './scoring';

// The day's quest is a different kind from the last days' (variety.ts has the rule's own tests):
// what today() reads as history, and that the leads and the demo account are left alone.
// Same rules as expired-offer-rest.db.spec: skipped unless TEST_DATABASE_URL is set.
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;

const HERE = { lat: 40.7549, lng: -73.984 };
const FAR = { lat: 40.7596, lng: -73.8303 };

describeDb('variety of the day\'s quest (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let quests: QuestsService;
  let userId: string;
  const placeIds: string[] = [];
  let ranked: Scored[];

  const cache = { getOrSet: async (_k: string, _t: number, fn: () => Promise<unknown>) => ({ value: await fn(), hit: false }) };
  const areas = { survey: async () => ({ pending: [], failed: [], outside: [] }) };

  const place = async (name: string, tags: string[], score: number): Promise<Scored> => {
    const { rows } = await owner.query<{ id: string }>(
      `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
       VALUES ('test-variety-' || gen_random_uuid(), $1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
               '{restaurant}', 'test-variety-' || gen_random_uuid(), $4::text[], array_fill(0, ARRAY[160])::vector, 0.95)
       RETURNING id::text`,
      [name, HERE.lng, HERE.lat, tags],
    );
    placeIds.push(rows[0].id);
    return {
      id: rows[0].id, name, ...HERE, category: 'restaurant', tags, taste: 0.5, chainLocations: 1, confidence: 0.95,
      distanceM: 0, website: null, instagram: null, phone: null, score,
      parts: { fit: 1, rarity: 0, indie: 1, quality: 1, decay: 1 }, reasons: { liked: tags, rarest: null, indie: true },
    };
  };

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'variety.db.spec');
    quests = new QuestsService(pool, cache as unknown as CacheService, {} as TagsService, areas as unknown as AreasService);
    userId = (
      await owner.query<{ id: string }>(`INSERT INTO users (clerk_id) VALUES ('test_variety_' || gen_random_uuid()) RETURNING id::text`)
    ).rows[0].id;
    ranked = [
      await place('Noodles 1', ['hand-pulled-noodles', 'ramen'], 0.9),
      await place('Noodles 2', ['ramen'], 0.8),
      await place('Noodles 3', ['noodles'], 0.7),
      await place('Tea 1', ['matcha'], 0.6),
      await place('Records 1', ['vinyl'], 0.5),
    ];
  });

  afterAll(async () => {
    if (userId) {
      await owner.query('DELETE FROM outbox WHERE key = $1', [userId]);
      await owner.query('DELETE FROM users WHERE id = $1', [userId]); // cascades to quests
      await owner.query('DELETE FROM places WHERE id = ANY($1::bigint[])', [placeIds]);
    }
    await pool.end();
    await owner.end();
  });

  beforeEach(async () => {
    await owner.query('DELETE FROM quests WHERE user_id = $1', [userId]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    jest.spyOn(quests as any, 'rank').mockImplementation((async () => ranked) as never);
  });
  afterEach(() => jest.restoreAllMocks());

  const at = async (local: string) =>
    (await owner.query<{ t: Date }>(`SELECT ($1::timestamp AT TIME ZONE 'America/New_York') AS t`, [local])).rows[0].t;
  const today = async (local: string, demo = false, where = HERE) =>
    quests.today(userId, where.lat, where.lng, 1500, demo, await at(local));
  const name = async (local: string, demo = false) => (await today(local, demo)).quest!.place.name;

  it('goes noodles, tea, records, instead of three noodle shops', async () => {
    expect(await name('2026-01-05 09:00')).toBe('Noodles 1');
    expect(await name('2026-01-06 09:00')).toBe('Tea 1');
    expect(await name('2026-01-07 09:00')).toBe('Records 1');
  });

  it('leaves the leads alone: the resting kind can still be a lead', async () => {
    await today('2026-01-05 09:00');
    const next = await today('2026-01-06 09:00');
    expect(next.quest?.place.name).toBe('Tea 1');
    expect(next.deck.map((d) => d.place.name)).toEqual(expect.arrayContaining(['Noodles 2', 'Noodles 3', 'Records 1']));
  });

  it.each(['completed', 'skipped', 'expired'])('counts a quest that was %s', async (status) => {
    await today('2026-01-05 09:00');
    await owner.query(`UPDATE quests SET status = $2::quest_status, updated_at = created_at WHERE user_id = $1`, [userId, status]);
    expect(await name('2026-01-06 09:00')).toBe('Tea 1');
  });

  it('counts a quest set aside earlier the same day', async () => {
    await today('2026-01-05 09:00');
    await owner.query(`UPDATE quests SET status = 'skipped', updated_at = created_at WHERE user_id = $1`, [userId]);
    expect(await name('2026-01-05 10:00')).toBe('Tea 1');
  });

  it('gives a commuter the same quest back that evening', async () => {
    await today('2026-01-05 08:00');
    await today('2026-01-05 09:00', false, FAR); // expires the first one: moved
    await owner.query(`DELETE FROM quests WHERE user_id = $1 AND status = 'offered'`, [userId]);
    expect(await name('2026-01-05 18:00')).toBe('Noodles 1');
  });

  it('forgets an offer onboarding dropped', async () => {
    await today('2026-01-05 09:00');
    await owner.query(
      `UPDATE quests SET status = 'expired', reasons = reasons || '{"expired": "reseeded"}' WHERE user_id = $1`, [userId],
    );
    expect(await name('2026-01-05 09:05')).toBe('Noodles 1');
  });

  it('does not give a place people found closed, though it ranked first', async () => {
    const [noodles1] = placeIds;
    await owner.query('INSERT INTO place_reliability (place_id, successes, failures) VALUES ($1, 0, 3)', [noodles1]);
    try {
      expect(await name('2026-01-05 09:00')).toBe('Noodles 2');
    } finally {
      await owner.query('DELETE FROM place_reliability WHERE place_id = $1', [noodles1]);
    }
  });

  it('does not vary the shared demo account', async () => {
    await today('2026-01-05 09:00', true);
    expect(await name('2026-01-06 09:00', true)).toBe('Noodles 1');
  });
});
