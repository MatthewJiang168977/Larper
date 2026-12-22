import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { PG } from '../db/db.module';
import { DEMO_TASTE } from '../demo/demo-account';
import { DAY_TIME_ZONE } from '../quests/quests.service';
import { VIBE_CARDS } from './cards';
import { colorWave, type WaveBand } from './color-wave';
import { TYPE_NAMES, larperType, type LarperType } from './larper-type';
import { NO_PREFS, type Drawing, type ProfilePrefs } from './profile-prefs';
import { TAG_DIMS, TagsService } from './tags.service';
import { seedTasteVector } from './taste';

/** The blob's mood. There is no sad one: staying home is never punished. */
export type Mood = 'new' | 'bright' | 'waiting' | 'asleep';
export const MILESTONES = [1, 3, 7] as const;

export interface FirstFind {
  placeId: string;
  name: string;
  category: string | null;
  checkedInAt: string;
}
export interface MyProfile extends ProfilePrefs {
  /** True for the shared demo account: a made-up profile, and nothing can be saved. */
  sample: boolean;
  /** Null before onboarding. name and line are null for a type nobody has named yet. */
  larperType: (LarperType & { name: string | null; line: string | null }) | null;
  /** Null before onboarding. */
  colorWave: WaveBand[] | null;
  checkIns: number;
  /** Distinct areas checked in at: geohash5 cells, about 5 x 5 km. */
  neighborhoods: number;
  /** New York calendar weeks (Monday to Sunday) with at least one check-in. */
  weeksWithCheckIn: number;
  firstFind: FirstFind | null;
  mood: Mood;
  /** Which of MILESTONES the user has reached. */
  milestones: number[];
}

/** From New York calendar days since the last real check-in; null: never checked in. */
export function moodOf(daysSince: number | null): Mood {
  if (daysSince === null) return 'new';
  if (daysSince <= 2) return 'bright';
  return daysSince <= 6 ? 'waiting' : 'asleep';
}

export const milestonesFor = (checkIns: number): number[] => MILESTONES.filter((m) => checkIns >= m);

export interface PrefsRow {
  class_line: string | null;
  prompts: ProfilePrefs['prompts'];
  mbti: ProfilePrefs['mbti'];
  star_sign: ProfilePrefs['starSign'];
  drawing_style: Drawing['style'] | null;
  drawing_strokes: Drawing['strokes'] | null;
}
export const PREFS_COLUMNS = 'class_line, prompts, mbti, star_sign, drawing_style, drawing_strokes';
export const toPrefs = (r: PrefsRow): ProfilePrefs => ({
  classLine: r.class_line,
  prompts: r.prompts,
  mbti: r.mbti,
  starSign: r.star_sign,
  drawing: r.drawing_style && r.drawing_strokes ? { style: r.drawing_style, strokes: r.drawing_strokes } : null,
});

// One statement, so everything on the page is from the same moment. A completed quest is
// terminal; ones from before migration 0016 have no completed_at, and updated_at is their
// check-in time. A simulated check-in (the demo account's) was nobody going anywhere.
const PROFILE_SQL = `
  WITH c AS (
    SELECT id, place_id, coalesce(completed_at, updated_at) AS at
    FROM quests
    WHERE user_id = $1 AND status = 'completed' AND NOT coalesce((reasons->>'simulated')::boolean, false)
  )
  SELECT (SELECT vec::text FROM taste_profiles WHERE user_id = $1) AS vec,
         (SELECT count(*)::int FROM c) AS check_ins,
         (SELECT count(DISTINCT left(p.geohash6, 5))::int FROM c JOIN places p ON p.id = c.place_id) AS neighborhoods,
         (SELECT count(DISTINCT date_trunc('week', at AT TIME ZONE $2))::int FROM c) AS weeks,
         (SELECT ($3::timestamptz AT TIME ZONE $2)::date - (max(at) AT TIME ZONE $2)::date FROM c) AS days_since,
         first.*, prefs.*
  FROM (SELECT) one
  LEFT JOIN (
    SELECT p.id::text AS first_id, p.name AS first_name, p.categories[array_length(p.categories, 1)] AS first_category,
           c.at AS first_at
    FROM c JOIN places p ON p.id = c.place_id ORDER BY c.at, c.id LIMIT 1
  ) first ON true
  LEFT JOIN (SELECT user_id::text AS prefs_user, shown_type, ${PREFS_COLUMNS} FROM profile_prefs WHERE user_id = $1) prefs ON true`;

type ProfileRow = PrefsRow & {
  vec: string | null;
  check_ins: number;
  neighborhoods: number;
  weeks: number;
  days_since: number | null;
  first_id: string | null;
  first_name: string;
  first_category: string | null;
  first_at: Date;
  prefs_user: string | null;
  shown_type: string | null;
};

@Injectable()
export class MyProfileService {
  private readonly log = new Logger(MyProfileService.name);

  constructor(
    @Inject(PG) private readonly pg: Pool,
    private readonly tags: TagsService,
  ) {}

