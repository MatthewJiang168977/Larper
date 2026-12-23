import { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import { parseHoursText } from '../hours/parse';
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

  // Community gardens (gardens.ts). ranker.ts marks them; here they rank first.
  describe('community gardens', () => {
    let gardens: string[];
    let withGardens: Scored[];
    const hours = (id: string, text: string, on: string) =>
      owner.query(
        `INSERT INTO place_facts (place_id, kind, hours_raw, schedule, created_at)
         VALUES ($1, 'hours', $2, $3::jsonb, $4::timestamp AT TIME ZONE 'America/New_York')`,
        [id, text, JSON.stringify(parseHoursText(text)), on],
      );
    const names = (r: Awaited<ReturnType<typeof today>>) => ({ quest: r.quest?.place.name, leads: r.deck.map((d) => d.place.name) });

    beforeAll(async () => {
      const made = [await place('Garden 1', ['park'], 0.99), await place('Garden 2', ['botanical'], 0.98)];
      gardens = made.map((p) => p.id);
      withGardens = [...made.map((p) => ({ ...p, garden: true as const })), ...ranked];
    });
    beforeEach(async () => {
      await owner.query('DELETE FROM place_facts WHERE place_id = ANY($1::bigint[])', [gardens]);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      jest.spyOn(quests as any, 'rank').mockImplementation((async () => withGardens) as never);
    });

    it.each([false, true])('in winter: neither quest nor lead, even with hours on file (demo: %s)', async (demo) => {
      await hours(gardens[0], '24/7', '2026-01-04 09:00');
      const r = names(await today('2026-01-05 09:00', demo));
      expect(r.quest).toBe('Noodles 1');
      expect(r.leads.filter((n) => n.startsWith('Garden'))).toEqual([]);
    });

    it.each([false, true])('in season: a lead, never the quest, without hours checked by hand (demo: %s)', async (demo) => {
      const r = names(await today('2026-05-05 09:00', demo));
      expect(r.quest).toBe('Noodles 1');
      expect(r.leads).toEqual(expect.arrayContaining(['Garden 1', 'Garden 2']));
    });

    it('in season: can be the quest once its hours are checked by hand', async () => {
      await hours(gardens[1], '24/7', '2026-05-01 09:00');
      expect(names(await today('2026-05-05 09:00')).quest).toBe('Garden 2');
    });

    it('in season: not the quest when those hours say it is closed', async () => {
      await hours(gardens[0], 'Mo-Su 09:00-17:00', '2026-05-01 09:00');
      expect(names(await today('2026-05-05 20:00')).quest).toBe('Noodles 1');
    });

    it('gives leads and no quest when only gardens are left', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      jest.spyOn(quests as any, 'rank').mockImplementation((async () => withGardens.slice(0, 2)) as never);
      expect(names(await today('2026-05-05 09:00'))).toEqual({ quest: undefined, leads: ['Garden 1', 'Garden 2'] });
    });
  });

  // QUEST_HAND_CHECKED (hand-checked.ts), with a checked area drawn around HERE.
  describe('hand-checked quests', () => {
    const BOX = { slug: 'box', name: 'Box', ring: [[-73.99, 40.75], [-73.98, 40.75], [-73.98, 40.76], [-73.99, 40.76], [-73.99, 40.75]] as const };
    const verdict = (placeName: string, kind: string, on = '2026-01-04 09:00') =>
      owner.query(
        `INSERT INTO place_facts (place_id, kind, created_at) VALUES ($1, $2, $3::timestamp AT TIME ZONE 'America/New_York')`,
        [ranked.find((p) => p.name === placeName)!.id, kind, on],
      );
    beforeEach(async () => {
      quests.handCheckedAreas = [BOX];
      await owner.query('DELETE FROM place_facts WHERE place_id = ANY($1::bigint[])', [placeIds]);
    });
    afterEach(async () => {
      quests.handCheckedAreas = [];
      await owner.query('DELETE FROM place_facts WHERE place_id = ANY($1::bigint[])', [placeIds]);
    });

    it.each([false, true])('only a checked place is the quest; the rest are leads (demo: %s)', async (demo) => {
      await verdict('Tea 1', 'verified');
      const r = await today('2026-01-05 09:00', demo);
      expect(r.quest?.place.name).toBe('Tea 1');
      expect(r.deck.map((d) => d.place.name)).toEqual(expect.arrayContaining(['Noodles 1', 'Records 1']));
    });

    it('still varies the kind among the checked ones', async () => {
      await verdict('Noodles 1', 'great');
      await verdict('Noodles 2', 'great');
      await verdict('Records 1', 'verified');
      expect(await name('2026-01-05 09:00')).toBe('Noodles 1');
      expect(await name('2026-01-06 09:00')).toBe('Records 1');
    });

    it('gives leads and no quest when none is checked, or the check is over 90 days old', async () => {
      await verdict('Tea 1', 'great', '2025-10-01 09:00');
      const r = await today('2026-01-05 09:00');
      expect(r.quest).toBeNull();
      expect(r.deck).toHaveLength(ranked.length);
    });

    it('goes by the latest verdict', async () => {
      await verdict('Tea 1', 'great', '2026-01-02 09:00');
      await verdict('Tea 1', 'closed', '2026-01-03 09:00');
      await verdict('Records 1', 'verified');
      const r = await today('2026-01-05 09:00');
      expect(r.quest?.place.name).toBe('Records 1');
      expect(r.deck.map((d) => d.place.name)).not.toContain('Tea 1');
    });

    it('changes nothing outside the checked area, or when off', async () => {
      await verdict('Tea 1', 'great');
      quests.handCheckedAreas = [{ ...BOX, ring: BOX.ring.map(([lng, lat]) => [lng + 1, lat] as const) }];
      expect(await name('2026-01-05 09:00')).toBe('Noodles 1');
    });

    it('runs the real query with checked places first', async () => {
      const id = ranked[3].id;
      const rows = await (quests as unknown as {
        candidates(u: string, lat: number, lng: number, r: number, c: Set<string> | null): Promise<{ id: string }[]>;
      }).candidates(userId, HERE.lat, HERE.lng, 1500, new Set([id]));
      expect(rows.map((r) => r.id)).toContain(id);
    });
  });

  it('does not link to a website that is not the place\'s any more', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    jest.spyOn(quests as any, 'rank').mockImplementation((async () =>
      ranked.map((p) => ({ ...p, website: p.name === 'Tea 1' ? 'http://www.sundaescones.com/' : 'https://example.com' }))) as never);
    const { deck } = await today('2026-01-05 09:00');
    const site = new Map(deck.map((d) => [d.place.name, d.place.website]));
    expect(site.get('Tea 1')).toBeNull();
    expect(site.get('Records 1')).toBe('https://example.com');
  });

  it('does not vary the shared demo account', async () => {
    await today('2026-01-05 09:00', true);
    expect(await name('2026-01-06 09:00', true)).toBe('Noodles 1');
  });
});
