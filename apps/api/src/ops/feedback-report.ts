// What people said about offered places, by leaf category and by tag, so a systematically wrong
// kind of place shows up without reviewing places one by one (reads only):
//
//   DATABASE_URL=... ADMIN_USER_IDS=... DEMO_CLERK_USER_ID=... node dist/ops/feedback-report.js
//     [--days N] [--min-offered N] [--exclude ID,...]
//
// Prints counts per category and tag, never a person or a place. Left out, as in funnel-report:
// the owner and admins, the shared demo account, and simulated check-ins. Categories and tags are
// the place's current ones (a reload can move a quest to another row), and history a user
// deleted is gone from these numbers.

import { Pool, type PoolClient } from 'pg';
import { adminIds } from '../curation/admin.guard';
import { excludedIds } from './funnel-report';

export const FEEDBACK_SQL = `
  SELECT p.categories[array_upper(p.categories, 1)] AS category, p.tags, q.status::text AS status,
         q.skip_reason::text AS "skipReason",
         (q.accepted_at IS NOT NULL OR q.completed_at IS NOT NULL) AS accepted,
         q.worth_it AS "worthIt",
         (SELECT h.was_open FROM place_hours_facts h WHERE h.quest_id = q.id AND h.kind = 'observation') AS "wasOpen"
  FROM quests q JOIN users u ON u.id = q.user_id JOIN places p ON p.id = q.place_id
  WHERE q.created_at >= $2::timestamptz
    AND NOT coalesce((q.reasons->>'simulated')::boolean, false)
    AND NOT (u.id::text = ANY($1::text[]) OR u.clerk_id = ANY($1::text[]))`;

export interface FeedbackQuest {
  category: string | null;
  tags: string[];
  status: 'offered' | 'accepted' | 'completed' | 'skipped' | 'expired';
  skipReason: 'unstated' | 'not_my_thing' | 'too_far' | 'not_today' | 'closed' | null;
  accepted: boolean;
  worthIt: 'yes' | 'meh' | 'no' | null;
  wasOpen: boolean | null;
}

export interface FeedbackRow {
  key: string;
  offered: number;
  accepted: number;
  checkedIn: number;
  // Skipped quests by why. `skip` is a plain Skip of an offered quest (no reason asked).
  skip: number;
  unstated: number;
  notMyThing: number;
  tooFar: number;
  notToday: number;
  closed: number;
  open: number;
  wasntOpen: number;
  yes: number;
  meh: number;
  no: number;
}

const COUNTS = [
  'offered', 'accepted', 'checkedIn', 'skip', 'unstated', 'notMyThing', 'tooFar', 'notToday', 'closed',
  'open', 'wasntOpen', 'yes', 'meh', 'no',
] as const;

const SKIP_COLUMN = {
  unstated: 'unstated',
  not_my_thing: 'notMyThing',
  too_far: 'tooFar',
  not_today: 'notToday',
  closed: 'closed',
} as const;

function add(row: FeedbackRow, q: FeedbackQuest): void {
  row.offered++;
  if (q.accepted) row.accepted++;
  if (q.status === 'completed') row.checkedIn++;
  if (q.status === 'skipped') row[q.skipReason ? SKIP_COLUMN[q.skipReason] : 'skip']++;
  if (q.wasOpen === true) row.open++;
  if (q.wasOpen === false) row.wasntOpen++;
  if (q.worthIt) row[q.worthIt]++;
}

/** One row per key, most offered first. A quest counts once under each of its keys. */
export function tally(quests: readonly FeedbackQuest[], keysOf: (q: FeedbackQuest) => readonly string[]): FeedbackRow[] {
  const rows = new Map<string, FeedbackRow>();
  for (const q of quests) {
    for (const key of new Set(keysOf(q))) {
      let row = rows.get(key);
      if (!row) {
        row = { key, ...(Object.fromEntries(COUNTS.map((c) => [c, 0])) as Omit<FeedbackRow, 'key'>) };
        rows.set(key, row);
      }
      add(row, q);
    }
  }
  return [...rows.values()].sort((a, b) => b.offered - a.offered || a.key.localeCompare(b.key));
}

export const byCategory = (quests: readonly FeedbackQuest[]) => tally(quests, (q) => [q.category ?? '(none)']);
export const byTag = (quests: readonly FeedbackQuest[]) => tally(quests, (q) => q.tags);

const HEADERS = ['offered', 'accept', 'checkin', 'skip', 'nostate', 'notmine', 'toofar', 'nottoday', 'closed', 'open', 'wasntopen', 'yes', 'meh', 'no'];

function table(title: string, rows: readonly FeedbackRow[], minOffered: number): string[] {
  const shown = rows.filter((r) => r.offered >= minOffered);
  const width = Math.max(title.length, ...shown.map((r) => r.key.length));
  const line = (first: string, cells: readonly (string | number)[]) =>
    `  ${first.padEnd(width)}  ${cells.map((c, i) => String(c).padStart(HEADERS[i].length)).join('  ')}`;
  const hidden = rows.length - shown.length;
  return [
    line(title, HEADERS),
    ...shown.map((r) => line(r.key, COUNTS.map((c) => r[c]))),
    ...(hidden ? [`  (${hidden} more with fewer than ${minOffered} offers)`] : []),
  ];
}

export function render(quests: readonly FeedbackQuest[], days: number, excluded: number, minOffered: number): string[] {
  return [
    `Feedback on quests offered in the last ${days} days (${excluded} account ids and simulated check-ins left out)`,
    `Quests: ${quests.length}. With few people, read the counts, not rates. A place with several tags counts under each.`,
    'skip: a plain skip. nostate: set aside, no reason given. notmine, toofar, nottoday, closed: the reason given.',
    'open, wasntopen: the "was it open?" answer. yes, meh, no: "worth it?".',
    '',
    ...table('leaf category', byCategory(quests), minOffered),
    '',
    ...table('tag', byTag(quests), minOffered),
  ];
}

export async function loadFeedback(
  db: Pick<PoolClient, 'query'>,
  excluded: readonly string[],
  since: Date,
): Promise<FeedbackQuest[]> {
  return (await db.query<FeedbackQuest>(FEEDBACK_SQL, [excluded, since])).rows;
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const arg = (name: string) => {
    const i = process.argv.indexOf(name);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  const positive = (name: string, fallback: number) => {
    const n = Number(arg(name) ?? fallback);
    if (!Number.isInteger(n) || n < 1) throw new Error(`${name} must be a positive integer`);
    return n;
  };
  const days = positive('--days', 90);
  const minOffered = positive('--min-offered', 1);
  const excluded = excludedIds(process.env, arg('--exclude'));
  // Without these the owner's own testing would be the numbers.
  if (!adminIds(process.env.ADMIN_USER_IDS).size && !arg('--exclude')) {
    throw new Error("set ADMIN_USER_IDS or --exclude to the owner's user id");
  }
  if (!process.env.DEMO_CLERK_USER_ID?.trim()) console.warn('DEMO_CLERK_USER_ID is not set: the demo account is only left out if listed in --exclude');
  const pool = new Pool({ connectionString: url, max: 1 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN TRANSACTION READ ONLY');
    const quests = await loadFeedback(client, excluded, new Date(Date.now() - days * 86_400_000));
    await client.query('ROLLBACK');
    console.log(render(quests, days, excluded.length, minOffered).join('\n'));
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((err: Error) => {
    console.error(err.message);
    process.exit(1);
  });
}
