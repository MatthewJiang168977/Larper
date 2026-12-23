import { fromBinary } from '@bufbuild/protobuf';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import { QuestAction, QuestEventSchema, SkipReason } from '../gen/larper/events/v1/events_pb';
import type { TagsService } from '../profile/tags.service';
import type { AreasService } from './areas.service';
import { QuestsService } from './quests.service';
import { REOFFER_AFTER_DAYS, SKIP_REASONS, type QuestStatus, type ReofferKey } from './transitions';

// "Not today" and its optional reason against a real database: the column, the
// events in the outbox, and which ones move taste. Skipped unless TEST_DATABASE_URL is
// set; the same setup as checkin.db.spec.ts (the service as the API's role, fixtures
// and cleanup as the owner).
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;

describeDb('Not today and skip reasons (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let quests: QuestsService;
  let userId: string;
  let placeId: string;
  let questId: string;

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'skip-reason.db.spec');
    quests = new QuestsService(pool, {} as CacheService, {} as TagsService, {} as AreasService);
    const u = await owner.query<{ id: string }>(
      `INSERT INTO users (clerk_id) VALUES ('test_skipreason_' || gen_random_uuid()) RETURNING id::text`,
    );
    userId = u.rows[0].id;
    const p = await owner.query<{ id: string }>(
      `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
       VALUES ('test-skipreason-' || gen_random_uuid(), 'Test Cafe',
               ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography, '{cafe}', 'test-cafe', '{cafe}',
               array_fill(0, ARRAY[160])::vector, 0.9)
       RETURNING id::text`,
    );
    placeId = p.rows[0].id;
  });

  afterAll(async () => {
    if (userId) {
      await owner.query('DELETE FROM outbox WHERE key = $1', [userId]);
      await owner.query('DELETE FROM users WHERE id = $1', [userId]); // cascades to quests
      await owner.query('DELETE FROM places WHERE id = $1', [placeId]);
    }
    await pool.end();
    await owner.end();
  });

  const newQuest = async (status: QuestStatus, reason: string | null = null) => {
    await owner.query('DELETE FROM quests WHERE user_id = $1', [userId]);
    await owner.query('DELETE FROM outbox WHERE key = $1', [userId]);
    const q = await owner.query<{ id: string }>(
      `INSERT INTO quests (user_id, place_id, status, skip_reason, score, reasons, origin)
       VALUES ($1, $2, $3, $4, 1, '{}', ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography)
       RETURNING id::text`,
      [userId, placeId, status, reason],
    );
    questId = q.rows[0].id;
  };
  const row = async () =>
    (
      await owner.query<{ status: string; reason: string | null }>(
        'SELECT status, skip_reason AS reason FROM quests WHERE id = $1',
        [questId],
      )
    ).rows[0];
  // The user's events, oldest first, decoded as taste-worker would.
  const events = async () =>
    (await owner.query<{ payload: Buffer }>('SELECT payload FROM outbox WHERE key = $1 AND type = $2 ORDER BY id', [userId, QuestEventSchema.typeName])).rows.map(
      (r) => fromBinary(QuestEventSchema, r.payload),
    );

  it.each(['offered', 'accepted'] as const)('sets a quest that is %s aside, neutral: no SKIPPED event, reason unstated', async (status) => {
    await newQuest(status);
    await expect(quests.act(userId, questId, 'not-today')).resolves.toEqual({ id: questId, status: 'skipped' });
    expect(await row()).toEqual({ status: 'skipped', reason: 'unstated' });
    const [evt, ...rest] = await events();
    expect(rest).toHaveLength(0);
    expect(evt).toMatchObject({ questId, placeId, action: QuestAction.NOT_TODAY, skipReason: SkipReason.UNSPECIFIED });
  });

  it('records a neutral reason on the quest and on its event, with no taste penalty', async () => {
    await newQuest('accepted');
    await quests.act(userId, questId, 'not-today');
    await expect(quests.giveReason(userId, questId, 'closed')).resolves.toEqual({
      id: questId,
      status: 'skipped',
      reason: 'closed',
    });
    expect(await row()).toEqual({ status: 'skipped', reason: 'closed' });
    const evts = await events();
    expect(evts.map((e) => [e.action, e.skipReason])).toEqual([
      [QuestAction.NOT_TODAY, SkipReason.UNSPECIFIED],
      [QuestAction.NOT_TODAY, SkipReason.CLOSED],
    ]);
    expect(evts.some((e) => e.action === QuestAction.SKIPPED)).toBe(false);
  });

  it('"Not my thing" is the skip penalty: a SKIPPED event, carrying the reason', async () => {
    await newQuest('accepted');
    await quests.act(userId, questId, 'not-today');
    await quests.giveReason(userId, questId, 'not_my_thing');
    expect(await row()).toEqual({ status: 'skipped', reason: 'not_my_thing' });
    expect((await events()).at(-1)).toMatchObject({ action: QuestAction.SKIPPED, skipReason: SkipReason.NOT_MY_THING });
  });

  // Before accepting, a plain skip counts as a dislike whatever the person meant.
  it.each([
    { reason: 'too_far', action: QuestAction.NOT_TODAY, skipReason: SkipReason.TOO_FAR },
    { reason: 'not_today', action: QuestAction.NOT_TODAY, skipReason: SkipReason.NOT_TODAY },
    { reason: 'closed', action: QuestAction.NOT_TODAY, skipReason: SkipReason.CLOSED },
    { reason: 'not_my_thing', action: QuestAction.SKIPPED, skipReason: SkipReason.NOT_MY_THING },
  ] as const)('keeps "$reason" for a quest that was only offered', async ({ reason, action, skipReason }) => {
    await newQuest('offered');
    await quests.act(userId, questId, 'not-today');
    await quests.giveReason(userId, questId, reason);
    expect(await row()).toEqual({ status: 'skipped', reason });
    expect((await events()).map((e) => [e.action, e.skipReason])).toEqual([
      [QuestAction.NOT_TODAY, SkipReason.UNSPECIFIED],
      [action, skipReason],
    ]);
  });

  it('takes one reason only', async () => {
    await newQuest('accepted');
    await quests.act(userId, questId, 'not-today');
    await quests.giveReason(userId, questId, 'too_far');
    await expect(quests.giveReason(userId, questId, 'not_my_thing')).rejects.toThrow(
      new ConflictException('this quest already has a reason'),
    );
    expect(await row()).toEqual({ status: 'skipped', reason: 'too_far' });
    expect(await events()).toHaveLength(2); // nothing written for the refused one
  });

  it('a plain Skip keeps its penalty and takes no reason', async () => {
    await newQuest('offered');
    await quests.act(userId, questId, 'skip');
    expect(await row()).toEqual({ status: 'skipped', reason: null });
    expect((await events()).map((e) => e.action)).toEqual([QuestAction.SKIPPED]);
    await expect(quests.giveReason(userId, questId, 'too_far')).rejects.toThrow(
      new ConflictException('only a quest set aside with Not today takes a reason'),
    );
  });

  it("refuses a reason for someone else's quest as not found", async () => {
    await newQuest('accepted');
    await quests.act(userId, questId, 'not-today');
    await expect(quests.giveReason('0', questId, 'closed')).rejects.toThrow(NotFoundException);
  });

  // A stale tab, or a tap that arrives after the quest ended.
  it.each([
    { action: 'accept', status: 'expired', reason: null, message: 'cannot accept a quest that is expired' },
    { action: 'skip', status: 'completed', reason: null, message: 'cannot skip a quest that is completed' },
    { action: 'skip', status: 'skipped', reason: 'too_far', message: 'cannot skip a quest that is skipped' },
    { action: 'skip', status: 'expired', reason: null, message: 'cannot skip a quest that is expired' },
    { action: 'not-today', status: 'completed', reason: null, message: 'cannot set aside a quest that is completed' },
    { action: 'not-today', status: 'skipped', reason: 'too_far', message: 'cannot set aside a quest that is skipped' },
    { action: 'not-today', status: 'expired', reason: null, message: 'cannot set aside a quest that is expired' },
  ] as const)('refuses $action once the quest is $status, and changes nothing', async ({ action, status, reason, message }) => {
    await newQuest(status, reason);
    await expect(quests.act(userId, questId, action)).rejects.toThrow(new ConflictException(message));
    expect(await row()).toEqual({ status, reason });
    expect(await events()).toHaveLength(0);
  });

  it.each(['offered', 'accepted', 'completed', 'expired'] as const)('a reason on a quest that is %s says it takes none', async (status) => {
    await newQuest(status);
    await expect(quests.giveReason(userId, questId, 'closed')).rejects.toThrow(
      new ConflictException('only a quest set aside with Not today takes a reason'),
    );
    expect(await row()).toEqual({ status, reason: null });
    expect(await events()).toHaveLength(0);
  });

  describe('two requests at once', () => {
    // Holds the quest's row until both requests are waiting on it, so they always overlap.
    const together = async (a: () => Promise<unknown>, b: () => Promise<unknown>) => {
      const gate = await owner.connect();
      let both: Promise<PromiseSettledResult<unknown>[]> | undefined;
      try {
        await gate.query('BEGIN');
        await gate.query('SELECT 1 FROM quests WHERE id = $1 FOR NO KEY UPDATE', [questId]);
        both = Promise.allSettled([a(), b()]);
        for (let i = 0; ; i++) {
          const { rows } = await owner.query<{ n: number }>(
            `SELECT count(DISTINCT l.pid)::int AS n FROM pg_locks l JOIN pg_stat_activity s USING (pid)
             WHERE NOT l.granted AND s.datname = current_database()`,
          );
          if (rows[0].n === 2) break;
          if (i === 100) throw new Error('expected both requests to wait for the quest');
          await new Promise((resolve) => setTimeout(resolve, 20));
        }
        await gate.query('COMMIT');
        return await both;
      } finally {
        await gate.query('ROLLBACK');
        gate.release();
        await both;
      }
    };

    it.each([
      { first: 'accept', second: 'accept', from: 'offered' },
      { first: 'skip', second: 'skip', from: 'offered' },
      { first: 'skip', second: 'not-today', from: 'accepted' },
      { first: 'not-today', second: 'not-today', from: 'offered' },
    ] as const)('$first and $second: one wins, the other is a conflict, one event', async ({ first, second, from }) => {
      await newQuest(from);
      const results = await together(
        () => quests.act(userId, questId, first),
        () => quests.act(userId, questId, second),
      );
      expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
      expect(results.find((r) => r.status === 'rejected')).toMatchObject({ reason: expect.any(ConflictException) });
      expect(await events()).toHaveLength(1);
    });

    it('two different reasons: one is kept, and only its event is written', async () => {
      await newQuest('skipped', 'unstated');
      const reasons = ['too_far', 'not_my_thing'] as const;
      const results = await together(
        () => quests.giveReason(userId, questId, reasons[0]),
        () => quests.giveReason(userId, questId, reasons[1]),
      );
      expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
      const kept = reasons[results.findIndex((r) => r.status === 'fulfilled')];
      expect(await row()).toEqual({ status: 'skipped', reason: kept });
      expect((await events()).map((e) => e.skipReason)).toEqual([
        kept === 'too_far' ? SkipReason.TOO_FAR : SkipReason.NOT_MY_THING,
      ]);
    });
  });

  // The quest and its event change together or not at all.
  describe('when the event cannot be written', () => {
    afterEach(() => jest.restoreAllMocks());
    const failOutbox = async () => {
      const client = await pool.connect();
      const query = client.query.bind(client) as (...args: unknown[]) => unknown;
      jest.spyOn(client, 'query').mockImplementation(((...args: unknown[]) =>
        String(args[0]).startsWith('INSERT INTO outbox') ? Promise.reject(new Error('outbox down')) : query(...args)) as never);
      jest.spyOn(pool, 'connect').mockImplementationOnce((() => Promise.resolve(client)) as never);
    };

    it.each([
      { action: 'accept', from: 'offered' },
      { action: 'skip', from: 'offered' },
      { action: 'not-today', from: 'offered' },
      { action: 'not-today', from: 'accepted' },
    ] as const)('$action leaves the quest $from', async ({ action, from }) => {
      await newQuest(from);
      await owner.query('DELETE FROM saved_places WHERE user_id = $1', [userId]);
      await failOutbox();
      await expect(quests.act(userId, questId, action)).rejects.toThrow('outbox down');
      expect(await row()).toEqual({ status: from, reason: null });
      expect((await owner.query('SELECT 1 FROM saved_places WHERE user_id = $1', [userId])).rowCount).toBe(0);
    });

    it('a reason is not recorded, so it can be given again', async () => {
      await newQuest('skipped', 'unstated');
      await failOutbox();
      await expect(quests.giveReason(userId, questId, 'closed')).rejects.toThrow('outbox down');
      expect(await row()).toEqual({ status: 'skipped', reason: 'unstated' });
      jest.restoreAllMocks(); // the outbox is back
      await expect(quests.giveReason(userId, questId, 'closed')).resolves.toMatchObject({ reason: 'closed' });
    });
  });
});

