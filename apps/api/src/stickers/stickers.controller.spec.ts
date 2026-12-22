import { ExecutionContext, INestApplication, UnauthorizedException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerStorageService, getOptionsToken, getStorageToken } from '@nestjs/throttler';
import { ClerkAuthGuard } from '../auth/auth.guard';
import { HOUR, LIMITS, MINUTE } from '../throttle/limits';
import { ThrottleModule } from '../throttle/throttle.module';
import { StickersController } from './stickers.controller';
import { StickersService } from './stickers.service';

// The sticker routes through the real controller, guards and limits, over a mocked pool.
describe('StickersController', () => {
  let app: INestApplication;
  let url: string;
  const storage = new ThrottlerStorageService();
  const client = { query: jest.fn(), release: jest.fn() };
  const pg = { connect: jest.fn(), query: jest.fn() };
  const service = new StickersService(pg as never);
  const before = process.env.DEMO_CLERK_USER_ID;

  const call = (method: string, path: string, user?: string, body?: unknown) =>
    fetch(url + path, {
      method,
      headers: { ...(user ? { 'x-test-user': user } : {}), 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    });

  beforeAll(async () => {
    process.env.DEMO_CLERK_USER_ID = 'user_demo';
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottleModule],
      controllers: [StickersController],
      providers: [{ provide: StickersService, useValue: service }],
    })
      .overrideGuard(ClerkAuthGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          const req = ctx.switchToHttp().getRequest();
          const user = req.headers['x-test-user'];
          if (!user) throw new UnauthorizedException();
          req.user = { id: String(user), clerkId: `user_${user}` };
          return true;
        },
      })
      .overrideProvider(getOptionsToken())
      .useValue({ throttlers: [] })
      .overrideProvider(getStorageToken())
      .useValue(storage)
      .compile();
    // Errors logged as in production: a test below reads the output.
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ['error', 'warn'] });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });
  afterAll(async () => {
    await app.close();
    if (before === undefined) delete process.env.DEMO_CLERK_USER_ID;
    else process.env.DEMO_CLERK_USER_ID = before;
  });
  beforeEach(() => {
    jest.restoreAllMocks();
    for (const f of [client.query, client.release, pg.connect, pg.query]) f.mockReset();
    pg.connect.mockResolvedValue(client);
  });

  it('needs a signed-in user', async () => {
    expect((await call('PUT', '/quests/1/sticker', undefined, {})).status).toBe(401);
    expect((await call('GET', '/quests/check-ins')).status).toBe(401);
  });

  it("saves to the caller's quest, and refuses a bad body or id before the service sees it", async () => {
    const save = jest.spyOn(service, 'save').mockResolvedValue({ type: null, caption: 'hi', position: null });
    const res = await call('PUT', '/quests/7/sticker', 'a', { type: null, caption: ' hi ' });
    expect([res.status, await res.json()]).toEqual([200, { type: null, caption: 'hi', position: null }]);
    expect(save).toHaveBeenCalledWith('a', '7', { type: null, caption: 'hi' });
    save.mockClear();
    expect((await call('PUT', '/quests/x/sticker', 'a', {})).status).toBe(400);
    expect((await call('PUT', `/quests/${'9'.repeat(30)}/sticker`, 'a', {})).status).toBe(400);
    expect((await call('PUT', '/quests/7/sticker', 'a', { caption: 'a\nb' })).status).toBe(400);
    expect(save).not.toHaveBeenCalled();
  });

  it('refuses the demo account without touching the database', async () => {
    const res = await call('PUT', '/quests/7/sticker', 'demo', { caption: 'a visitor' });
    expect([res.status, await res.json()]).toEqual([403, expect.objectContaining({ code: 'demo_account' })]);
    expect(pg.connect).not.toHaveBeenCalled();
    expect(pg.query).not.toHaveBeenCalled();
  });

  it('limits saves per user, by the minute and the hour', async () => {
    jest.spyOn(service, 'save').mockResolvedValue({ type: null, caption: null, position: null });
    const hits = jest.spyOn(storage, 'increment');
    for (let i = 0; i < LIMITS.stickerSave.minute; i++) expect((await call('PUT', '/quests/7/sticker', 'c', {})).status).toBe(200);
    expect((await call('PUT', '/quests/8/sticker', 'c', {})).status).toBe(429);
    expect((await call('PUT', '/quests/7/sticker', 'd', {})).status).toBe(200);
    const windows = hits.mock.calls.map(([, ttl, limit]) => [limit, ttl]);
    expect(windows).toContainEqual([LIMITS.stickerSave.minute, MINUTE]);
    expect(windows).toContainEqual([LIMITS.stickerSave.hour, HOUR]);
  });

  it('asks for a month, or the current one, uncached', async () => {
    const month = jest.spyOn(service, 'month').mockResolvedValue({ month: '2026-12', earlier: null, checkIns: [] });
    const res = await call('GET', '/quests/check-ins?month=2026-12', 'm');
    expect([res.status, res.headers.get('cache-control')]).toEqual([200, 'no-store']);
    expect(month).toHaveBeenLastCalledWith('m', '2026-12');
    await call('GET', '/quests/check-ins', 'm');
    expect(month).toHaveBeenLastCalledWith('m', undefined);
  });

  it.each(['', '2026', '2026-13', '2026-00', '2026-1', '2026-12-01', '0000-01', 'december', '2026-12%0a', "2026-12'", '2026-11&month=2026-12'])(
    'refuses the month "%s"',
    async (month) => {
      const spy = jest.spyOn(service, 'month');
      expect((await call('GET', `/quests/check-ins?month=${month}`, 'n')).status).toBe(400);
      expect(spy).not.toHaveBeenCalled();
    },
  );

  it('never logs a caption: not when Postgres refuses the row, nor when the body is broken', async () => {
    const MARK = 'marker-caption';
    let logged = '';
    const catchOutput = (chunk: unknown) => {
      logged += String(chunk);
      return true;
    };
    jest.spyOn(process.stdout, 'write').mockImplementation(catchOutput);
    jest.spyOn(process.stderr, 'write').mockImplementation(catchOutput);
    client.query.mockImplementation(async (sql: string) => {
      if (sql.includes('lock_user_quest')) return { rows: [{ present: true }] };
      if (sql.includes('SELECT q.status')) return { rows: [{ status: 'completed', tags: [] }] };
      // As pg reports a failed check.
      if (sql.includes('INSERT')) throw Object.assign(new Error(`refused ${MARK}`), { code: '23514', detail: `Failing row contains (7, star, ${MARK}).` });
      return { rows: [] };
    });
    const res = await call('PUT', '/quests/7/sticker', 'log', { caption: MARK });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain(MARK);
    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalledTimes(1);
    expect((await call('PUT', '/quests/7/sticker', 'log', `{"caption": "${MARK}" oops`)).status).toBe(400);
    expect((await call('PUT', '/quests/7/sticker', 'log', { caption: `${MARK}\n${MARK}` })).status).toBe(400);
    expect(logged).toContain('saving a sticker failed (23514)'); // the capture works
    expect(logged).not.toContain(MARK);
  });
});
