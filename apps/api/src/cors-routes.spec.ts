import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { getOptionsToken, getStorageToken, ThrottlerStorageService } from '@nestjs/throttler';
import { AppModule } from './app.module';
import { SESSION_VERIFIER } from './auth/session-verifier';
import { CacheService } from './cache/cache.service';
import { corsOptions } from './cors';
import { PG } from './db/db.module';
import { FailOpenStorage } from './throttle/fail-open.storage';

// Its jose dependency is ESM only, which Jest doesn't load. Overridden below anyway.
jest.mock('./auth/clerk-verifier', () => ({ clerkVerifier: () => null }));

// The web app calls the API from another origin, so a browser asks first (a preflight) and
// never sends a method CORS doesn't list. DELETE /me, DELETE /me/history and
// PUT /me/weekly-email shipped without theirs: the API's own tests passed and every browser
// refused to send them. So this starts the real AppModule (no database, Redis or Clerk) and
// asks, for every route Express serves, what a browser would ask.

const WEB = 'https://playlarper.com';

type Route = { method: string; path: string };
type Layer = { route?: { path: string; methods: Record<string, boolean> } };

/** Every route mounted on Express, so a new controller or module is covered without being listed here. */
function routesOf(app: NestExpressApplication): Route[] {
  const { stack } = (app.getHttpAdapter().getInstance() as unknown as { router: { stack: Layer[] } }).router;
  return stack.flatMap(({ route }) =>
    route ? Object.keys(route.methods).map((m) => ({ method: m.toUpperCase(), path: route.path })) : [],
  );
}

describe('CORS against every API route', () => {
  let app: NestExpressApplication;
  let url: string;
  let routes: Route[];

  beforeAll(async () => {
    const noRows = { query: async () => ({ rows: [], rowCount: 0 }), end: async () => undefined };
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PG)
      .useValue(noRows)
      .overrideProvider(CacheService)
      .useValue({})
      .overrideProvider(SESSION_VERIFIER)
      .useValue(async () => {
        throw new Error('no sessions in this test');
      })
      .overrideProvider(getOptionsToken())
      .useValue({ throttlers: [] })
      .overrideProvider(getStorageToken())
      .useValue(new FailOpenStorage(new ThrottlerStorageService()))
      .compile();
    app = module.createNestApplication<NestExpressApplication>({ logger: false });
    app.enableCors(corsOptions({ CORS_ORIGINS: WEB })!); // as main.ts does
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    routes = routesOf(app);
  });
  afterAll(() => app?.close());

  const preflight = ({ method, path }: Route, origin = WEB) =>
    fetch(url + path.replace(/:\w+/g, '1'), {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': method,
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });

  const list = (res: Response, header: string) => (res.headers.get(header) ?? '').toLowerCase().split(/\s*,\s*/);

  /** Whether a browser on `origin` would go on to send the request, by the Fetch standard's checks. */
  function browserSends(res: Response, method: string, origin = WEB) {
    return (
      res.ok &&
      res.headers.get('access-control-allow-origin') === origin &&
      list(res, 'access-control-allow-methods').includes(method.toLowerCase()) &&
      ['authorization', 'content-type'].every((h) => list(res, 'access-control-allow-headers').includes(h))
    );
  }

  it('finds the routes (an empty list would pass everything below)', () => {
    const names = routes.map((r) => `${r.method} ${r.path}`);
    expect(names).toEqual(
      expect.arrayContaining([
        'GET /me',
        'GET /quests/today',
        'POST /demo/sign-in',
        'PUT /me/weekly-email',
        'PUT /quests/:id/sticker',
        'DELETE /me',
        'DELETE /me/history',
      ]),
    );
  });

  it('allows the method of every route', async () => {
    const blocked: string[] = [];
    for (const r of routes) {
      if (!browserSends(await preflight(r), r.method)) blocked.push(`${r.method} ${r.path}`);
    }
    expect(blocked).toEqual([]); // listed here: add the method to `methods` in cors.ts
  });

  // Express takes the first route that matches, so a GET /quests/:id mounted earlier would take it.
  it('GET /quests/check-ins is matched by its own route, before any with a parameter', () => {
    const matches = (path: string) => new RegExp(`^${path.replace(/:\w+/g, '[^/]+')}$`).test('/quests/check-ins');
    expect(routes.find((r) => r.method === 'GET' && matches(r.path))?.path).toBe('/quests/check-ins');
    expect(routes.findIndex((r) => r.path === '/quests/check-ins')).toBeLessThan(routes.findIndex((r) => r.path.startsWith('/quests/:id/:')));
  });

  it.each([
    { method: 'DELETE', path: '/me' },
    { method: 'DELETE', path: '/me/history' },
    { method: 'PUT', path: '/me/weekly-email' },
    { method: 'PUT', path: '/quests/1/sticker' },
  ])('$method $path: the preflight passes, then the request reaches the route', async (route) => {
    const pre = await preflight(route);
    expect(pre.status).toBe(204);
    expect(browserSends(pre, route.method)).toBe(true);

    // Not signed in: 401 from the route's own guard (a missing route would be a 404), and
    // the web app may read the answer.
    const res = await fetch(url + route.path, { method: route.method, headers: { Origin: WEB } });
    expect(res.status).toBe(401);
    expect(res.headers.get('access-control-allow-origin')).toBe(WEB);

    // Another site gets no permission for it.
    const evil = 'https://evil.example';
    const other = await preflight(route, evil);
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
    expect(browserSends(other, route.method, evil)).toBe(false);
  });
});
