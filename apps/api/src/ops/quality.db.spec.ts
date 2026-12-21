import ngeohash from 'ngeohash';
import { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import { deckFor, RADIUS_M } from '../eval/eval';
import type { TagsService } from '../profile/tags.service';
import type { AreasService } from '../quests/areas.service';
import { QuestsService } from '../quests/quests.service';
import { snapshot } from './eval-snapshot';
import { loadFeedback } from './feedback-report';
import { loadFunnel } from './funnel-report';
import { goldenRows } from './golden-export';

// The pick-quality scripts' SQL against a real database, as the API's role. The places sit at
// one of the eval's points; nothing else in the specs does.
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;
const AT = { lat: 40.7359, lng: -73.9906 };

describeDb('pick-quality queries (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  const placeIds: string[] = [];
  const userIds: string[] = [];

  const place = async (name: string, northM: number, confidence: number) => {
    const { rows } = await owner.query<{ id: string; overtureId: string }>(
      `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
       VALUES ('test-quality-' || gen_random_uuid(), $1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
               '{food_and_drink,cafe}', 'test-quality-' || gen_random_uuid(), '{cafe}', array_fill(0, ARRAY[160])::vector, $4::real)
       RETURNING id::text, overture_id AS "overtureId"`,
      [name, AT.lng, AT.lat + northM / 111_320, confidence],
    );
    placeIds.push(rows[0].id);
    return rows[0];
  };
  const user = async () => {
    const { rows } = await owner.query<{ id: string }>(
      `INSERT INTO users (clerk_id) VALUES ('test_quality_' || gen_random_uuid()) RETURNING id::text`,
    );
    userIds.push(rows[0].id);
    return rows[0].id;
  };

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'quality.db.spec');
  });
  afterAll(async () => {
    for (const id of userIds) {
      await owner.query('DELETE FROM outbox WHERE key = $1', [id]);
      await owner.query('DELETE FROM users WHERE id = $1', [id]);
    }
    if (placeIds.length) await owner.query('DELETE FROM places WHERE id = ANY($1::bigint[])', [placeIds]);
    await pool.end();
    await owner.end();
  });

  it('exports the latest verdict per place as the golden set, notes only when asked', async () => {
    const a = await place('Golden A', 0, 0.9);
    await owner.query(
      `INSERT INTO place_facts (place_id, kind, note, created_at) VALUES
         ($1, 'closed', NULL, '2026-11-01T12:00:00Z'), ($1, 'great', NULL, '2026-11-02T12:00:00Z'),
         ($1, 'note', 'ask for the back', '2026-11-02T12:00:00Z')`,
      [a.id],
    );
    const mine = async (notes: boolean) => (await goldenRows(pool, notes)).filter((r) => r.overtureId === a.overtureId);
    expect(await mine(false)).toEqual([{ overtureId: a.overtureId, rating: 'great', note: '', ratedAt: '2026-11-02' }]);
    expect((await mine(true))[0].note).toBe('ask for the back');
  });

  it('reads the funnel without excluded users or simulated check-ins', async () => {
    const p = await place('Funnel Spot', 30, 0.9);
    const real = await user();
    const mine = await user();
    const insert = (userId: string, status: string, reasons: object) =>
      owner.query(
        `INSERT INTO quests (user_id, place_id, status, score, reasons, accepted_at, completed_at, worth_it, worth_it_at)
         VALUES ($1, $2, $3::quest_status, 1, $4::jsonb, now(), now(), 'yes', now())`,
        [userId, p.id, status, JSON.stringify(reasons)],
      );
    await insert(real, 'completed', {});
    await insert(real, 'completed', { simulated: true });
    await insert(mine, 'completed', {});
    const rows = (await loadFunnel(pool, [mine])).filter((q) => [real, mine].includes(q.userId));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: real, worthIt: 'yes', wasOpen: null });
  });

  it('reads feedback by leaf category, without excluded users, simulated check-ins or old quests', async () => {
    const p = await place('Feedback Spot', 40, 0.9);
    const real = await user();
    const mine = await user();
    const since = new Date(Date.now() - 86_400_000);
    const insert = (userId: string, status: string, reasons: object, skip: string | null, createdAt = new Date()) =>
      owner.query(
        `INSERT INTO quests (user_id, place_id, status, score, reasons, skip_reason, created_at)
         VALUES ($1, $2, $3::quest_status, 1, $4::jsonb, $5::skip_reason, $6)`,
        [userId, p.id, status, JSON.stringify(reasons), skip, createdAt],
      );
    await insert(real, 'skipped', {}, 'not_my_thing');
    await insert(real, 'completed', { simulated: true }, null);
    await insert(real, 'skipped', {}, 'closed', new Date(Date.now() - 3 * 86_400_000));
    await insert(mine, 'skipped', {}, 'too_far');
    const before = await loadFeedback(pool, [mine, real], since);
    const rows = await loadFeedback(pool, [mine], since);
    expect(rows.length - before.length).toBe(1); // only the real user's one recent, unsimulated quest
    expect(rows).toContainEqual({
      category: 'cafe', tags: ['cafe'], status: 'skipped', skipReason: 'not_my_thing',
      accepted: false, worthIt: null, wasOpen: null,
    });
  });

  // The eval does the SQL part of ranking in memory: it must pick what the service picks, with
  // real vectors, a taste profile, area stats and places the gate refuses.
  it('ranks a snapshot in the same order as the service', async () => {
    // The earlier tests' places have all-zero vectors, which no loaded place has (a place that
    // fires no tag isn't loaded) and pgvector scores as NaN: start from none.
    await owner.query('DELETE FROM places WHERE id = ANY($1::bigint[])', [placeIds]);
    await owner.query(
      `INSERT INTO tags (slot, tag) VALUES (0, 'matcha'), (6, 'cafe'), (9, 'bakery') ON CONFLICT DO NOTHING`,
    );
    const slots = new Map(
      (await owner.query<{ slot: number; tag: string }>('SELECT slot, tag FROM tags')).rows.map((r) => [r.tag, r.slot]),
    );
    const dense = (weights: Record<string, number>) => {
      const v = new Array<number>(160).fill(0);
      for (const [tag, w] of Object.entries(weights)) v[slots.get(tag)!] = w;
      return v;
    };
    const tagged = async (name: string, northM: number, confidence: number, tags: string[], category = 'cafe') => {
      const p = await place(name, northM, confidence);
      const vec = dense(Object.fromEntries(tags.map((t) => [t, 1 / Math.sqrt(tags.length)])));
      await owner.query(`UPDATE places SET tags = $2, tag_vec = $3::vector, categories = $4 WHERE id = $1`, [
        p.id,
        tags,
        `[${vec.join(',')}]`,
        ['food_and_drink', category],
      ]);
    };
    await tagged('Order Matcha Far', 900, 0.95, ['matcha']);
    await tagged('Order Mixed', 400, 0.9, ['matcha', 'cafe']);
    await tagged('Order Cafe Near', 60, 0.99, ['cafe']);
    await tagged('Order Bakery', 200, 0.75, ['bakery']);
    await tagged('Order Doubtful', 20, 0.6, ['matcha']);
    await tagged('Order Blocked', 25, 0.99, ['matcha'], 'health_care');

    const places = await snapshot(pool);
    expect(places.find((p) => p.name === 'Order Mixed')!.vec).toEqual({
      matcha: expect.closeTo(Math.SQRT1_2, 5),
      cafe: expect.closeTo(Math.SQRT1_2, 5),
    });

    // The area stats the service reads, counted from the same places.
    const totals = new Map<string, number>();
    const counts = new Map<string, number>();
    for (const p of places) {
      const cell = ngeohash.encode(p.lat, p.lng, 6);
      totals.set(cell, (totals.get(cell) ?? 0) + 1);
      for (const t of p.tags) counts.set(`${cell} ${t}`, (counts.get(`${cell} ${t}`) ?? 0) + 1);
    }
    const cells = [...totals.keys()];
    await owner.query('DELETE FROM area_stats WHERE geohash6 = ANY($1)', [cells]);
    await owner.query('DELETE FROM area_totals WHERE geohash6 = ANY($1)', [cells]);
    for (const [cell, n] of totals) await owner.query('INSERT INTO area_totals (geohash6, places) VALUES ($1, $2)', [cell, n]);
    for (const [key, n] of counts) {
      const [cell, tag] = key.split(' ');
      await owner.query('INSERT INTO area_stats (geohash6, tag, count) VALUES ($1, $2, $3)', [cell, tag, n]);
    }

    const taste = dense({ matcha: 0.9, bakery: 0.3 });
    const u = await user();
    await owner.query(`INSERT INTO taste_profiles (user_id, vec, source) VALUES ($1, $2::vector, 'onboarding')`, [
      u,
      `[${taste.join(',')}]`,
    ]);
    const cache = { getOrSet: async (_k: string, _t: number, fn: () => Promise<unknown>) => ({ value: await fn(), hit: false }) };
    const quests = new QuestsService(
      pool,
      cache as unknown as CacheService,
      { ready: async () => undefined, slotOf: (t: string) => slots.get(t) } as unknown as TagsService,
      { survey: async () => ({ pending: [], failed: [], outside: [] }) } as unknown as AreasService,
    );
    try {
      const res = await quests.today(u, AT.lat, AT.lng, RADIUS_M);
      const served = [res.quest!.place.id, ...res.deck.map((d) => d.place.id)];
      const offline = deckFor(places, taste, slots, AT).map((p) => p.id);
      expect(served).toEqual(offline);
      expect(served.length).toBeGreaterThanOrEqual(4);
      expect(res.quest!.reasons.rarest).not.toBeNull();
    } finally {
      await owner.query('DELETE FROM area_stats WHERE geohash6 = ANY($1)', [cells]);
      await owner.query('DELETE FROM area_totals WHERE geohash6 = ANY($1)', [cells]);
    }
  });
});
