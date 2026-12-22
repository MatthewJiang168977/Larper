import { BadRequestException, Body, Controller, Get, Inject, Post, UseGuards } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Pool } from 'pg';
import { AuthUser, ClerkAuthGuard, CurrentUser } from '../auth/auth.guard';
import { PG } from '../db/db.module';
import { isDemoUser } from '../demo/demo-account';
import { PRIVACY_DELETES, privacyCapability, type PrivacyDeletes } from '../privacy/privacy-deletes';
import { UserLimitGuard } from '../throttle/guards';
import { LIMITS, OPT_IN_WINDOWS, USER_WINDOWS } from '../throttle/limits';
import { VIBE_CARDS } from './cards';
import { TAG_DIMS, TagsService } from './tags.service';
import { seedTasteVector, topTags, toVectorLiteral } from './taste';

interface OnboardingBody {
  liked?: unknown;
  passed?: unknown;
}

const cardsById = new Map(VIBE_CARDS.map((c) => [c.id, c]));

@Controller()
@UseGuards(ClerkAuthGuard, UserLimitGuard)
@SkipThrottle(OPT_IN_WINDOWS)
export class ProfileController {
  constructor(
    @Inject(PG) private readonly pg: Pool,
    private readonly tags: TagsService,
    @Inject(PRIVACY_DELETES) private readonly deletes: PrivacyDeletes,
  ) {}

  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    // One round trip: the taste vector (null before onboarding) and whether the account has
    // ever completed a check-in. The journal only loads the newest quests, so it can't tell.
    const { rows } = await this.pg.query<{ vec: string | null; everCheckedIn: boolean }>(
      `SELECT (SELECT vec::text FROM taste_profiles WHERE user_id = $1) AS vec,
              EXISTS (SELECT 1 FROM quests WHERE user_id = $1 AND status = 'completed') AS "everCheckedIn"`,
      [user.id],
    );
    const { vec, everCheckedIn } = rows[0];
    // demo: the shared demo account (demo/demo-account.ts). The web app then shows
    // Midtown instead of an empty map when the visitor is outside the demo region.
    const demo = isDemoUser(user.clerkId);
    // privacy: which export and delete controls the web app may offer (privacy-deletes.ts).
    const privacy = privacyCapability(this.deletes, demo);
    if (vec === null) return { id: user.id, onboarded: false, topTags: [], demo, privacy, everCheckedIn };
    await this.tags.ready();
    return { id: user.id, onboarded: true, topTags: topTags(JSON.parse(vec), this.tags.tagOf), demo, privacy, everCheckedIn };
  }

  @Get('onboarding/cards')
  cards() {
    return VIBE_CARDS.map(({ id, title, blurb }) => ({ id, title, blurb }));
  }

  // Seeds (or re-seeds) the taste profile from one pass through the cards.
  @Post('onboarding')
  @Throttle({ [USER_WINDOWS.minute]: { limit: LIMITS.onboarding.minute } })
  async onboard(@CurrentUser() user: AuthUser, @Body() body: OnboardingBody) {
    const liked = parseCardIds(body.liked, 'liked');
    const passed = parseCardIds(body.passed, 'passed');
    if (liked.some((c) => passed.includes(c))) throw new BadRequestException('a card cannot be both liked and passed');

    await this.tags.ready();
    const vec = seedTasteVector(liked, passed, this.tags.slotOf, TAG_DIMS);
    if (!vec) throw new BadRequestException('like at least one card');

    // The home page asks for today's quest alongside /me, before it knows the account
    // isn't onboarded, so a new account can hold an offer ranked with no taste at all.
    // The first taste profile drops it: the first quest fits the vibes just picked. (A
    // re-seed keeps an open offer, as before.)
    await this.pg.query(
      // Marked 'reseeded': nobody ignored it, so it doesn't rest the place (quests.service).
      `UPDATE quests SET status = 'expired', updated_at = now(), origin = NULL,
              reasons = reasons || '{"expired": "reseeded"}'::jsonb
       WHERE user_id = $1 AND status = 'offered'
         AND NOT EXISTS (SELECT 1 FROM taste_profiles WHERE user_id = $1)`,
      [user.id],
    );
    await this.pg.query(
      `INSERT INTO taste_profiles (user_id, vec, source) VALUES ($1, $2::vector, 'onboarding')
       ON CONFLICT (user_id) DO UPDATE SET vec = EXCLUDED.vec, source = EXCLUDED.source, updated_at = now()`,
      [user.id, toVectorLiteral(vec)],
    );
    return { onboarded: true, topTags: topTags(vec, this.tags.tagOf) };
  }
}

function parseCardIds(value: unknown, field: string) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > VIBE_CARDS.length) {
    throw new BadRequestException(`${field} must be an array of card ids`);
  }
  return [...new Set(value)].map((id) => {
    const card = typeof id === 'string' ? cardsById.get(id) : undefined;
    if (!card) throw new BadRequestException(`unknown card ${String(id)} in ${field}`);
    return card;
  });
}
