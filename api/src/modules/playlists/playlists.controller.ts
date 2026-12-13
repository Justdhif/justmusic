import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard.js';
import {
  addPlaylistTrackSchema,
  createPlaylistSchema,
  deletePlaylistCoverSchema,
  importPlaylistSchema,
  playlistCoverUploadUrlSchema,
  saveImportedPlaylistSchema,
  setPlaylistPinSchema,
  updatePlaylistSchema,
} from './playlists.dto.js';
import { PlaylistsService } from './playlists.service.js';
import { PlaylistImportService } from './playlist-import.service.js';

@Controller('playlists')
@UseGuards(AuthGuard)
export class PlaylistsController {
  constructor(
    private readonly playlistsService: PlaylistsService,
    private readonly playlistImportService: PlaylistImportService,
  ) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.playlistsService.list(req.authUser!.id);
  }

  @Get(':id')
  get(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.playlistsService.get(req.authUser!.id, id);
  }

  @Post('cover/upload-url')
  createCoverUploadUrl(
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    const parsed = playlistCoverUploadUrlSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.playlistsService.createCoverUploadUrl(
      req.authUser!.id,
      parsed.data,
    );
  }

  @Delete('cover')
  deleteUploadedCover(
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    const parsed = deletePlaylistCoverSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.playlistsService.deleteUploadedCover(
      req.authUser!.id,
      parsed.data.imageUrl,
    );
  }

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = createPlaylistSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.playlistsService.create(req.authUser!.id, parsed.data);
  }

  @Post('import/preview')
  previewPlaylist(@Body() body: unknown) {
    const parsed = importPlaylistSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.playlistImportService.previewPlaylist(parsed.data.url);
  }

  @Post('import')
  importPlaylist(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = saveImportedPlaylistSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.playlistImportService.savePlaylist(req.authUser!.id, parsed.data);
  }

  @Patch(':id')
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = updatePlaylistSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.playlistsService.update(req.authUser!.id, id, parsed.data);
  }

  @Patch(':id/pin')
  setPinned(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = setPlaylistPinSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.playlistsService.setPinned(
      req.authUser!.id,
      id,
      parsed.data.pinned,
    );
  }

  @Delete(':id')
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.playlistsService.remove(req.authUser!.id, id);
  }

  @Post(':id/tracks')
  addTrack(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = addPlaylistTrackSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.playlistsService.addTrack(req.authUser!.id, id, parsed.data);
  }

  @Delete(':id/tracks/:trackId')
  removeTrack(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('trackId') trackId: string,
  ) {
    return this.playlistsService.removeTrack(req.authUser!.id, id, trackId);
  }
}