// How long each kind of ending keeps its place out of the deck. The windows, as
// decided (PR #25): pinned here so a change to REOFFER_AFTER_DAYS is a test change too.
const WINDOWS: { key: ReofferKey; status: 'skipped' | 'completed'; reason: string | null; days: number }[] = [
  { key: 'unstated', status: 'skipped', reason: 'unstated', days: 1 },
  { key: 'not_today', status: 'skipped', reason: 'not_today', days: 1 },
  { key: 'closed', status: 'skipped', reason: 'closed', days: 3 },
  { key: 'too_far', status: 'skipped', reason: 'too_far', days: 7 },
  { key: 'not_my_thing', status: 'skipped', reason: 'not_my_thing', days: 30 },
  { key: 'skip', status: 'skipped', reason: null, days: 30 }, // a plain Skip: unchanged
  { key: 'completed', status: 'completed', reason: null, days: 30 }, // unchanged
];

describeDb('re-offering a place after a skip, by reason (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let quests: QuestsService;
  let userId: string;
  const placeIds: string[] = [];

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'skip-reason.db.spec (re-offer)');
    quests = new QuestsService(pool, {} as CacheService, {} as TagsService, {} as AreasService);
    const u = await owner.query<{ id: string }>(
      `INSERT INTO users (clerk_id) VALUES ('test_reoffer_' || gen_random_uuid()) RETURNING id::text`,
    );
    userId = u.rows[0].id;
  });

  afterAll(async () => {
    if (userId) {
      await owner.query('DELETE FROM outbox WHERE key = $1', [userId]);
      await owner.query('DELETE FROM users WHERE id = $1', [userId]); // cascades to quests
      if (placeIds.length) await owner.query('DELETE FROM places WHERE id = ANY($1::bigint[])', [placeIds]);
    }
    await pool.end();
    await owner.end();
  });

  const newPlace = async () => {
    const p = await owner.query<{ id: string }>(
      `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
       VALUES ('test-reoffer-' || gen_random_uuid(), 'Test Spot',
               ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography, '{cafe}', 'test-spot', '{cafe}',
               array_fill(0, ARRAY[160])::vector, 0.9)
       RETURNING id::text`,
    );
    placeIds.push(p.rows[0].id);
    return p.rows[0].id;
  };
  // A finished quest at a new place, ended this many hours ago.
  const ended = async (status: string, reason: string | null, hoursAgo: number) => {
    const place = await newPlace();
    await owner.query(
      `INSERT INTO quests (user_id, place_id, status, skip_reason, score, reasons, origin, created_at, updated_at)
       VALUES ($1, $2, $3::quest_status, $4::skip_reason, 1, '{}',
               ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography,
               now() - make_interval(hours => $5), now() - make_interval(hours => $5))`,
      [userId, place, status, reason, hoursAgo],
    );
    return place;
  };
  const excluded = (): Promise<Set<string>> =>
    (quests as unknown as { recentlyDone(u: string): Promise<Set<string>> }).recentlyDone(userId);

  it('uses the decided window for every way a quest can end', () => {
    expect(REOFFER_AFTER_DAYS).toEqual(Object.fromEntries(WINDOWS.map((w) => [w.key, w.days])));
  });

  it.each(WINDOWS)('$key: out for $days day(s), then offered again', async ({ status, reason, days }) => {
    const inside = await ended(status, reason, days * 24 - 1); // an hour before the window ends
    const after = await ended(status, reason, days * 24 + 1); // an hour after
    const out = await excluded();
    expect(out.has(inside)).toBe(true);
    expect(out.has(after)).toBe(false);
  });

  it('a plain Skip of an offer still keeps the place out for 30 days, through the real action', async () => {
    const place = await newPlace();
    const q = await owner.query<{ id: string }>(
      `INSERT INTO quests (user_id, place_id, status, score, reasons, origin)
       VALUES ($1, $2, 'offered', 1, '{}', ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography)
       RETURNING id::text`,
      [userId, place],
    );
    await quests.act(userId, q.rows[0].id, 'skip');
    const backdate = (days: number) =>
      owner.query(`UPDATE quests SET updated_at = now() - make_interval(days => $2) WHERE id = $1`, [q.rows[0].id, days]);
    await backdate(29);
    expect((await excluded()).has(place)).toBe(true);
    await backdate(31);
    expect((await excluded()).has(place)).toBe(false);
  });

  it('the window starts at the skip, not at the accept before it', async () => {
    const place = await newPlace();
    const q = await owner.query<{ id: string }>(
      `INSERT INTO quests (user_id, place_id, status, score, reasons, origin, created_at, accepted_at, updated_at)
       VALUES ($1, $2, 'accepted', 1, '{}', ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography,
               now() - interval '25 hours', now() - interval '25 hours', now() - interval '25 hours')
       RETURNING id::text`,
      [userId, place],
    );
    await quests.act(userId, q.rows[0].id, 'not-today');
    expect((await excluded()).has(place)).toBe(true); // a 1-day window: out, though accepted 25 hours ago
  });

  it(`"Not today" then "Closed": 3 days from the skip (the reason doesn't restart the clock)`, async () => {
    const place = await newPlace();
    const q = await owner.query<{ id: string }>(
      `INSERT INTO quests (user_id, place_id, status, score, reasons, origin)
       VALUES ($1, $2, 'accepted', 1, '{}', ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography)
       RETURNING id::text`,
      [userId, place],
    );
    const id = q.rows[0].id;
    await quests.act(userId, id, 'not-today');
    // Set aside 2.5 days ago, with no reason yet: past the 1-day window, so back already.
    await owner.query(`UPDATE quests SET updated_at = now() - make_interval(hours => 60) WHERE id = $1`, [id]);
    expect((await excluded()).has(place)).toBe(false);
    // Saying "Closed" now makes it a 3-day window from the same skip: out again, for half a day.
    await quests.giveReason(userId, id, 'closed');
    const { rows } = await owner.query<{ h: number }>(
      `SELECT extract(epoch FROM now() - updated_at) / 3600 AS h FROM quests WHERE id = $1`,
      [id],
    );
    expect(Number(rows[0].h)).toBeGreaterThan(59); // the reason left updated_at alone
    expect((await excluded()).has(place)).toBe(true);
    await owner.query(`UPDATE quests SET updated_at = now() - make_interval(hours => 73) WHERE id = $1`, [id]);
    expect((await excluded()).has(place)).toBe(false);
  });
});

