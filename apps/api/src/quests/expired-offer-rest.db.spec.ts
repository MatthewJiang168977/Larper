import { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import type { TagsService } from '../profile/tags.service';
import type { AreasService } from './areas.service';
import { QuestsService } from './quests.service';
import type { Scored } from './scoring';

// An expired offer rests its place. The case this comes from: "BC/EFA Broadway Flea Market"
// was offered four times running, each offer expiring untouched. And the commuter, who
// expires every offer by moving. Times are New York wall-clock, passed to today() as "now".
// Same rules as accepted-expiry.db.spec: skipped unless TEST_DATABASE_URL is set.
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;

const HOME = { lat: 40.7596, lng: -73.8303 }; // Flushing
const WORK = { lat: 40.7549, lng: -73.984 }; // Midtown, about 13 km away

describeDb('resting a place after its offer expired (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let quests: QuestsService;
  let userId: string;
  const placeIds: string[] = [];
  const names = new Map<string, string>(); // place id -> name
  let flea: Scored;
  let other: Scored;
  let third: Scored;
  let home: Scored[];
  let work: Scored[];
  // What rank() returns, by where the deck is built.
  let deckFor: (lng: number) => Scored[];

  const cache = { getOrSet: async (_k: string, _t: number, fn: () => Promise<unknown>) => ({ value: await fn(), hit: false }) };
  const areas = { survey: async () => ({ pending: [], failed: [], outside: [] }) };

  // score falls with each place made, so mmr keeps a list in the order it is given.
  let score = 100;
  const place = async (name: string, at: { lat: number; lng: number }): Promise<Scored> => {
    const { rows } = await owner.query<{ id: string }>(
      `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
       VALUES ('test-offer-rest-' || gen_random_uuid(), $1,
               ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, '{cafe}', 'test-rest-' || gen_random_uuid(), '{cafe}',
               array_fill(0, ARRAY[160])::vector, 0.9)
       RETURNING id::text`,
      [name, at.lng, at.lat],
    );
    const id = rows[0].id;
    placeIds.push(id);
    names.set(id, name);
    score -= 1;
    return {
      id, name, lat: at.lat, lng: at.lng, category: 'cafe', tags: [`tag-${id}`],
      taste: 0.5, chainLocations: 1, confidence: 0.9, distanceM: 0, website: null, instagram: null, phone: null,
      score, parts: { fit: 1, rarity: 0, indie: 1, quality: 1, decay: 1 },
      reasons: { liked: [], rarest: null, indie: true },
    };
  };

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'expired-offer-rest.db.spec');
    quests = new QuestsService(pool, cache as unknown as CacheService, {} as TagsService, areas as unknown as AreasService);
    userId = (
      await owner.query<{ id: string }>(
        `INSERT INTO users (clerk_id) VALUES ('test_offer_rest_' || gen_random_uuid()) RETURNING id::text`,
      )
    ).rows[0].id;
    flea = await place('BC/EFA Broadway Flea Market', WORK);
    other = await place('Test Second Place', WORK);
    third = await place('Test Third Place', WORK);
    home = [];
    for (const n of [1, 2, 3, 4]) home.push(await place(`Home ${n}`, HOME));
    work = [];
    for (const n of [1, 2, 3, 4]) work.push(await place(`Work ${n}`, WORK));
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
    await owner.query('DELETE FROM outbox WHERE key = $1', [userId]);
    deckFor = () => [flea, other, third];
    jest
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .spyOn(quests as any, 'rank')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .mockImplementation((async (...args: any[]) => deckFor(args[3])) as never);
  });
  afterEach(() => jest.restoreAllMocks());

  // New York wall-clock time as an instant, e.g. ny('2027-01-05 08:00').
  const ny = async (local: string) =>
    (await owner.query<{ t: Date }>(`SELECT ($1::timestamp AT TIME ZONE 'America/New_York') AS t`, [local])).rows[0].t;

  const today = async (local: string, at = WORK, demo = false) =>
    quests.today(userId, at.lat, at.lng, 1500, demo, await ny(local));
  const offered = async (local: string, at = WORK, demo = false) => (await today(local, at, demo)).quest!;

  describe('an offer left untouched', () => {
    it('is followed by another place, and the flea market leaves the leads too', async () => {
      expect((await offered('2027-01-05 09:00')).place.name).toBe('BC/EFA Broadway Flea Market');
      const next = await today('2027-01-06 09:00'); // 24 h later, same spot
      expect(next.quest?.place.id).toBe(other.id);
      expect(next.deck.map((d) => d.place.id)).toEqual([third.id]);
    });

    it('comes back after seven days', async () => {
      await offered('2027-01-05 09:00');
      await offered('2027-01-06 09:00'); // the flea market's offer expires here
      expect((await offered('2027-01-13 08:00')).place.id).not.toBe(flea.id);
      expect((await offered('2027-01-14 09:00')).place.id).toBe(flea.id);
    });

    it('is offered again when there is nothing else, never an empty deck', async () => {
      deckFor = () => [flea];
      const first = await offered('2027-01-05 09:00');
      const next = await offered('2027-01-06 09:00');
      expect(next.id).not.toBe(first.id);
      expect(next.place.id).toBe(flea.id);
    });

    it('when everything is resting, the place resting longest comes first', async () => {
      deckFor = () => [flea, other];
      await offered('2027-01-05 09:00'); // flea
      expect((await offered('2027-01-06 09:00')).place.id).toBe(other.id); // flea rests from the 6th
      expect((await offered('2027-01-07 09:00')).place.id).toBe(flea.id); // other rests from the 7th
      expect((await offered('2027-01-08 09:00')).place.id).toBe(other.id);
    });

    it('moves no taste and writes nothing to the outbox', async () => {
      await owner.query(
        `INSERT INTO taste_profiles (user_id, vec, source)
         VALUES ($1, array_fill(0.5, ARRAY[160])::vector, 'onboarding') ON CONFLICT (user_id) DO NOTHING`,
        [userId],
      );
      const profile = async () =>
        (await owner.query('SELECT vec::text, updated_at FROM taste_profiles WHERE user_id = $1', [userId])).rows;
      const before = await profile();
      expect(before).toHaveLength(1);
      await offered('2027-01-05 09:00');
      await offered('2027-01-06 09:00');
      expect(await profile()).toEqual(before);
      const { rows } = await owner.query('SELECT 1 FROM outbox WHERE key = $1', [userId]);
      expect(rows).toHaveLength(0);
    });

    it('rests nothing for the shared demo account', async () => {
      await offered('2027-01-05 09:00', WORK, true);
      expect((await offered('2027-01-06 09:00', WORK, true)).place.id).toBe(flea.id);
    });

    it('rests nothing when onboarding dropped the offer', async () => {
      const first = await offered('2027-01-05 09:00');
      await owner.query(
        `UPDATE quests SET status = 'expired', reasons = reasons || '{"expired": "reseeded"}' WHERE id = $1`,
        [first.id],
      );
      expect((await offered('2027-01-05 09:05')).place.id).toBe(flea.id);
    });
  });

  it.each([
    ['with', true],
    ['without', false], // rows from before migration 0016
  ])('rests nothing when an accepted quest %s accepted_at lapses', async (_label, stamped) => {
    const first = await offered('2027-01-05 09:00');
    await owner.query(`UPDATE quests SET status = 'accepted', accepted_at = $2, updated_at = $3 WHERE id = $1`, [
      first.id,
      stamped ? await ny('2027-01-05 09:05') : null,
      await ny('2027-01-05 09:05'),
    ]);
    const next = await offered('2027-01-06 09:00');
    expect(next.id).not.toBe(first.id);
    expect(next.place.id).toBe(flea.id);
  });

  it('rests nothing for an accepted quest that lapsed before expiries were marked', async () => {
    const first = await offered('2027-01-05 09:00');
    await owner.query(`UPDATE quests SET status = 'expired', accepted_at = $2, updated_at = $3 WHERE id = $1`, [
      first.id,
      await ny('2027-01-05 09:05'),
      await ny('2027-01-06 04:00'),
    ]);
    expect((await offered('2027-01-06 09:00')).place.id).toBe(flea.id);
  });

  it('a commuter is not offered the same places day after day', async () => {
    deckFor = (lng) => (lng > -73.9 ? home : work);
    const day = async (date: string) => [
      await offered(`${date} 08:00`, HOME),
      await offered(`${date} 09:00`, WORK),
      await offered(`${date} 18:00`, HOME),
    ];
    const seen = (qs: { place: { id: string } }[]) => qs.map((q) => names.get(q.place.id));

    const one = await day('2027-01-05');
    // Home 1 moved away from in the morning, so it may come back that evening.
    expect(seen(one)).toEqual(['Home 1', 'Work 1', 'Home 1']);
    const two = await day('2027-01-06');
    expect(two[0].id).toBe(one[2].id); // last evening's offer, still open: not a new one
    expect(seen(two)).toEqual(['Home 1', 'Work 2', 'Home 2']);
    const three = await day('2027-01-07');
    expect(seen(three)).toEqual(['Home 2', 'Work 3', 'Home 3']);
  });

  it('takes the day from New York, not UTC', async () => {
    deckFor = (lng) => (lng > -73.9 ? home : work);
    await offered('2027-01-05 18:00', WORK); // Work 1, at 23:00 UTC
    await offered('2027-01-05 20:00', HOME); // moved, at 01:00 UTC on the 6th
    expect((await offered('2027-01-05 20:30', WORK)).place.id).toBe(work[0].id);
  });

  it('counts an offer both old and far as left untouched, resting from when it expired', async () => {
    deckFor = (lng) => (lng > -73.9 ? home : work);
    await offered('2027-01-05 09:00', WORK); // Work 1
    await offered('2027-01-08 09:00', HOME); // three days old and far
    expect((await offered('2027-01-12 12:00', WORK)).place.id).toBe(work[1].id);
  });

  it('counts a moved offer\'s seven days from when it was offered, not expired', async () => {
    deckFor = (lng) => (lng > -73.9 ? home : work);
    await offered('2027-01-05 09:00', WORK); // Work 1
    await offered('2027-01-05 18:00', HOME); // moved
    // Seven days and three hours after the offer; six days and eighteen hours after the expiry.
    expect((await offered('2027-01-12 12:00', WORK)).place.id).toBe(work[0].id);
  });

  it('keeps a moved offer resting for the whole seven days', async () => {
    deckFor = (lng) => (lng > -73.9 ? home : work);
    await offered('2027-01-05 09:00', WORK); // Work 1
    await offered('2027-01-05 18:00', HOME); // Work 1 expires: moved
    expect((await offered('2027-01-12 08:00', WORK)).place.id).toBe(work[1].id);
    await offered('2027-01-12 09:30', HOME);
    expect((await offered('2027-01-13 09:00', WORK)).place.id).toBe(work[0].id);
  });
});
