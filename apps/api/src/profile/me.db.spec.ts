import { Pool } from 'pg';
import type { AuthUser } from '../auth/auth.guard';
import type { CacheService } from '../cache/cache.service';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import type { AreasService } from '../quests/areas.service';
import { QuestsService } from '../quests/quests.service';
import { ProfileController } from './profile.controller';
import type { TagsService } from './tags.service';

// GET /me says whether the account has ever completed a check-in, however far back it
// is: the journal only loads the newest 50 quests, so it can't tell. Same rules as
// checkin.db.spec: skipped unless TEST_DATABASE_URL is set, refuses a live stack, brings
// and deletes its own rows.
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;

const HERE = { lat: 40.7312, lng: -73.9971 };

describeDb('GET /me everCheckedIn (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  let profile: ProfileController;
  let quests: QuestsService;
  let user: AuthUser;
  let other: AuthUser;
  let placeId: string;

  const tags = { ready: async () => {}, slotOf: () => 0, tagOf: () => 'cafe' };

  const newUser = async (): Promise<AuthUser> => {
    const clerkId = `test_me_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const id = (await owner.query<{ id: string }>('INSERT INTO users (clerk_id) VALUES ($1) RETURNING id::text', [clerkId]))
      .rows[0].id;
    return { id, clerkId };
  };
  // Quests are added oldest first: `minutesAgo` sets created_at.
  const quest = (who: AuthUser, status: string, minutesAgo = 0) =>
    owner.query(
      `INSERT INTO quests (user_id, place_id, status, score, reasons, origin, created_at)
       VALUES ($1, $2, $3::quest_status, 1, '{}', ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography,
               now() - make_interval(mins => $6))`,
      [who.id, placeId, status, HERE.lng, HERE.lat, minutesAgo],
    );
  const ever = async (who = user) => (await profile.me(who)).everCheckedIn;

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'me.db.spec');
    profile = new ProfileController(pool, tags as unknown as TagsService, 'off');
    const cache = { getOrSet: async (_k: string, _t: number, fn: () => Promise<unknown>) => ({ value: await fn(), hit: false }) };
    const areas = { survey: async () => ({ pending: [], failed: [], outside: [] }) };
    quests = new QuestsService(pool, cache as unknown as CacheService, {} as TagsService, areas as unknown as AreasService);
    user = await newUser();
    other = await newUser();
    placeId = (
      await owner.query<{ id: string }>(
        `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
         VALUES ('test-me-' || gen_random_uuid(), 'Test Me Cafe',
                 ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, '{cafe}', 'test-me-' || gen_random_uuid(), '{cafe}',
                 array_fill(0, ARRAY[160])::vector, 0.9)
         RETURNING id::text`,
        [HERE.lng, HERE.lat],
      )
    ).rows[0].id;
  });

  afterAll(async () => {
    if (user) {
      await owner.query('DELETE FROM users WHERE id = ANY($1::bigint[])', [[user.id, other.id]]); // cascades to quests, taste
      await owner.query('DELETE FROM places WHERE id = $1', [placeId]);
    }
    await pool.end();
    await owner.end();
  });

  beforeEach(async () => {
    await owner.query('DELETE FROM quests WHERE user_id = ANY($1::bigint[])', [[user.id, other.id]]);
    await owner.query('DELETE FROM taste_profiles WHERE user_id = $1', [user.id]);
  });

  it('is true for a check-in older than the newest 50 quests, which the journal never loads', async () => {
    await quest(user, 'completed', 1000);
    for (let i = 0; i < 50; i++) await quest(user, 'skipped', 900 - i);
    expect(await ever()).toBe(true);
    const log = await quests.log(user.id);
    expect(log).toHaveLength(50);
    expect(log.some((q) => q.status === 'completed')).toBe(false);
  });

  it('is false with no quests', async () => {
    expect(await ever()).toBe(false);
  });

  it('is false with quests in every status but completed', async () => {
    await quest(user, 'skipped', 40);
    await quest(user, 'expired', 30);
    // Only one offered or accepted quest at a time (quests_one_active): accept one, then skip it.
    await quest(user, 'accepted', 20);
    await owner.query(`UPDATE quests SET status = 'skipped' WHERE user_id = $1 AND status = 'accepted'`, [user.id]);
    await quest(user, 'offered', 10);
    expect(await ever()).toBe(false);
  });

  it("is false when only another account has checked in", async () => {
    await quest(other, 'completed', 10);
    expect(await ever()).toBe(false);
    expect(await ever(other)).toBe(true);
  });

  it('is false again once the history is gone', async () => {
    await quest(user, 'completed', 10);
    expect(await ever()).toBe(true);
    await owner.query('DELETE FROM quests WHERE user_id = $1', [user.id]);
    expect(await ever()).toBe(false);
  });

  it('answers for an account with no taste profile, and for one with', async () => {
    await quest(user, 'completed', 10);
    expect(await profile.me(user)).toMatchObject({ onboarded: false, everCheckedIn: true });
    await profile.onboard(user, { liked: ['matcha'] });
    expect(await profile.me(user)).toMatchObject({ onboarded: true, everCheckedIn: true });
    await owner.query('DELETE FROM quests WHERE user_id = $1', [user.id]);
    expect(await profile.me(user)).toMatchObject({ onboarded: true, everCheckedIn: false });
  });
});