// "Not today" never counts as a dislike, through the real service: for the action itself
// and for each reason, the events in the outbox (what taste-worker reads) are NOT_TODAY and
// never SKIPPED, except the one reason that says "not my thing".
describeDb('Not today is never a dislike (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let quests: QuestsService;
  let userId: string;
  let placeId: string;

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'skip-reason.db.spec (never a dislike)');
    quests = new QuestsService(pool, {} as CacheService, {} as TagsService, {} as AreasService);
    userId = (
      await owner.query<{ id: string }>(
        `INSERT INTO users (clerk_id) VALUES ('test_neverdislike_' || gen_random_uuid()) RETURNING id::text`,
      )
    ).rows[0].id;
    placeId = (
      await owner.query<{ id: string }>(
        `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
         VALUES ('test-neverdislike-' || gen_random_uuid(), 'Test Cafe',
                 ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography, '{cafe}', 'test-cafe', '{cafe}',
                 array_fill(0, ARRAY[160])::vector, 0.9)
         RETURNING id::text`,
      )
    ).rows[0].id;
  });

  afterAll(async () => {
    if (userId) {
      await owner.query('DELETE FROM outbox WHERE key = $1', [userId]);
      await owner.query('DELETE FROM users WHERE id = $1', [userId]);
      await owner.query('DELETE FROM places WHERE id = $1', [placeId]);
    }
    await pool.end();
    await owner.end();
  });

  const accepted = async () => {
    await owner.query('DELETE FROM quests WHERE user_id = $1', [userId]);
    await owner.query('DELETE FROM outbox WHERE key = $1', [userId]);
    return (
      await owner.query<{ id: string }>(
        `INSERT INTO quests (user_id, place_id, status, score, reasons, origin)
         VALUES ($1, $2, 'accepted', 1, '{}', ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography)
         RETURNING id::text`,
        [userId, placeId],
      )
    ).rows[0].id;
  };
  const actions = async () =>
    (await owner.query<{ payload: Buffer }>('SELECT payload FROM outbox WHERE key = $1 AND type = $2 ORDER BY id', [userId, QuestEventSchema.typeName])).rows.map(
      (r) => fromBinary(QuestEventSchema, r.payload).action,
    );

  it('the "not-today" action alone enqueues one NOT_TODAY event', async () => {
    const id = await accepted();
    await quests.act(userId, id, 'not-today');
    expect(await actions()).toEqual([QuestAction.NOT_TODAY]);
  });

  it.each(SKIP_REASONS)('"not-today" then the reason %s: the events are as pinned', async (reason) => {
    const id = await accepted();
    await quests.act(userId, id, 'not-today');
    await quests.giveReason(userId, id, reason);
    const second = reason === 'not_my_thing' ? QuestAction.SKIPPED : QuestAction.NOT_TODAY;
    expect(await actions()).toEqual([QuestAction.NOT_TODAY, second]);
  });

  it.each(['too_far', 'not_today', 'closed'] as const)('%s never produces a SKIPPED event', async (reason) => {
    const id = await accepted();
    await quests.act(userId, id, 'not-today');
    await quests.giveReason(userId, id, reason);
    expect(await actions()).not.toContain(QuestAction.SKIPPED);
  });
});
