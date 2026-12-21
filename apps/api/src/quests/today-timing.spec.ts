import type { Pool } from 'pg';
import type { CacheService } from '../cache/cache.service';
import { registry } from '../metrics/metrics';
import type { TagsService } from '../profile/tags.service';
import type { AreasService } from './areas.service';
import { QuestsService } from './quests.service';
import { SLOW_TODAY_MS, TodayTiming } from './today-timing';

function fakeClock() {
  let now = 0;
  return { clock: () => now, advance: (ms: number) => (now += ms) };
}

describe('TodayTiming', () => {
  beforeEach(() => registry.resetMetrics());

  it('records the total by path and each phase, and logs nothing when fast', async () => {
    const { clock, advance } = fakeClock();
    const warn = jest.fn();
    const t = new TodayTiming(clock);
    await t.time('survey', () => advance(5));
    t.path = 'cache_hit';
    advance(SLOW_TODAY_MS - 5);
    t.finish({ warn });
    expect(warn).not.toHaveBeenCalled();
    const text = await registry.metrics();
    expect(text).toContain('quest_today_duration_seconds_count{path="cache_hit",offer="none"} 1');
    expect(text).toContain('quest_today_phase_duration_seconds_sum{phase="survey"} 0.005');
  });

  it('logs the phase timings of a request over the limit, a failed phase included', async () => {
    const { clock, advance } = fakeClock();
    const warn = jest.fn();
    const t = new TodayTiming(clock);
    await expect(
      t.time('candidates', () => {
        advance(SLOW_TODAY_MS);
        throw new Error('timeout');
      }),
    ).rejects.toThrow('timeout');
    advance(1);
    t.path = 'deck_build'; // a failure after the deck loaded is still a failure
    t.failed = true;
    t.finish({ warn });
    expect(warn).toHaveBeenCalledWith(
      `slow quests/today: total=${SLOW_TODAY_MS + 1}ms path=failed offer=none candidates=${SLOW_TODAY_MS}ms`,
    );
  });
});

// The wiring in QuestsService.today(), with an empty database: no places, so no offer.
describe('today() timing', () => {
  beforeEach(() => registry.resetMetrics());

  const service = (pending: string[], hit: boolean) =>
    new QuestsService(
      { query: async (sql: string) => ({ rows: /area_totals/.test(sql) ? [{ total: 0 }] : [] }) } as unknown as Pool,
      {
        getOrSet: async (key: string, _ttl: number, compute: () => Promise<unknown>) =>
          hit && key.startsWith('deck:') ? { value: [], hit: true } : { value: await compute(), hit: false },
      } as unknown as CacheService,
      { ready: async () => undefined, slotOf: () => undefined } as unknown as TagsService,
      { survey: async () => ({ pending, failed: [], outside: [] }) } as unknown as AreasService,
    );

  it.each([
    ['cache_hit', [], true],
    ['deck_build', [], false],
    ['ingest_wait', ['dr5rs'], false],
  ])('labels a request %s', async (path, pending, hit) => {
    await service(pending as string[], hit as boolean).today('1', 40.7359, -73.9911, 1500);
    expect(await registry.metrics()).toContain(`quest_today_duration_seconds_count{path="${path}",offer="none"} 1`);
  });
});
