import { ConflictException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import { lineProblem } from '../text/one-line';
import { CAPTION_MAX, STICKER_TYPES } from './sticker-types';
import { StickersService } from './stickers.service';

// Kept stickers against a real database, as the API's role. Skipped without TEST_DATABASE_URL;
// brings and deletes its own rows. Export, deletes and races: privacy/data-deletion.db.spec.ts.
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;

describeDb('kept stickers (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let stickers: StickersService;
  let ramenIzakaya: string;
  const users: string[] = [];

  const newUser = async () => {
    const { rows } = await owner.query<{ id: string }>(`INSERT INTO users (clerk_id) VALUES ('test_stick_' || gen_random_uuid()) RETURNING id::text`);
    users.push(rows[0].id);
    return rows[0].id;
  };
  const quest = async (userId: string, { status = 'completed', at = new Date().toISOString(), legacy = false } = {}) =>
    (
      await owner.query<{ id: string }>(
        `INSERT INTO quests (user_id, place_id, status, score, reasons, completed_at, updated_at)
         VALUES ($1, $2, $3::quest_status, 1, '{}', $4, $5) RETURNING id::text`,
        [userId, ramenIzakaya, status, legacy || status !== 'completed' ? null : at, at],
      )
    ).rows[0].id;
  const rowsFor = async (questId: string) =>
    (await owner.query('SELECT type, caption, pos_x, pos_y FROM kept_stickers WHERE quest_id = $1', [questId])).rows;

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'stickers.db.spec');
    stickers = new StickersService(pool);
    const { rows } = await owner.query<{ id: string }>(
      `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
       VALUES ('test-stick-' || gen_random_uuid(), 'Sticker Ramen', ST_SetSRID(ST_MakePoint(-73.9971, 40.7312), 4326)::geography,
               '{food_and_drink,ramen_restaurant}', 'test-stick', '{izakaya,ramen}', array_fill(0, ARRAY[160])::vector, 0.9)
       RETURNING id::text`,
    );
    ramenIzakaya = rows[0].id;
  });
  afterAll(async () => {
    await owner.query('DELETE FROM users WHERE id = ANY($1::bigint[])', [users]);
    if (ramenIzakaya) await owner.query('DELETE FROM places WHERE id = $1', [ramenIzakaya]);
    await pool.end();
    await owner.end();
  });

  describe('saving', () => {
    it("gives the place's own sticker when the first save names no type", async () => {
      const u = await newUser();
      const q = await quest(u);
      expect(await stickers.save(u, q, { caption: 'slurp' })).toEqual({ type: 'noodles', caption: 'slurp', position: null });
    });

    it('gives no sticker when the first save says type: null, and none appears later', async () => {
      const u = await newUser();
      const q = await quest(u);
      expect(await stickers.save(u, q, { type: null, caption: 'no sticker, thanks' })).toEqual({ type: null, caption: 'no sticker, thanks', position: null });
      expect(await stickers.save(u, q, { caption: 'edited' })).toEqual({ type: null, caption: 'edited', position: null });
      expect(await stickers.save(u, q, { type: 'noodles' })).toEqual({ type: 'noodles', caption: 'edited', position: null });
    });

    it('changes only what it is given, and repeating it changes nothing', async () => {
      const u = await newUser();
      const q = await quest(u);
      const first = { type: 'rat', caption: 'saw one', position: { x: 0.1234, y: 0.9 } } as const;
      for (let i = 0; i < 3; i++) expect(await stickers.save(u, q, first)).toEqual(first);
      const moved = { x: 0, y: 1 };
      expect(await stickers.save(u, q, { position: moved })).toEqual({ ...first, position: moved });
      expect(await stickers.save(u, q, { type: null })).toEqual({ type: null, caption: 'saw one', position: moved }); // removed
      expect(await stickers.save(u, q, { type: 'rat' })).toEqual({ ...first, position: moved }); // undone
      expect(await stickers.save(u, q, { caption: null, position: null })).toEqual({ type: 'rat', caption: null, position: null });
      expect(await stickers.save(u, q, {})).toEqual({ type: 'rat', caption: null, position: null });
      expect(await rowsFor(q)).toHaveLength(1);
    });

    it('two first saves at once both land', async () => {
      const u = await newUser();
      const q = await quest(u);
      await Promise.all([
        stickers.save(u, q, { type: 'bwa', caption: 'both' }),
        stickers.save(u, q, { type: 'bwa', position: { x: 0.5, y: 0.5 } }),
      ]);
      expect(await stickers.save(u, q, {})).toEqual({ type: 'bwa', caption: 'both', position: { x: 0.5, y: 0.5 } });
    });

    it("refuses someone else's quest and a missing one the same way", async () => {
      const u = await newUser();
      const other = await newUser();
      const theirs = await quest(other);
      await stickers.save(other, theirs, { caption: 'mine' });
      await expect(stickers.save(u, theirs, { caption: 'yours' })).rejects.toThrow(new NotFoundException('no such quest'));
      await expect(stickers.save(u, '999999999999', {})).rejects.toThrow(new NotFoundException('no such quest'));
      expect(await rowsFor(theirs)).toEqual([expect.objectContaining({ caption: 'mine' })]);
    });

    it.each(['offered', 'accepted', 'skipped', 'expired'])('refuses a quest that is only %s', async (status) => {
      const u = await newUser();
      const q = await quest(u, { status });
      await expect(stickers.save(u, q, {})).rejects.toBeInstanceOf(ConflictException);
      expect(await rowsFor(q)).toEqual([]);
    });

    it('leaves the visit alone and emits no event, even when the save fails', async () => {
      const u = await newUser();
      const q = await quest(u);
      const state = async () =>
        (await owner.query('SELECT *, (SELECT count(*) FROM outbox WHERE key = $2) AS events FROM quests WHERE id = $1', [q, u])).rows;
      const before = await state();
      await stickers.save(u, q, { type: 'blob', caption: 'x' });
      const failed = stickers.save(u, q, { type: 'not-a-type' as never, caption: 'secret words' });
      await expect(failed).rejects.toEqual(new Error('saving a sticker failed (23514)')); // and not the caption
      expect(await state()).toEqual(before);
      expect(await rowsFor(q)).toEqual([expect.objectContaining({ type: 'blob', caption: 'x' })]);
    });
  });

  describe('the database accepts what the API does', () => {
    it('the same 42 types', async () => {
      const { rows } = await owner.query<{ def: string }>(`SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'kept_stickers_type'`);
      expect([...rows[0].def.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort()).toEqual([...STICKER_TYPES].sort());
      const u = await newUser();
      const q = await quest(u);
      for (const type of STICKER_TYPES) expect(await stickers.save(u, q, { type })).toMatchObject({ type });
    });

    it('140 emoji and not 141', async () => {
      const u = await newUser();
      const q = await quest(u);
      const full = '🍜'.repeat(CAPTION_MAX);
      expect(await stickers.save(u, q, { caption: full })).toMatchObject({ caption: full });
      await expect(pool.query('UPDATE kept_stickers SET caption = $2 WHERE quest_id = $1', [q, `${full}🍜`])).rejects.toMatchObject({ code: '23514' });
    });

    // Runs the constraints' own expressions, as stored, on every character Postgres can hold.
    it('the same captions, for every character alone and inside a word', async () => {
      const { rows } = await owner.query<{ def: string }>(
        `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname LIKE 'kept_stickers_caption_%'`,
      );
      expect(rows).toHaveLength(3);
      const rule = rows.map((r) => r.def.replace(/^CHECK /, '')).join(' AND ');
      const { rows: refused } = await owner.query<{ alone: number[]; inside: number[] }>(
        `SELECT array_agg(cp ORDER BY cp) FILTER (WHERE NOT alone) AS alone,
                array_agg(cp ORDER BY cp) FILTER (WHERE NOT inside) AS inside
         FROM (SELECT cp, (SELECT ${rule} FROM (SELECT chr(cp) AS caption) c) AS alone,
                      (SELECT ${rule} FROM (SELECT 'a' || chr(cp) || 'b' AS caption) c) AS inside
               FROM generate_series(1, 1114111) cp WHERE cp NOT BETWEEN 55296 AND 57343) s`,
      );
      const alone: number[] = [];
      const inside: number[] = [];
      for (let cp = 1; cp <= 0x10ffff; cp++) {
        if (cp >= 0xd800 && cp <= 0xdfff) continue; // half pairs: Postgres can't hold one
        const c = String.fromCodePoint(cp);
        if (lineProblem(c, CAPTION_MAX)) alone.push(cp);
        if (lineProblem(`a${c}b`, CAPTION_MAX)) inside.push(cp);
      }
      expect(inside.length).toBeGreaterThan(60);
      expect(refused[0]).toEqual({ alone, inside });
    }, 60_000);

    it('a position on the page, whole or not at all', async () => {
      const u = await newUser();
      const q = await quest(u);
      await stickers.save(u, q, {});
      for (const [x, y] of [[0.5, null], [1.1, 0], [0, -0.1], ['NaN', 0]]) {
        await expect(pool.query('UPDATE kept_stickers SET pos_x = $2, pos_y = $3 WHERE quest_id = $1', [q, x, y])).rejects.toMatchObject({ code: '23514' });
      }
    });
  });

  describe('one New York month', () => {
    const ids = async (u: string, month: string) => (await stickers.month(u, month)).checkIns.map((c) => c.id);

    it('holds what was kept, and what the place would give', async () => {
      const u = await newUser();
      const q = await quest(u, { at: '2026-07-04T16:00:00Z' });
      const visit = {
        id: q,
        checkedInAt: '2026-07-04T16:00:00.000Z',
        simulated: false,
        placeType: 'noodles',
        place: { id: ramenIzakaya, name: 'Sticker Ramen', category: 'ramen_restaurant' },
      };
      expect(await stickers.month(u, '2026-07')).toEqual({ month: '2026-07', earlier: null, checkIns: [{ ...visit, sticker: null }] });
      const sticker = await stickers.save(u, q, { type: 'cherries', caption: 'fireworks', position: { x: 0.2, y: 0.3 } });
      expect((await stickers.month(u, '2026-07')).checkIns).toEqual([{ ...visit, sticker }]);
    });

    it("starts and ends at New York's midnight, in summer, winter and across a clock change", async () => {
      const u = await newUser();
      const at = (t: string) => quest(u, { at: t });
      const juneLast = await at('2026-07-01T03:59:59Z');
      const julyFirst = await at('2026-07-01T04:00:00Z'); // summer: UTC-4
      const octLast = await at('2026-11-01T03:59:59Z');
      const novFirst = await at('2026-11-01T04:00:00Z'); // still UTC-4: the clocks change later that night
      const novLast = await at('2026-12-01T04:59:59Z');
      const decFirst = await at('2026-12-01T05:00:00Z'); // winter: UTC-5
      expect(await ids(u, '2026-06')).toEqual([juneLast]);
      expect(await ids(u, '2026-07')).toEqual([julyFirst]);
      expect(await ids(u, '2026-10')).toEqual([octLast]);
      expect(await ids(u, '2026-11')).toEqual([novLast, novFirst]); // newest first
      expect(await ids(u, '2026-12')).toEqual([decFirst]);
      // The current month is New York's, not UTC's.
      expect((await stickers.month(u, undefined, new Date('2026-12-01T04:59:00Z'))).month).toBe('2026-11');
      expect((await stickers.month(u, undefined, new Date('2026-12-01T05:01:00Z'))).month).toBe('2026-12');
    });

    it('an empty or future month is an empty list, and earlier skips to the last month with a visit', async () => {
      const u = await newUser();
      expect(await stickers.month(u, '2026-07')).toEqual({ month: '2026-07', earlier: null, checkIns: [] });
      await quest(u, { at: '2026-01-15T12:00:00Z' });
      await quest(u, { at: '2026-03-15T12:00:00Z' });
      expect(await stickers.month(u, '2026-07')).toEqual({ month: '2026-07', earlier: '2026-03', checkIns: [] });
      expect(await stickers.month(u, '2999-12')).toEqual({ month: '2999-12', earlier: '2026-03', checkIns: [] });
      expect(await stickers.month(u, '2026-03')).toMatchObject({ earlier: '2026-01' });
      expect(await stickers.month(u, '2026-01')).toMatchObject({ earlier: null });
    });

    it('has every check-in, past 50 quests, and nothing else', async () => {
      const u = await newUser();
      await quest(await newUser(), { at: '2026-05-10T12:00:00Z' }); // someone else's
      const old = await quest(u, { at: '2026-05-01T12:00:00Z', legacy: true }); // no completed_at
      for (let i = 0; i < 110; i++) {
        await quest(u, { status: i % 2 ? 'skipped' : 'completed', at: new Date(Date.UTC(2026, 4, 10, 12, i)).toISOString() });
      }
      const found = await ids(u, '2026-05');
      expect(found).toHaveLength(56);
      expect(found.at(-1)).toBe(old);
    });
  });
});
