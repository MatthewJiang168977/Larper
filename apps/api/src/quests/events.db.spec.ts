import { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import type { TagsService } from '../profile/tags.service';
import type { AreasService } from './areas.service';
import { QuestsService } from './quests.service';

// Events are not places (eligibility.ts, rule f), against a real database. The case this
// comes from: "BC/EFA Broadway Flea Market", one day each September, offered day after day.
// Its real Overture id and categories. Same rules as trust-gate.db.spec; the places sit in
// Auckland, away from every other suite's.
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;

const HERE = { lat: -36.85, lng: 174.76 };
const FLEA_MARKET = ['shopping', 'second_hand_store', 'flea_market'];

describeDb('events are not offered (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  const placeIds: string[] = [];
  const userIds: string[] = [];
  let bcefa: string;
  let brooklyn: string;

  // A cache that keeps what it is given, so a deck stored earlier can be served again.
  const stored = new Map<string, unknown>();
  const cache = {
    getOrSet: async (k: string, _t: number, fn: () => Promise<unknown>) => {
      const hit = stored.has(k);
      if (!hit) stored.set(k, await fn());
      return { value: stored.get(k), hit };
    },
  };
  const areas = { survey: async () => ({ pending: [], failed: [], outside: [] }) };
  const tags = { ready: async () => undefined, slotOf: () => undefined } as unknown as TagsService;
  const service = () => {
    const q = new QuestsService(pool, cache as unknown as CacheService, tags, areas as unknown as AreasService);
    q.gate = { minConfidence: 0.7, closedOnArrival: false };
    return q;
  };

  const place = async (name: string, overtureId: string) => {
    const { rows } = await owner.query<{ id: string }>(
      `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
       VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5::text[],
               'test-events-' || gen_random_uuid(), '{flea-market}', array_fill(0, ARRAY[160])::vector, 0.77)
       RETURNING id::text`,
      [overtureId, name, HERE.lng, HERE.lat, FLEA_MARKET],
    );
    placeIds.push(rows[0].id);
    return rows[0].id;
  };
  const user = async () => {
    const { rows } = await owner.query<{ id: string }>(
      `INSERT INTO users (clerk_id) VALUES ('test_events_' || gen_random_uuid()) RETURNING id::text`,
    );
    userIds.push(rows[0].id);
    return rows[0].id;
  };
  const quest = async (userId: string, placeId: string, status: 'offered' | 'accepted') =>
    (
      await owner.query<{ id: string }>(
        `INSERT INTO quests (user_id, place_id, status, score, reasons, origin, accepted_at)
         VALUES ($1, $2, $3::quest_status, 1, '{}', ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography,
                 CASE WHEN $3 = 'accepted' THEN now() END)
         RETURNING id::text`,
        [userId, placeId, status, HERE.lng, HERE.lat],
      )
    ).rows[0].id;
  const today = (userId: string) => service().today(userId, HERE.lat, HERE.lng, 1500);

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'events.db.spec');
    bcefa = await place('BC/EFA Broadway Flea Market', '90d28e53-368a-44cc-866f-bfcf73a95346');
    brooklyn = await place('Brooklyn Flea', 'test-events-brooklyn-flea');
  });

  afterAll(async () => {
    for (const id of userIds) {
      await owner.query('DELETE FROM outbox WHERE key = $1', [id]);
      await owner.query('DELETE FROM users WHERE id = $1', [id]); // cascades to quests
    }
    if (placeIds.length) await owner.query('DELETE FROM places WHERE id = ANY($1::bigint[])', [placeIds]);
    await pool.end();
    await owner.end();
  });
  beforeEach(() => stored.clear());

  it('offers the weekly market, and the flea market is neither the quest nor a lead', async () => {
    const r = await today(await user());
    expect(r.quest?.place.id).toBe(brooklyn);
    expect(r.deck.map((d) => d.place.id)).not.toContain(bcefa);
  });

  it('does not serve a deck cached before the rule', async () => {
    const u = await user();
    await today(u);
    const [key, deck] = [...stored.entries()].find(([k]) => k.startsWith('deck:'))!;
    // What the previous release had cached for this person: the flea market on top, under v9.
    const [top] = deck as object[];
    stored.clear();
    stored.set(key.replace(/^deck:[^:]+:/, 'deck:v9:'), [{ ...top, id: bcefa, name: 'BC/EFA Broadway Flea Market' }]);
    await owner.query('DELETE FROM quests WHERE user_id = $1', [u]);

    const r = await today(u);
    expect(r.quest?.place.id).toBe(brooklyn);
    expect(r.deck.map((d) => d.place.id)).not.toContain(bcefa);
  });

  it('takes back an offer nobody has answered', async () => {
    const u = await user();
    const old = await quest(u, bcefa, 'offered');
    const r = await today(u);
    expect(r.quest?.place.id).toBe(brooklyn);
    const { rows } = await owner.query('SELECT status::text, reasons, origin FROM quests WHERE id = $1', [old]);
    expect(rows[0]).toEqual({ status: 'expired', reasons: { expired: 'event' }, origin: null });
    const sent = await owner.query('SELECT 1 FROM outbox WHERE key = $1', [u]);
    expect(sent.rows).toHaveLength(0);
  });

  it('never takes back an accepted quest', async () => {
    const u = await user();
    const id = await quest(u, bcefa, 'accepted');
    const r = await today(u);
    expect(r.quest).toMatchObject({ id, status: 'accepted', place: { id: bcefa } });
  });
});
