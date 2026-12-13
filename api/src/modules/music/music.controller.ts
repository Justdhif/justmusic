import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { MusicService, type SearchCategory } from './music.service.js';

@Controller()
@UseGuards(AuthGuard)
export class MusicController {
  constructor(private readonly musicService: MusicService) {}

  @Get('home')
  getHome() {
    return this.musicService.getHome();
  }

  @Get('search')
  search(
    @Query('q') q = '',
    @Query('category') category: SearchCategory = 'all',
  ) {
    return this.musicService.search(q, category);
  }

  @Get('tracks/:id')
  getTrack(@Param('id') id: string) {
    return this.musicService.getTrack(id);
  }

  @Get('tracks/:id/lyrics')
  getLyrics(@Param('id') id: string) {
    return this.musicService.getLyrics(id);
  }

  @Get('artists/:id')
  getArtist(@Param('id') id: string) {
    return this.musicService.getArtist(id);
  }

  @Get('albums/:id')
  getAlbum(@Param('id') id: string) {
    return this.musicService.getAlbum(id);
  }

  @Get('sources/:trackId')
  getSources(@Param('trackId') trackId: string) {
    return this.musicService.getSources(trackId);
  }
}
