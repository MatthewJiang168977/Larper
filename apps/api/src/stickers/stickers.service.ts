import { ConflictException, HttpException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { PG } from '../db/db.module';
import { DAY_TIME_ZONE } from '../quests/quests.service';
import type { KeptSticker, StickerSave } from './sticker-save';
import { placeTypeOf, type PlaceType } from './sticker-types';

/** A kept_stickers row `k` as a KeptSticker; null when nothing was ever saved for the quest. */
export const STICKER_JSON = `CASE WHEN k.quest_id IS NOT NULL THEN json_build_object(
  'type', k.type, 'caption', k.caption,
  'position', CASE WHEN k.pos_x IS NOT NULL THEN json_build_object('x', k.pos_x, 'y', k.pos_y) END) END`;

export interface MonthCheckIn {
  id: string;
  checkedInAt: string;
  /** The demo account's check-ins from far away: nobody went. */
  simulated: boolean;
  place: { id: string; name: string; category: string | null };
  /** The sticker this place gives. For a visit with none, what "add a sticker" would add. */
  placeType: PlaceType;
  /** Null: nothing was saved for this visit. A type of null: skipped or removed. */
  sticker: KeptSticker | null;
}
export interface CheckInMonth {
  /** YYYY-MM, in New York. */
  month: string;
  /** The latest month before this one with a check-in, or null. */
  earlier: string | null;
  /** Newest first. */
  checkIns: MonthCheckIn[];
}

const newYorkMonth = (now: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: DAY_TIME_ZONE, year: 'numeric', month: '2-digit' }).format(now);

// Kept stickers: private to their owner. Captions are the user's own words, so nothing here logs,
// emits an event or feeds a pick, and stickers.spec.ts keeps every other file off the table.
@Injectable()
export class StickersService {
  constructor(@Inject(PG) private readonly pg: Pool) {}

  /**
   * Saves the given fields and returns the whole sticker as stored. Repeating it changes
   * nothing. The first save of a visit gives the place's own sticker unless `save` has a type.
   */
  async save(userId: string, questId: string, save: StickerSave): Promise<KeptSticker> {
    const tx = await this.pg.connect();
    try {
      await tx.query('BEGIN');
      // User first, then quest, as the deletes do: a save either commits before a delete, which
      // then removes it, or finds the quest gone (docs/decisions/0005, "Races").
      const lock = await tx.query<{ present: boolean }>('SELECT lock_user_quest($1, $2) AS present', [userId, questId]);
      if (!lock.rows[0].present) throw new NotFoundException('no such quest');
      const { rows } = await tx.query<{ status: string; tags: string[] }>(
        `SELECT q.status, p.tags FROM quests q JOIN places p ON p.id = q.place_id WHERE q.id = $1 AND q.user_id = $2`,
        [questId, userId],
      );
      if (!rows.length) throw new NotFoundException('no such quest');
      if (rows[0].status !== 'completed') throw new ConflictException('only a quest you checked in at can have a sticker');

      const type = save.type === undefined ? placeTypeOf(rows[0].tags) : save.type;
      const stored = await tx.query<{ sticker: KeptSticker }>(
        `INSERT INTO kept_stickers AS k (quest_id, type, caption, pos_x, pos_y) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (quest_id) DO UPDATE SET
           type    = CASE WHEN $6 THEN EXCLUDED.type    ELSE k.type    END,
           caption = CASE WHEN $7 THEN EXCLUDED.caption ELSE k.caption END,
           pos_x   = CASE WHEN $8 THEN EXCLUDED.pos_x   ELSE k.pos_x   END,
           pos_y   = CASE WHEN $8 THEN EXCLUDED.pos_y   ELSE k.pos_y   END
         RETURNING ${STICKER_JSON} AS sticker`,
        [
          questId, type, save.caption ?? null, save.position?.x ?? null, save.position?.y ?? null,
          save.type !== undefined, save.caption !== undefined, save.position !== undefined,
        ],
      );
      await tx.query('COMMIT');
      return stored.rows[0].sticker;
    } catch (err) {
      await tx.query('ROLLBACK').catch(() => undefined);
      if (err instanceof HttpException) throw err;
      // A Postgres error can carry the failing row, caption included, and an unexpected error is
      // logged and sent to Sentry. Pass on its code only.
      throw new Error(`saving a sticker failed (${(err as { code?: string }).code ?? 'no code'})`);
    } finally {
      tx.release();
    }
  }

  /** One New York calendar month of check-ins, the current one by default. */
  async month(userId: string, month?: string, now = new Date()): Promise<CheckInMonth> {
    const wanted = month ?? newYorkMonth(now);
    // Quests from before migration 0016 have no completed_at; updated_at is their check-in time.
    const at = 'coalesce(q.completed_at, q.updated_at)';
    const start = `($2 || '-01')::timestamp`;
    const mine = `q.user_id = $1 AND q.status = 'completed'`;
    const [visits, before] = await Promise.all([
      this.pg.query<Omit<MonthCheckIn, 'checkedInAt' | 'placeType'> & { at: Date; tags: string[] }>(
        `SELECT q.id::text, ${at} AS at, coalesce((q.reasons->>'simulated')::boolean, false) AS simulated,
                json_build_object('id', p.id::text, 'name', p.name,
                                  'category', p.categories[array_length(p.categories, 1)]) AS place,
                p.tags, ${STICKER_JSON} AS sticker
         FROM quests q JOIN places p ON p.id = q.place_id LEFT JOIN kept_stickers k ON k.quest_id = q.id
         WHERE ${mine} AND ${at} >= ${start} AT TIME ZONE $3
           AND ${at} < (${start} + interval '1 month') AT TIME ZONE $3
         ORDER BY at DESC, q.id DESC`,
        [userId, wanted, DAY_TIME_ZONE],
      ),
      this.pg.query<{ month: string | null }>(
        `SELECT to_char(max(${at}) AT TIME ZONE $3, 'YYYY-MM') AS month FROM quests q
         WHERE ${mine} AND ${at} < ${start} AT TIME ZONE $3`,
        [userId, wanted, DAY_TIME_ZONE],
      ),
    ]);
    return {
      month: wanted,
      earlier: before.rows[0].month,
      checkIns: visits.rows.map(({ id, at, simulated, place, tags, sticker }) => ({
        id, checkedInAt: at.toISOString(), simulated, place, placeType: placeTypeOf(tags), sticker,
      })),
    };
  }
}
