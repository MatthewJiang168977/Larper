// Loads the curator's verdicts from a CSV in one go, instead of one tap per place on /admin/places:
//
//   node dist/ops/import-verdicts.js < solid-100.csv            # dry run: says what it would do
//   node dist/ops/import-verdicts.js --apply < solid-100.csv    # writes it, all or nothing
//
// With DATABASE_URL set, as in the API's pods. The CSV needs the columns overture_id and your_call; others are ignored.
// your_call is great, verified, closed or bad fit; empty leaves the place alone. Each verdict is
// what the page records: a place_facts row, and the report the reliability worker reads. The rows
// carry no user. A place that already has the same verdict from the last 90 days is left alone, so
// running it twice changes nothing.
//
// An old file must not undo what was said since: --apply refuses, and writes nothing, when a row
// would replace a different verdict or renew one past its 90 days. --overwrite allows it.

import { readFileSync } from 'fs';
import { Pool, type PoolClient } from 'pg';
import { HAND_REPORT } from '../curation/curation.service';
import { VERDICTS, type Verdict } from '../curation/place-facts';
import { csvRecords } from '../eval/golden';
import { enqueuePlaceReport } from '../events/outbox';
import { HAND_HOURS_MAX_AGE_DAYS } from '../hours/place-hours';

export interface Call {
  overtureId: string;
  /** From the file, for messages; '' if it has no name column. */
  name: string;
  verdict: Verdict;
}

/** The filled-in rows. Any bad row throws, with every problem listed: a half-read file must not load. */
export function parseCalls(csv: string): { calls: Call[]; blank: number } {
  const [head = [], ...rows] = csvRecords(csv);
  const col = (name: string) => head.findIndex((h) => h.trim().toLowerCase() === name);
  const [id, call, name] = [col('overture_id'), col('your_call'), col('name')];
  if (id < 0 || call < 0) throw new Error('the CSV needs the columns overture_id and your_call');
  const problems: string[] = [];
  const calls: Call[] = [];
  const seen = new Set<string>();
  let blank = 0;
  for (const [i, r] of rows.entries()) {
    if (r.every((f) => !f.trim())) continue;
    const at = `row ${i + 2}${name >= 0 && r[name] ? ` (${r[name]})` : ''}`;
    const overtureId = (r[id] ?? '').trim().toLowerCase();
    const said = (r[call] ?? '').trim();
    if (!said) {
      blank++;
      continue;
    }
    const verdict = said.toLowerCase().replace(/[\s-]+/g, '_') as Verdict;
    if (!VERDICTS.includes(verdict)) problems.push(`${at}: your_call is ${JSON.stringify(said)}, not great, verified, closed or bad fit`);
    else if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(overtureId)) problems.push(`${at}: no valid overture_id`);
    else if (seen.has(overtureId)) problems.push(`${at}: this place is in the file twice`);
    else calls.push({ overtureId, name: name >= 0 ? (r[name] ?? '') : '', verdict });
    seen.add(overtureId);
  }
  if (problems.length) throw new Error(`nothing loaded:\n${problems.join('\n')}`);
  return { calls, blank };
}

export interface Step extends Call {
  placeId: string;
  /** What the place's verdict was, if it had one. */
  was: { kind: Verdict; at: Date } | null;
}
export interface Plan {
  write: Step[];
  same: Step[];
  missing: Call[];
}

/** What loading these would change. Reads only. */
export async function planCalls(db: Pick<PoolClient, 'query'>, calls: readonly Call[], now = new Date()): Promise<Plan> {
  const { rows } = await db.query<{ overtureId: string; placeId: string; kind: Verdict | null; at: Date | null }>(
    `SELECT p.overture_id AS "overtureId", p.id::text AS "placeId", v.kind, v.created_at AS at
     FROM places p
     LEFT JOIN LATERAL (SELECT kind, created_at FROM place_facts
                        WHERE place_id = p.id AND kind = ANY($2::text[])
                        ORDER BY created_at DESC, id DESC LIMIT 1) v ON true
     WHERE p.overture_id = ANY($1::text[])`,
    [calls.map((c) => c.overtureId), VERDICTS],
  );
  const found = new Map(rows.map((r) => [r.overtureId, r]));
  const plan: Plan = { write: [], same: [], missing: [] };
  for (const c of calls) {
    const p = found.get(c.overtureId);
    if (!p) {
      plan.missing.push(c);
      continue;
    }
    const was = p.kind && p.at ? { kind: p.kind, at: p.at } : null;
    const fresh = was !== null && now.getTime() - was.at.getTime() <= HAND_HOURS_MAX_AGE_DAYS * 86_400_000;
    (fresh && was.kind === c.verdict ? plan.same : plan.write).push({ ...c, placeId: p.placeId, was });
  }
  return plan;
}

/** Writes them. The caller's transaction makes it all or nothing. */
export async function writeCalls(tx: Pick<PoolClient, 'query'>, steps: readonly Step[]): Promise<void> {
  for (const s of steps) {
    await tx.query('INSERT INTO place_facts (place_id, kind) VALUES ($1, $2)', [s.placeId, s.verdict]);
    const report = HAND_REPORT[s.verdict];
    if (report !== undefined) await enqueuePlaceReport(tx, { placeId: s.placeId, kind: report });
  }
}

/** The rows that change something already said: a different verdict, or one past its 90 days. */
export const overwrites = (plan: Plan): Step[] => plan.write.filter((s) => s.was !== null);

const label = (v: Verdict) => v.replace('_', ' ');
export function describePlan(plan: Plan, blank: number): string {
  const { write, same, missing } = plan;
  const count = (v: Verdict) => write.filter((s) => s.verdict === v).length;
  return [
    `${write.length} to write: ${VERDICTS.map((v) => `${count(v)} ${label(v)}`).join(', ')}`,
    `${same.length} already have that verdict; ${blank} left blank`,
    ...overwrites(plan).map((s) => `  ${s.was!.kind === s.verdict ? 'renews an expired verdict' : 'replaces a verdict'}: ${s.name || s.overtureId}, ${label(s.was!.kind)} (${s.was!.at.toISOString().slice(0, 10)}) -> ${label(s.verdict)}`),
    ...missing.map((c) => `  not in this database, skipped: ${c.name || c.overtureId}`),
  ].join('\n');
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--apply' && a !== '--overwrite')) throw new Error('usage: import-verdicts [--apply [--overwrite]] < places.csv');
  const apply = args.includes('--apply');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const { calls, blank } = parseCalls(readFileSync(0, 'utf8'));
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    const tx = await pool.connect();
    try {
      await tx.query(apply ? 'BEGIN' : 'BEGIN TRANSACTION READ ONLY');
      const plan = await planCalls(tx, calls);
      console.log(describePlan(plan, blank));
      if (apply && overwrites(plan).length && !args.includes('--overwrite')) {
        throw new Error('nothing written: the places named above already have a verdict. Clear their your_call, or add --overwrite.');
      }
      if (apply) await writeCalls(tx, plan.write);
      await tx.query(apply ? 'COMMIT' : 'ROLLBACK');
      console.log(apply ? `done: ${plan.write.length} written` : 'dry run: nothing written. Add --apply to write.');
    } catch (err) {
      await tx.query('ROLLBACK');
      throw err;
    } finally {
      tx.release();
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((err: Error) => {
    console.error(err.message);
    process.exit(1);
  });
}
