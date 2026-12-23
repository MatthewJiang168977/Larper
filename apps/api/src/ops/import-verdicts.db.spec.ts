import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { loadRejected } from '../curation/place-facts';
import { createPool } from '../db/db.module';
import { assertDisposableDatabase } from '../db/test-guard';
import { type Call, describePlan, overwrites, planCalls, writeCalls } from './import-verdicts';

// As the API's role, which is how it runs in the pod; fixtures and cleanup as the owner.
const URL = process.env.TEST_DATABASE_URL;
const OWNER_URL = process.env.TEST_OWNER_DATABASE_URL ?? URL;
const describeDb = URL ? describe : describe.skip;

describeDb('importing verdicts (real database)', () => {
  let pool: Pool;
  let owner: Pool;
  const ids = new Map<string, string>(); // overture id -> place id

  const place = async () => {
    const overtureId = randomUUID();
    const { rows } = await owner.query<{ id: string }>(
      `INSERT INTO places (overture_id, name, geom, categories, chain_key, tags, tag_vec, confidence)
       VALUES ($1, 'Import Spot', ST_SetSRID(ST_MakePoint(-20, -47), 4326)::geography, '{cafe}', $1, '{cafe}', array_fill(0, ARRAY[160])::vector, 0.9)
       RETURNING id::text`,
      [overtureId],
    );
    ids.set(overtureId, rows[0].id);
    return overtureId;
  };
  const call = (overtureId: string, verdict: Call['verdict']): Call => ({ overtureId, name: 'Import Spot', verdict });
  const apply = async (calls: Call[]) => {
    const tx = await pool.connect();
    try {
      await tx.query('BEGIN');
      const plan = await planCalls(tx, calls);
      await writeCalls(tx, plan.write);
      await tx.query('COMMIT');
      return plan;
    } finally {
      tx.release();
    }
  };

  beforeAll(async () => {
    pool = createPool(URL);
    owner = createPool(OWNER_URL);
    await assertDisposableDatabase(owner, 'import-verdicts.db.spec');
  });
  afterAll(async () => {
    await owner.query('DELETE FROM outbox WHERE key = ANY($1::text[])', [[...ids.values()].map((id) => `place:${id}`)]);
    await owner.query('DELETE FROM places WHERE id = ANY($1::bigint[])', [[...ids.values()]]);
    await pool.end();
    await owner.end();
  });

  it('writes each verdict once, with its report, and skips a place it does not know', async () => {
    const [great, closed, badFit, unknown] = [await place(), await place(), await place(), randomUUID()];
    const calls = [call(great, 'great'), call(closed, 'closed'), call(badFit, 'bad_fit'), call(unknown, 'great')];
    const first = await apply(calls);
    expect([first.write.length, first.same.length, first.missing.length]).toEqual([3, 0, 1]);

    const placeIds = [great, closed, badFit].map((o) => ids.get(o)!);
    expect(await loadRejected(pool, placeIds)).toEqual(new Set([placeIds[1], placeIds[2]]));
    // The reliability worker hears of great and closed; bad fit says nothing about being open.
    const { rows } = await owner.query('SELECT key FROM outbox WHERE key = ANY($1::text[]) ORDER BY id', [placeIds.map((id) => `place:${id}`)]);
    expect(rows.map((r) => r.key)).toEqual([`place:${placeIds[0]}`, `place:${placeIds[1]}`]);

    const again = await apply(calls);
    expect([again.write.length, again.same.length]).toEqual([0, 3]);
  });

  it('names a verdict past 90 days and one it would replace: both need --overwrite', async () => {
    const [old, changed] = [await place(), await place()];
    await owner.query(
      `INSERT INTO place_facts (place_id, kind, created_at) VALUES ($1, 'great', now() - interval '91 days'), ($2, 'closed', now() - interval '1 day')`,
      [ids.get(old), ids.get(changed)],
    );
    const plan = await planCalls(pool, [call(old, 'great'), call(changed, 'verified')]);
    expect(plan.write).toHaveLength(2);
    expect(overwrites(plan)).toHaveLength(2);
    const said = describePlan(plan, 0);
    expect(said).toMatch(/2 to write: 1 great, 1 verified, 0 closed, 0 bad fit/);
    expect(said).toMatch(/renews an expired verdict: Import Spot, great \(.*\) -> great/);
    expect(said).toMatch(/replaces a verdict: Import Spot, closed \(.*\) -> verified/);
    expect(overwrites(await planCalls(pool, [call(await place(), 'great')]))).toEqual([]);
  });
});
