import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

// Every request limit in one place. Windows are fixed (a counter per key that expires
// after the window); a key over its limit is refused for one window from then, and
// the 429 says how long in Retry-After.
//
// Per IP, on every route but the probes, before authentication: generous, since one
// IP can be a whole household or a carrier's NAT. It's there for floods and token
// guessing, not for pacing users.
// Per user, after authentication: what the app itself does, with room to spare. The
// survey poll asks for today's quests every 4 s (15/min); a check-in is one tap plus a
// few Try agains.
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;

export const LIMITS = {
  ip: { limit: 600, ttl: MINUTE },
  // Any authenticated route without its own limit: /me, /onboarding/cards, the journal.
  user: { limit: 30, ttl: MINUTE },
  questsToday: { minute: 60, tenSeconds: 20 },
  // POST /quests/:id/complete. 6 a minute is a check-in plus five Try agains; the hourly
  // cap stops a script walking a fake position around a place.
  checkIn: { minute: 6, hour: 30 },
  // POST /quests/:id/accept, /skip, /not-today and /reason: going through a deck.
  questAction: { minute: 30, hour: 600 },
  onboarding: { minute: 10 },
  // PUT /me/profile: up to 64 KB of drawing each. A person saves a few times while editing.
  profileSave: { minute: 10, hour: 60 },
  // PUT /quests/:id/sticker: a sticker, its caption, then moving it around the page.
  stickerSave: { minute: 30, hour: 300 },
  // GET /me/export (a handful of queries over the whole journal) and DELETE /me, DELETE /me/history.
  // A person needs one of each; the rest cover a retry.
  dataExport: { minute: 3, hour: 10 },
  dataDelete: { minute: 3, hour: 10 },
  // POST /demo/sign-in, per client IP (before any account exists) and for everyone
  // together: each one is a Clerk sign-in token, i.e. a session on the shared account.
  // A visitor needs one; a few more cover a second tab or a retry.
  demoSignIn: { minute: 3, hour: 10, allPerHour: 300 },
  // The curation page (/admin/places): a place every few seconds, one request per tap.
  curation: { minute: 120 },
} as const;

// Opt-in windows: routes that use them unskip them (@SkipThrottle({ [name]: false })).
export const USER_WINDOWS = { minute: 'user', tenSeconds: 'user-10s', hour: 'user-hour' } as const;
export const OPT_IN_WINDOWS = { [USER_WINDOWS.tenSeconds]: true, [USER_WINDOWS.hour]: true };

export const actionOf = (ctx: ExecutionContext): string | undefined => {
  const action = ctx.switchToHttp().getRequest<Request>().params?.action;
  return typeof action === 'string' ? action : undefined;
};
export const isCheckIn = (ctx: ExecutionContext) => actionOf(ctx) === 'complete';
