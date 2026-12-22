import { ExecutionContext, INestApplication, UnauthorizedException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerStorageService, getOptionsToken, getStorageToken } from '@nestjs/throttler';
import { ClerkAuthGuard } from '../auth/auth.guard';
import { HOUR, LIMITS, MINUTE } from '../throttle/limits';
import { ThrottleModule } from '../throttle/throttle.module';
import { MyProfileController } from './my-profile.controller';
import { MyProfileService, milestonesFor, moodOf, type MyProfile } from './my-profile.service';
import { NO_PREFS } from './profile-prefs';
import type { TagsService } from './tags.service';
import { simSlotOf, simTagOf } from './type-simulation';

// GET and PUT /me/profile through the real controller, guards and limits. No database: the
// mocked pool also proves the demo account never reaches it.
describe('MyProfileController', () => {
  let app: INestApplication;
  let url: string;
  const query = jest.fn();
  const storage = new ThrottlerStorageService();
  const service = new MyProfileService(
    { query } as never,
    { ready: async () => undefined, slotOf: simSlotOf, tagOf: simTagOf } as unknown as TagsService,
  );
  const get = jest.spyOn(service, 'get');
  const save = jest.spyOn(service, 'save');
  const before = process.env.DEMO_CLERK_USER_ID;

  const call = (method: string, user?: string, body?: unknown) =>
    fetch(`${url}/me/profile`, {
      method,
      headers: { ...(user ? { 'x-test-user': user } : {}), 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  beforeAll(async () => {
    process.env.DEMO_CLERK_USER_ID = 'user_demo';
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottleModule],
      controllers: [MyProfileController],
      providers: [{ provide: MyProfileService, useValue: service }],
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
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });
  afterAll(async () => {
    await app.close();
    if (before === undefined) delete process.env.DEMO_CLERK_USER_ID;
    else process.env.DEMO_CLERK_USER_ID = before;
  });
  beforeEach(() => {
    jest.clearAllMocks();
    get.mockResolvedValue({ mine: true } as never);
    save.mockImplementation(async (_id, prefs) => prefs);
  });

  it('needs a signed-in user', async () => {
    expect((await call('GET')).status).toBe(401);
    expect((await call('PUT', undefined, NO_PREFS)).status).toBe(401);
  });

  it("reads and saves the caller's own profile, uncached", async () => {
    const res = await call('GET', 'a');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ mine: true });
    expect(get).toHaveBeenCalledWith('a');
    expect((await call('PUT', 'a', { ...NO_PREFS, starSign: 'leo' })).status).toBe(200);
    expect(save).toHaveBeenCalledWith('a', { ...NO_PREFS, starSign: 'leo' });
  });

  it('refuses a bad body before the service sees it', async () => {
    expect((await call('PUT', 'b', { ...NO_PREFS, html: '<b>' })).status).toBe(400);
    expect((await call('PUT', 'b')).status).toBe(400);
    expect(save).not.toHaveBeenCalled();
  });

  it('takes a drawing near the 64 KB limit through the body parser', async () => {
    const points = Array.from({ length: 6500 }, () => [100, 100]);
    const body = { ...NO_PREFS, drawing: { style: 'paper', strokes: [{ tool: 'pen', width: 1, points }] } };
    expect(JSON.stringify(body).length).toBeGreaterThan(64_000);
    expect((await call('PUT', 'e', body)).status).toBe(200);
  });

  it('limits saves per user', async () => {
    for (let i = 0; i < LIMITS.profileSave.minute; i++) expect((await call('PUT', 'c', NO_PREFS)).status).toBe(200);
    const res = await call('PUT', 'c', NO_PREFS);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBeTruthy();
    expect((await call('PUT', 'd', NO_PREFS)).status).toBe(200);
  });

  it('limits saves per hour too', async () => {
    const hits = jest.spyOn(storage, 'increment');
    await call('PUT', 'h', NO_PREFS);
    const windows = hits.mock.calls.map(([, ttl, limit]) => [limit, ttl]);
    expect(windows).toContainEqual([LIMITS.profileSave.minute, MINUTE]);
    expect(windows).toContainEqual([LIMITS.profileSave.hour, HOUR]);
  });

  it('gives the demo account a whole sample profile and refuses its saves, without touching the database', async () => {
    const res = await call('GET', 'demo');
    expect(res.status).toBe(200);
    const body = (await res.json()) as MyProfile;
    expect(body).toMatchObject({ sample: true, mood: 'bright', checkIns: 4, milestones: [1, 3], mbti: null, starSign: null });
    expect(body.larperType!.code).toMatch(/^[BT][DN][LR][CW]$/);
    expect(body.colorWave!.length).toBeGreaterThanOrEqual(3);
    const put = await call('PUT', 'demo', NO_PREFS);
    expect(put.status).toBe(403);
    expect(await put.json()).toMatchObject({ code: 'demo_account' });
    expect(query).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
});

describe('mood and milestones', () => {
  it('has four moods, by days since the last check-in', () => {
    expect([null, 0, 2, 3, 6, 7, 400].map(moodOf)).toEqual(['new', 'bright', 'bright', 'waiting', 'waiting', 'asleep', 'asleep']);
  });
  it('reaches milestones at 1, 3 and 7', () => {
    expect([0, 1, 2, 3, 6, 7, 50].map(milestonesFor)).toEqual([[], [1], [1], [1, 3], [1, 3], [1, 3, 7], [1, 3, 7]]);
  });
});
