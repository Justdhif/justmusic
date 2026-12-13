import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard.js';
import { trackRefSchema } from './library.dto.js';
import { LibraryService } from './library.service.js';

@Controller()
@UseGuards(AuthGuard)
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  @Get('library')
  getLibrary(@Req() req: AuthenticatedRequest) {
    return this.libraryService.getLibrary(req.authUser!.id);
  }

  @Post('library/likes')
  likeTrack(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = trackRefSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.libraryService.likeTrack(req.authUser!.id, parsed.data);
  }

  @Delete('library/likes/:id')
  unlikeTrack(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.libraryService.unlikeTrack(req.authUser!.id, id);
  }

  @Get('history')
  getHistory(@Req() req: AuthenticatedRequest) {
    return this.libraryService.getHistory(req.authUser!.id);
  }

  @Post('history')
  recordPlayback(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = trackRefSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.libraryService.recordPlayback(req.authUser!.id, parsed.data);
  }

  @Delete('history')
  clearHistory(@Req() req: AuthenticatedRequest) {
    return this.libraryService.clearHistory(req.authUser!.id);
  }
}
