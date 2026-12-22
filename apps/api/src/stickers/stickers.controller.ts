import { BadRequestException, Body, Controller, ForbiddenException, Get, Header, Param, Put, Query, UseGuards } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { AuthUser, ClerkAuthGuard, CurrentUser } from '../auth/auth.guard';
import { isDemoUser } from '../demo/demo-account';
import { UserLimitGuard } from '../throttle/guards';
import { LIMITS, OPT_IN_WINDOWS, USER_WINDOWS } from '../throttle/limits';
import { parseStickerSave } from './sticker-save';
import { StickersService } from './stickers.service';

export const DEMO_STICKER_REFUSAL = {
  statusCode: 403,
  code: 'demo_account',
  message: 'The demo account is shared by every visitor, so its stickers and captions stay in the browser. Sign up for your own account to keep them.',
};

// app.module.ts lists this before QuestsController, so no GET /quests/:id added there can take
// /quests/check-ins (cors-routes.spec.ts checks it).
@Controller('quests')
@UseGuards(ClerkAuthGuard, UserLimitGuard)
@SkipThrottle(OPT_IN_WINDOWS)
export class StickersController {
  constructor(private readonly stickers: StickersService) {}

  // GET /quests/check-ins[?month=2026-12]: one New York month, the current one by default.
  @Get('check-ins')
  @Header('Cache-Control', 'no-store')
  month(@CurrentUser() user: AuthUser, @Query('month') month?: unknown) {
    if (month !== undefined && !(typeof month === 'string' && /^[12]\d{3}-(0[1-9]|1[0-2])$/.test(month))) {
      throw new BadRequestException('month must be YYYY-MM');
    }
    return this.stickers.month(user.id, month);
  }

  // PUT /quests/:id/sticker { type?, caption?, position? }: what the user keeps from a visit.
  // The check-in never waits for this, and its failure changes nothing about the visit.
  @Put(':id/sticker')
  @SkipThrottle({ [USER_WINDOWS.hour]: false })
  @Throttle({
    [USER_WINDOWS.minute]: { limit: LIMITS.stickerSave.minute },
    [USER_WINDOWS.hour]: { limit: LIMITS.stickerSave.hour },
  })
  save(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: unknown) {
    if (isDemoUser(user.clerkId)) throw new ForbiddenException(DEMO_STICKER_REFUSAL);
    if (!/^\d{1,18}$/.test(id)) throw new BadRequestException('bad quest id');
    return this.stickers.save(user.id, id, parseStickerSave(body));
  }
}
