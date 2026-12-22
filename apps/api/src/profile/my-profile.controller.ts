import { Body, Controller, ForbiddenException, Get, Header, Put, UseGuards } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { AuthUser, ClerkAuthGuard, CurrentUser } from '../auth/auth.guard';
import { isDemoUser } from '../demo/demo-account';
import { UserLimitGuard } from '../throttle/guards';
import { LIMITS, OPT_IN_WINDOWS, USER_WINDOWS } from '../throttle/limits';
import { MyProfileService } from './my-profile.service';
import { parsePrefs } from './profile-prefs';

export const DEMO_PROFILE_REFUSAL = {
  statusCode: 403,
  code: 'demo_account',
  message: 'The demo account is shared by every visitor, so its profile is a sample. Sign up for your own account to make one.',
};

// The caller's own profile, by the user id of the verified session. Private: nothing here is
// shared, and nothing here reaches the ranker (profile-ranking.db.spec.ts).
@Controller('me/profile')
@UseGuards(ClerkAuthGuard, UserLimitGuard)
@SkipThrottle(OPT_IN_WINDOWS)
export class MyProfileController {
  constructor(private readonly profile: MyProfileService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  get(@CurrentUser() user: AuthUser) {
    return isDemoUser(user.clerkId) ? this.profile.sample() : this.profile.get(user.id);
  }

  // Replaces everything the user can save (profile-prefs.ts) and returns it as stored.
  @Put()
  @SkipThrottle({ [USER_WINDOWS.hour]: false })
  @Throttle({
    [USER_WINDOWS.minute]: { limit: LIMITS.profileSave.minute },
    [USER_WINDOWS.hour]: { limit: LIMITS.profileSave.hour },
  })
  save(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    if (isDemoUser(user.clerkId)) throw new ForbiddenException(DEMO_PROFILE_REFUSAL);
    return this.profile.save(user.id, parsePrefs(body));
  }
}
