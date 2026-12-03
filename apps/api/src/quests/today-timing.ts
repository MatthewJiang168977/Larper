import type { Logger } from '@nestjs/common';
import { todayDuration, todayPhaseDuration } from '../metrics/metrics';

/** A today() request slower than this logs its phase timings. */
export const SLOW_TODAY_MS = 2000;

export type TodayPath = 'cache_hit' | 'deck_build' | 'ingest_wait';
export type TodayPhase =
  | 'expire' | 'survey' | 'taste' | 'deck' | 'area_stats' | 'candidates' | 'score'
  | 'filters' | 'quest' | 'offer_write' | 'hours';

// Where one today() request spent its time. Holds durations and fixed names only: no user
// id, position or cell can reach a metric label or the log line from here.
export class TodayTiming {
  path?: TodayPath; // set once the deck is loaded
  failed = false; // the request threw, in whichever phase
  offered = false; // offer() ran (another request may have won the insert)
  private readonly started: number;
  private readonly phases = new Map<TodayPhase, number>();

  constructor(private readonly clock: () => number = () => performance.now()) {
    this.started = clock();
  }

  async time<T>(phase: TodayPhase, work: () => Promise<T> | T): Promise<T> {
    const from = this.clock();
    try {
      return await work();
    } finally {
      this.phases.set(phase, (this.phases.get(phase) ?? 0) + this.clock() - from);
    }
  }

  // area_stats and candidates run side by side inside deck, so phases don't add up to the total.
  finish(logger: Pick<Logger, 'warn'>): void {
    const total = this.clock() - this.started;
    const path = this.failed ? 'failed' : (this.path ?? 'failed');
    const offer = this.offered ? 'written' : 'none';
    todayDuration.observe({ path, offer }, total / 1000);
    for (const [phase, ms] of this.phases) todayPhaseDuration.observe({ phase }, ms / 1000);
    if (total <= SLOW_TODAY_MS) return;
    const parts = [...this.phases].map(([phase, ms]) => `${phase}=${Math.round(ms)}ms`).join(' ');
    logger.warn(`slow quests/today: total=${Math.round(total)}ms path=${path} offer=${offer} ${parts}`);
  }
}
