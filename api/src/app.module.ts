import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { RateLimitGuard } from './common/rate-limit.guard.js';
import { LibraryController } from './modules/library/library.controller.js';
import { LibraryService } from './modules/library/library.service.js';
import { MusicController } from './modules/music/music.controller.js';
import { MusicService } from './modules/music/music.service.js';
import { PlaylistsController } from './modules/playlists/playlists.controller.js';
import { PlaylistsService } from './modules/playlists/playlists.service.js';
import { PlaylistCoverStorageService } from './modules/playlists/playlist-cover-storage.service.js';
import { PlaylistImportService } from './modules/playlists/playlist-import.service.js';
import { ProfileAvatarController } from './modules/profile/profile-avatar.controller.js';
import { ProfileAvatarService } from './modules/profile/profile-avatar.service.js';
import { ProfileController } from './modules/profile/profile.controller.js';
import { ProfileService } from './modules/profile/profile.service.js';
import { YTMusicProvider } from './providers/ytmusic.provider.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'api',
    }),
  ],
  controllers: [
    AppController,
    MusicController,
    PlaylistsController,
    LibraryController,
    ProfileController,
    ProfileAvatarController,
  ],
  providers: [
    AppService,
    YTMusicProvider,
    MusicService,
    PlaylistsService,
    PlaylistCoverStorageService,
    PlaylistImportService,
    LibraryService,
    ProfileService,
    ProfileAvatarService,
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
})
export class AppModule {}
