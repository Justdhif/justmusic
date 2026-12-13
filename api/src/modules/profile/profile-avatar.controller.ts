import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard.js';
import {
  avatarUploadUrlSchema,
  googleAvatarSchema,
  initialsAvatarSchema,
} from './profile-avatar.dto.js';
import { ProfileAvatarService } from './profile-avatar.service.js';

@Controller('profile/avatar')
@UseGuards(AuthGuard)
export class ProfileAvatarController {
  constructor(private readonly profileAvatarService: ProfileAvatarService) {}

  @Post('upload-url')
  createUploadUrl(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = avatarUploadUrlSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.profileAvatarService.createUploadUrl(
      req.authUser!.id,
      parsed.data,
    );
  }

  @Post('initials')
  createInitialsAvatar(
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    const parsed = initialsAvatarSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.profileAvatarService.createInitialsAvatar(
      req.authUser!.id,
      parsed.data.name,
    );
  }

  @Post('google')
  copyGoogleAvatar(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = googleAvatarSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.profileAvatarService.copyGoogleAvatar(
      req.authUser!.id,
      parsed.data.imageUrl,
    );
  }
}
