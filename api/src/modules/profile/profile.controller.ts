import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard.js';
import { completeProfileSchema } from './profile.dto.js';
import { ProfileService } from './profile.service.js';

@Controller('profile')
@UseGuards(AuthGuard)
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  getProfile(@Req() req: AuthenticatedRequest) {
    return this.profileService.getProfile(req.authUser!.id);
  }

  @Post()
  completeProfile(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = completeProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.profileService.completeProfile(req.authUser!.id, parsed.data);
  }
}
