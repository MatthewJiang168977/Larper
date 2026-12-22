import { NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import { DataDeletionService } from '../privacy/data-deletion';
import { DataExportService } from '../privacy/data-export';
import { PendingClerkDeletions } from '../privacy/pending-clerk-deletions';
import { MyProfileService } from './my-profile.service';
import { NO_PREFS, PROMPT_IDS, parsePrefs } from './profile-prefs';
import type { TagsService } from './tags.service';
import { toVectorLiteral } from './taste';
import { simSlotOf, simTagOf } from './type-simulation';

// GET and PUT /me/profile against a real database, as the API's role. Same rules as
// me.db.spec: skipped without TEST_DATABASE_URL, brings and deletes its own rows.
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;

describeDb('my profile (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let profile: MyProfileService;
  let deletion: DataDeletionService;
  let exporter: DataExportService;
  const users: string[] = [];
  const places: string[] = [];
  let eastVillage: string;
  let astoria: string;
  let houston: string; // the same geohash5 cell as eastVillage, another geohash6

  const tags = { ready: async () => undefined, slotOf: simSlotOf, tagOf: simTagOf } as unknown as TagsService;
  const newUser = async () => {
    const { rows } = await owner.query<{ id: string; clerkId: string }>(
      `INSERT INTO users (clerk_id) VALUES ('test_prof_' || gen_random_uuid()) RETURNING id::text, clerk_id AS "clerkId"`,
    );
    users.push(rows[0].id);
    return rows[0];
  };
  const place = async (name: string, lat: number, lng: number) => {
    const { rows } = await owner.query<{ id: string }>(
      `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
       VALUES ('test-prof-' || gen_random_uuid(), $1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
               '{food_and_drink,cafe}', 'test-prof-' || gen_random_uuid(), '{cafe}', array_fill(0, ARRAY[160])::vector, 0.9)
       RETURNING id::text`,
      [name, lng, lat],
    );
    places.push(rows[0].id);
    return rows[0].id;
  };
  const checkIn = (userId: string, at: string, o: { place?: string; simulated?: boolean; legacy?: boolean } = {}) =>
    owner.query(
      `INSERT INTO quests (user_id, place_id, status, score, reasons, completed_at, updated_at)
       VALUES ($1, $2, 'completed', 1, $3, $4, $5)`,
      [userId, o.place ?? eastVillage, JSON.stringify(o.simulated ? { simulated: true } : {}), o.legacy ? null : at, at],
    );
  const taste = (userId: string, weights: Record<string, number>) => {
    const v = new Array<number>(160).fill(0);
    for (const [t, w] of Object.entries(weights)) v[simSlotOf(t)!] = w;
    return owner.query(
      `INSERT INTO taste_profiles (user_id, vec, source) VALUES ($1, $2::vector, 'onboarding')
       ON CONFLICT (user_id) DO UPDATE SET vec = EXCLUDED.vec`,
      [userId, toVectorLiteral(v)],
    );
  };
  const mood = async (userId: string, now: string) => (await profile.get(userId, new Date(now))).mood;

  const PREFS = parsePrefs({
    classLine: 'naïve <b>noodle</b> 🍜',
    prompts: [{ id: 'cross-a-bridge', answer: `it's "far"` }, { id: 'my-order', answer: 'the special' }],
    mbti: 'ENTP',
    starSign: 'gemini',
    drawing: { style: 'wobbly', strokes: [{ tool: 'pen', width: 3, points: [[1, 2], [3, 4]] }, { tool: 'eraser', width: 9, points: [[0, 1000]] }] },
  });

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'my-profile.db.spec');
    profile = new MyProfileService(pool, tags);
    const cache = { forgetUser: async () => undefined } as unknown as CacheService;
    const noClerk = async () => undefined;
    deletion = new DataDeletionService(pool, cache, noClerk, new PendingClerkDeletions(pool, cache, noClerk));
    exporter = new DataExportService(pool, tags);
    eastVillage = await place('Prof East Village', 40.7282, -73.9846);
    houston = await place('Prof Houston St', 40.722, -73.985);
    astoria = await place('Prof Astoria', 40.7644, -73.9235);
  });
  afterAll(async () => {
    await owner.query('DELETE FROM users WHERE id = ANY($1::bigint[])', [users]);
    await owner.query('DELETE FROM places WHERE id = ANY($1::bigint[])', [places]);
    await pool.end();
    await owner.end();
  });

  it('is empty, not an error, for a new account, and stores nothing', async () => {
    const u = await newUser();
    expect(await profile.get(u.id)).toEqual({
      sample: false, ...NO_PREFS, larperType: null, colorWave: null, checkIns: 0, areas: 0,
      weeksWithCheckIn: 0, firstFind: null, mood: 'new', milestones: [],
    });
    expect((await owner.query('SELECT 1 FROM profile_prefs WHERE user_id = $1', [u.id])).rowCount).toBe(0);
  });

  it('saves everything as sent, replaces it whole, and clears it with nulls', async () => {
    const u = await newUser();
    const other = await newUser();
    expect(await profile.save(u.id, PREFS)).toEqual(PREFS);
    expect(await profile.get(u.id)).toMatchObject({ ...PREFS });
    expect(await profile.get(other.id)).toMatchObject({ ...NO_PREFS });
    const next = { ...NO_PREFS, classLine: 'just this' };
    expect(await profile.save(u.id, next)).toEqual(next);
    expect(await profile.save(u.id, NO_PREFS)).toEqual(NO_PREFS);
  });

  it('the database itself refuses what the API would', async () => {
    const u = await newUser();
    const bad = (col: string, value: string) =>
      expect(owner.query(`INSERT INTO profile_prefs (user_id, ${col}) VALUES ($1, $2)`, [u.id, value])).rejects.toMatchObject({ code: '23514' });
    await bad('class_line', 'x'.repeat(41));
    await bad('mbti', 'XXXX');
    await bad('star_sign', 'ophiuchus');
    await bad('prompts', JSON.stringify(PROMPT_IDS.slice(0, 4).map((id) => ({ id, answer: 'x' }))));
    await bad('drawing_style', 'wobbly'); // a style with no strokes
    await bad('shown_type', 'ABCD');
    await expect(
      owner.query(`INSERT INTO profile_prefs (user_id, drawing_style, drawing_strokes) VALUES ($1, 'paper', $2)`, [u.id, `["${'x'.repeat(65536)}"]`]),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('counts real check-ins, areas and New York weeks, and finds the first', async () => {
    const u = await newUser();
    const other = await newUser();
    // Sunday 23:30 and Monday 00:30 in New York: two weeks, though both are Monday in UTC.
    await checkIn(u.id, '2026-11-09T04:30:00Z', { place: astoria, legacy: true });
    await checkIn(u.id, '2026-11-09T05:30:00Z');
    await checkIn(u.id, '2026-11-13T20:00:00Z'); // the same place again: no new area
    await checkIn(u.id, '2026-11-14T20:00:00Z', { place: houston }); // Saturday of the second week
    await checkIn(u.id, '2026-10-01T12:00:00Z', { simulated: true, place: astoria });
    await checkIn(other.id, '2026-09-01T12:00:00Z');
    await owner.query(`INSERT INTO quests (user_id, place_id, status, score, reasons) VALUES ($1, $2, 'skipped', 1, '{}')`, [u.id, eastVillage]);
    // An answer given weeks later moves updated_at, never the check-in's own time.
    await owner.query(`UPDATE quests SET updated_at = '2026-12-20T12:00:00Z' WHERE user_id = $1 AND completed_at IS NOT NULL`, [u.id]);
    const cells = await owner.query('SELECT count(DISTINCT left(geohash6, 5))::int AS g5, count(DISTINCT geohash6)::int AS g6 FROM places WHERE id = ANY($1::bigint[])', [[eastVillage, houston]]);
    expect(cells.rows).toEqual([{ g5: 1, g6: 2 }]);
    expect(await profile.get(u.id, new Date('2026-11-18T12:00:00Z'))).toMatchObject({
      checkIns: 4,
      areas: 3,
      weeksWithCheckIn: 2,
      firstFind: { placeId: astoria, name: 'Prof Astoria', category: 'cafe', checkedInAt: '2026-11-09T04:30:00.000Z' },
      mood: 'waiting', // four days after the 14th
      milestones: [1, 3],
    });
  });

  it('a user with only simulated check-ins is new', async () => {
    const u = await newUser();
    await checkIn(u.id, '2026-11-09T12:00:00Z', { simulated: true });
    expect(await profile.get(u.id, new Date('2026-11-09T13:00:00Z'))).toMatchObject({
      checkIns: 0, areas: 0, weeksWithCheckIn: 0, firstFind: null, mood: 'new', milestones: [],
    });
  });

  it('a simulated check-in does not brighten the mood of a real one', async () => {
    const u = await newUser();
    await checkIn(u.id, '2026-11-02T17:00:00Z');
    await checkIn(u.id, '2026-11-12T17:00:00Z', { simulated: true });
    expect(await mood(u.id, '2026-11-12T18:00:00Z')).toBe('asleep');
  });

  it('changes mood at midnight in New York, 3 and 7 days on', async () => {
    const u = await newUser();
    await checkIn(u.id, '2026-12-02T04:59:00Z'); // Dec 1, 23:59 in New York
    expect(await mood(u.id, '2026-12-02T05:01:00Z')).toBe('bright');
    expect(await mood(u.id, '2026-12-04T04:59:59Z')).toBe('bright'); // Dec 3, 23:59
    expect(await mood(u.id, '2026-12-04T05:00:00Z')).toBe('waiting'); // Dec 4, 00:00
    expect(await mood(u.id, '2026-12-08T04:59:59Z')).toBe('waiting'); // Dec 7
    expect(await mood(u.id, '2026-12-08T05:00:00Z')).toBe('asleep'); // Dec 8
  });

  it('counts calendar days across both clock changes', async () => {
    const fall = await newUser(); // clocks go back on Sunday 2026-11-01
    await checkIn(fall.id, '2026-10-31T04:30:00Z'); // Oct 31, 00:30 EDT
    expect(await mood(fall.id, '2026-11-03T04:30:00Z')).toBe('bright'); // Nov 2, 23:30 EST: 72 hours, 2 days
    expect(await mood(fall.id, '2026-11-03T05:00:00Z')).toBe('waiting');
    const spring = await newUser(); // clocks go forward on Sunday 2026-03-08
    await checkIn(spring.id, '2026-03-07T04:30:00Z'); // Mar 6, 23:30 EST
    expect(await mood(spring.id, '2026-03-09T03:59:00Z')).toBe('bright'); // Mar 8, 23:59 EDT
    expect(await mood(spring.id, '2026-03-09T04:00:00Z')).toBe('waiting'); // Mar 9, 00:00 EDT: 47.5 hours, 3 days
    expect(await mood(spring.id, '2026-03-13T03:59:00Z')).toBe('waiting');
    expect(await mood(spring.id, '2026-03-13T04:00:00Z')).toBe('asleep');
  });

  it('remembers the shown type, holds it near the middle, and lets it go past the margin', async () => {
    const u = await newUser();
    const stored = async () =>
      (await owner.query<{ t: string; at: Date }>('SELECT shown_type AS t, updated_at AS at FROM profile_prefs WHERE user_id = $1', [u.id])).rows[0];
    // chinese is all B and costume all T; the middle is a little on the B side.
    await taste(u.id, { chinese: 0.6, costume: 0.4 });
    expect((await profile.get(u.id)).larperType!.code[0]).toBe('B');
    const at = (await stored()).at;
    await taste(u.id, { chinese: 0.51, costume: 0.49 });
    const held = (await profile.get(u.id)).larperType!;
    expect(held.letters[0]).toEqual({ letter: 'B', lean: 0 });
    await taste(u.id, { chinese: 0.3, costume: 0.7 });
    expect((await profile.get(u.id)).larperType!.code[0]).toBe('T');
    expect((await stored()).t[0]).toBe('T');
    expect((await stored()).at).toEqual(at); // not the user's edit
    expect(await profile.save(u.id, PREFS)).toEqual(PREFS); // saving keeps it, and doesn't return it
    expect((await stored()).t[0]).toBe('T');
  });

  it('gives no type and no wave without a taste profile, even with a type on file', async () => {
    const u = await newUser();
    await checkIn(u.id, '2026-12-01T17:00:00Z');
    expect(await profile.get(u.id)).toMatchObject({ larperType: null, colorWave: null, checkIns: 1 });
    expect((await owner.query('SELECT 1 FROM profile_prefs WHERE user_id = $1', [u.id])).rowCount).toBe(0); // none stored
    await owner.query(`INSERT INTO profile_prefs (user_id, shown_type) VALUES ($1, 'BNLW')`, [u.id]);
    expect(await profile.get(u.id)).toMatchObject({ larperType: null, colorWave: null });
  });

  it('names a named type and leaves the others without one', async () => {
    const u = await newUser();
    await taste(u.id, { 'dive-bar': 1 });
    expect((await profile.get(u.id)).larperType).toMatchObject({ code: 'BNLW', name: 'basement regular' });
    const v = await newUser();
    await taste(v.id, { 'tea-house': 1 });
    expect((await profile.get(v.id)).larperType).toMatchObject({ code: 'BDLC', name: 'coffee connoisseur', line: 'one coffee. four hours.' });
  });

  it('answers even when the account goes away before the type is stored', async () => {
    const u = await newUser();
    await taste(u.id, { matcha: 1 });
    const query = async (sql: string, params: unknown[]) => {
      if (sql.includes('INSERT')) await owner.query('DELETE FROM users WHERE id = $1', [u.id]);
      return pool.query(sql, params);
    };
    expect((await new MyProfileService({ query } as unknown as Pool, tags).get(u.id)).larperType).not.toBeNull();
  });

  it('a slower, older read never undoes a newer type', async () => {
    const u = await newUser();
    await taste(u.id, { chinese: 1 });
    const slow = async (sql: string, params: unknown[]) => {
      if (sql.includes('INSERT')) {
        await taste(u.id, { costume: 1 });
        await profile.get(u.id); // a newer read finishes first
      }
      return pool.query(sql, params);
    };
    expect((await new MyProfileService({ query: slow } as unknown as Pool, tags).get(u.id)).larperType!.code[0]).toBe('B');
    const { rows } = await owner.query('SELECT shown_type FROM profile_prefs WHERE user_id = $1', [u.id]);
    expect(rows[0].shown_type[0]).toBe('T');
  });

  it('saving for an account that was just deleted is a 404, not a 500', async () => {
    const u = await newUser();
    await owner.query('DELETE FROM users WHERE id = $1', [u.id]);
    await expect(profile.save(u.id, PREFS)).rejects.toThrow(NotFoundException);
  });

  it("is in the export, and only in its owner's", async () => {
    const u = await newUser();
    const other = await newUser();
    await taste(u.id, { 'dive-bar': 1 });
    await profile.save(u.id, PREFS);
    await owner.query(`UPDATE profile_prefs SET updated_at = '2026-11-02T10:00:00Z' WHERE user_id = $1`, [u.id]);
    await profile.get(u.id); // stores the shown type, which is not the user's edit
    const out = await exporter.export(u.id);
    expect(out.profile).toEqual({ ...PREFS, shownType: 'BNLW', updatedAt: '2026-11-02T10:00:00.000Z' });
    await profile.save(u.id, PREFS);
    const saved = (await exporter.export(u.id)).profile!.updatedAt;
    expect(Date.parse(saved)).toBeGreaterThan(Date.parse('2026-11-02T10:00:00Z'));
    expect(await exporter.export(other.id)).not.toHaveProperty('profile');
  });

  it('deleting the history empties the calculated half and keeps what the user wrote', async () => {
    const u = await newUser();
    const other = await newUser();
    await taste(u.id, { 'dive-bar': 1 });
    await profile.save(u.id, PREFS);
    for (const who of [u, other]) for (let d = 1; d <= 3; d++) await checkIn(who.id, `2026-12-0${d}T17:00:00Z`);
    const now = new Date('2026-12-03T18:00:00Z');
    expect(await profile.get(u.id, now)).toMatchObject({ mood: 'bright', milestones: [1, 3] });
    await deletion.deleteHistory(u);
    expect(await profile.get(u.id, now)).toMatchObject({
      ...PREFS, checkIns: 0, areas: 0, weeksWithCheckIn: 0, firstFind: null, mood: 'new', milestones: [],
      larperType: { code: 'BNLW' }, // from the taste profile, which history deletion keeps
    });
    expect(await profile.get(other.id, now)).toMatchObject({ checkIns: 3 });
  });

  it("deleting the account deletes the profile, and nobody else's", async () => {
    const u = await newUser();
    const other = await newUser();
    await profile.save(u.id, PREFS);
    await profile.save(other.id, PREFS);
    await deletion.deleteAccount(u);
    const left = await owner.query<{ id: string }>('SELECT user_id::text AS id FROM profile_prefs WHERE user_id = ANY($1::bigint[])', [[u.id, other.id]]);
    expect(left.rows).toEqual([{ id: other.id }]);
    expect(await profile.get(other.id)).toMatchObject({ ...PREFS });
  });
});