  async get(userId: string, now = new Date()): Promise<MyProfile> {
    const r = (await this.pg.query<ProfileRow>(PROFILE_SQL, [userId, DAY_TIME_ZONE, now])).rows[0];
    const taste = await this.tasteOf(r.vec === null ? null : (JSON.parse(r.vec) as number[]), r.shown_type);
    const code = taste.larperType?.code;
    if (code && code !== r.shown_type) await this.rememberType(userId, code, r.shown_type);
    return {
      sample: false,
      ...(r.prefs_user === null ? NO_PREFS : toPrefs(r)),
      ...taste,
      checkIns: r.check_ins,
      neighborhoods: r.neighborhoods,
      weeksWithCheckIn: r.weeks,
      firstFind:
        r.first_id === null
          ? null
          : { placeId: r.first_id, name: r.first_name, category: r.first_category, checkedInAt: r.first_at.toISOString() },
      mood: moodOf(r.days_since),
      milestones: milestonesFor(r.check_ins),
    };
  }

  async save(userId: string, prefs: ProfilePrefs): Promise<ProfilePrefs> {
    const { rows } = await this.pg.query<PrefsRow>(
      `INSERT INTO profile_prefs (user_id, ${PREFS_COLUMNS}) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id) DO UPDATE SET class_line = EXCLUDED.class_line, prompts = EXCLUDED.prompts,
         mbti = EXCLUDED.mbti, star_sign = EXCLUDED.star_sign, drawing_style = EXCLUDED.drawing_style,
         drawing_strokes = EXCLUDED.drawing_strokes, updated_at = now()
       RETURNING ${PREFS_COLUMNS}`,
      [
        userId,
        prefs.classLine,
        JSON.stringify(prefs.prompts),
        prefs.mbti,
        prefs.starSign,
        prefs.drawing?.style ?? null,
        prefs.drawing ? JSON.stringify(prefs.drawing.strokes) : null,
      ],
    ).catch((err: { code?: string }) => {
      // The account was deleted after the session check (a foreign-key violation).
      if (err.code === '23503') throw new NotFoundException('no such account');
      throw err;
    });
    return toPrefs(rows[0]);
  }

  /** What the shared demo account sees. Made up, and nothing about its visitors is read. */
  async sample(): Promise<MyProfile> {
    await this.tags.ready();
    const liked = VIBE_CARDS.filter((c) => DEMO_TASTE.liked.includes(c.id));
    return {
      sample: true,
      ...SAMPLE_PREFS,
      ...(await this.tasteOf(seedTasteVector(liked, [], this.tags.slotOf, TAG_DIMS), null)),
      checkIns: 4,
      neighborhoods: 2,
      weeksWithCheckIn: 3,
      firstFind: { placeId: 'sample', name: 'Sample Noodle Counter', category: 'noodle_restaurant', checkedInAt: '2026-10-24T17:30:00.000Z' },
      mood: 'bright',
      milestones: milestonesFor(4),
    };
  }

  private async tasteOf(vec: number[] | null, shown: string | null): Promise<Pick<MyProfile, 'larperType' | 'colorWave'>> {
    if (!vec) return { larperType: null, colorWave: null };
    await this.tags.ready();
    const type = larperType(vec, this.tags.tagOf, shown);
    const named = type ? TYPE_NAMES[type.code] : undefined;
    return {
      larperType: type && { ...type, name: named?.name ?? null, line: named?.line ?? null },
      colorWave: colorWave(vec, this.tags.tagOf),
    };
  }

  // Not the user's edit, so updated_at stays. A failed write (the account was just deleted)
  // only means the next read has no shown type to hold on to: never fail the page for it.
  // Only over the type this read started from: a slower, older read never undoes a newer one.
  private async rememberType(userId: string, code: string, was: string | null) {
    try {
      await this.pg.query(
        `INSERT INTO profile_prefs (user_id, shown_type) VALUES ($1, $2)
         ON CONFLICT (user_id) DO UPDATE SET shown_type = EXCLUDED.shown_type
           WHERE profile_prefs.shown_type IS NOT DISTINCT FROM $3`,
        [userId, code, was],
      );
    } catch (err) {
      this.log.warn(`could not store the shown type: ${(err as Error).message}`);
    }
  }
}

const SAMPLE_PREFS: ProfilePrefs = {
  classLine: 'sample profile',
  prompts: [{ id: 'usual-order', answer: 'whatever the counter recommends' }],
  mbti: null,
  starSign: null,
  drawing: {
    style: 'wobbly',
    strokes: [
      { tool: 'pen', width: 24, points: [[500, 180], [250, 260], [180, 520], [280, 780], [520, 840], [760, 760], [830, 500], [740, 250], [500, 180]] },
      { tool: 'pen', width: 40, points: [[400, 440]] },
      { tool: 'pen', width: 40, points: [[610, 440]] },
      { tool: 'pen', width: 20, points: [[400, 620], [500, 670], [610, 620]] },
    ],
  },
};
