import { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import type { TagsService } from '../profile/tags.service';
import type { AreasService } from './areas.service';
import { QuestsService } from './quests.service';
import type { Scored } from './scoring';

// An accepted quest ends at 04:00 New York time the morning after the day it was accepted;
// distance never ends it, and the expiry is neutral (no outbox row, so no QuestEvent and
// no PlaceReport). The boundary is SQL, so these are database specs; "now" is passed to
// today() so no clock is faked. Same rules as done-today.db.spec: skipped unless
// TEST_DATABASE_URL is set, refuses a live stack, brings and deletes its own rows.
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;

const HERE = { lat: 40.7312, lng: -73.9971 };
const FAR = { lat: 40.9, lng: -73.5 }; // about 45 km from HERE

describeDb('accepted quest expiry (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let quests: QuestsService;
  let userId: string;
  let placeId: string;
  let leadId: string;

  const cache = { getOrSet: async (_k: string, _t: number, fn: () => Promise<unknown>) => ({ value: await fn(), hit: false }) };
  const areas = { survey: async () => ({ pending: [], failed: [], outside: [] }) };

  const place = async (name: string) =>
    (
      await owner.query<{ id: string }>(
        `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
         VALUES ('test-accepted-expiry-' || gen_random_uuid(), $1,
                 ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, '{cafe}', 'test-aexp-' || gen_random_uuid(), '{cafe}',
                 array_fill(0, ARRAY[160])::vector, 0.9)
         RETURNING id::text`,
        [name, HERE.lng, HERE.lat],
      )
    ).rows[0].id;

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'accepted-expiry.db.spec');
    quests = new QuestsService(pool, cache as unknown as CacheService, {} as TagsService, areas as unknown as AreasService);
    userId = (
      await owner.query<{ id: string }>(
        `INSERT INTO users (clerk_id) VALUES ('test_accepted_expiry_' || gen_random_uuid()) RETURNING id::text`,
      )
    ).rows[0].id;
    placeId = await place('Test Accepted Cafe');
    leadId = await place('Test Lead Cafe');
  });

  afterAll(async () => {
    if (userId) {
      await owner.query('DELETE FROM outbox WHERE key = $1', [userId]);
      await owner.query('DELETE FROM users WHERE id = $1', [userId]); // cascades to quests
      await owner.query('DELETE FROM places WHERE id = ANY($1::bigint[])', [[placeId, leadId]]);
    }
    await pool.end();
    await owner.end();
  });

  // New York wall-clock time as an instant, e.g. ny('2026-12-01 23:30').
  const ny = async (local: string) =>
    (await owner.query<{ t: Date }>(`SELECT ($1::timestamp AT TIME ZONE 'America/New_York') AS t`, [local])).rows[0].t;

  const accept = async (acceptedAt: Date | null, updatedAt: Date = acceptedAt ?? new Date()) =>
    (
      await owner.query<{ id: string }>(
        `INSERT INTO quests (user_id, place_id, status, score, reasons, origin, accepted_at, updated_at)
         VALUES ($1, $2, 'accepted', 1, '{}', ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5, $6)
         RETURNING id::text`,
        [userId, placeId, HERE.lng, HERE.lat, acceptedAt, updatedAt],
      )
    ).rows[0].id;

  const state = async (id: string) =>
    (await owner.query<{ status: string; origin: unknown }>('SELECT status, origin FROM quests WHERE id = $1', [id])).rows[0];

  beforeEach(async () => {
    await owner.query('DELETE FROM quests WHERE user_id = $1', [userId]);
    await owner.query('DELETE FROM outbox WHERE key = $1', [userId]);
    const lead: Scored = {
      id: leadId, name: 'Test Lead Cafe', lat: HERE.lat, lng: HERE.lng, category: 'cafe', tags: ['cafe'],
      taste: 0.5, chainLocations: 1, confidence: 0.9, distanceM: 0, website: null, instagram: null, phone: null,
      score: 1, parts: { fit: 1, rarity: 0, indie: 1, quality: 1, decay: 1 },
      reasons: { liked: [], rarest: null, indie: true },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    jest.spyOn(quests as any, 'rank').mockResolvedValue([lead]);
  });
  afterEach(() => jest.restoreAllMocks());

  const today = (now: Date, at = HERE) => quests.today(userId, at.lat, at.lng, 1500, false, now);

  // [label, accepted (New York time), last moment it survives, first moment it is gone]
  // The DST rows are the point: the zone's offset changes between accepting and expiry.
  it.each([
    ['accepted late at night', '2026-12-01 23:30', '2026-12-02 03:59:59', '2026-12-02 04:00'],
    ['accepted mid-morning', '2026-12-01 10:00', '2026-12-02 03:59:59', '2026-12-02 04:00'],
    ['accepted just after midnight still lasts to the next morning', '2026-12-01 00:30', '2026-12-02 03:59:59', '2026-12-02 04:00'],
    ['spring forward (clocks skip 02:00 on 2027-03-14)', '2027-03-13 10:00', '2027-03-14 03:59:59', '2027-03-14 04:00'],
    ['spring forward, accepted on the day itself', '2027-03-14 10:00', '2027-03-15 03:59:59', '2027-03-15 04:00'],
    ['fall back (01:00 happens twice on 2027-11-07)', '2027-11-06 23:30', '2027-11-07 03:59:59', '2027-11-07 04:00'],
  ])('%s', async (_label, accepted, lastAlive, gone) => {
    const id = await accept(await ny(accepted));
    await today(await ny(lastAlive));
    expect(await state(id)).toMatchObject({ status: 'accepted' });
    await today(await ny(gone));
    expect(await state(id)).toEqual({ status: 'expired', origin: null });
  });

  it('keeps the same quest until the boundary, wherever the user goes', async () => {
    const id = await accept(await ny('2026-12-01 10:00'));
    const res = await today(await ny('2026-12-02 03:00'), FAR); // 45 km away, hours later
    expect(res.quest).toMatchObject({ id, status: 'accepted' });
  });

  it('falls back to updated_at for a quest with no accepted_at', async () => {
    const id = await accept(null, await ny('2026-12-01 10:00'));
    await today(await ny('2026-12-02 03:59'));
    expect(await state(id)).toMatchObject({ status: 'accepted' });
    await today(await ny('2026-12-02 04:00'));
    expect(await state(id)).toMatchObject({ status: 'expired' });
  });

  it('offers a new quest after the boundary and writes nothing to the outbox for the expiry', async () => {
    const id = await accept(await ny('2026-12-01 23:30'));
    const before = await today(await ny('2026-12-02 03:00'));
    expect(before.quest).toMatchObject({ id, status: 'accepted' });

    const after = await today(await ny('2026-12-02 04:30'));
    expect(after.quest).toMatchObject({ status: 'offered', place: { id: leadId } });
    expect(after.quest?.id).not.toBe(id);
    expect(await state(id)).toEqual({ status: 'expired', origin: null });
    const { rows } = await owner.query('SELECT 1 FROM outbox WHERE key = $1', [userId]);
    expect(rows).toHaveLength(0);
  });

  it('does not exclude the expired quest\'s place from the next deck', async () => {
    await accept(await ny('2026-12-01 10:00')); // at placeId
    await today(await ny('2026-12-02 05:00'));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const excluded: Set<string> = await (quests as any).recentlyDone(userId);
    expect(excluded.has(placeId)).toBe(false);
  });
});
