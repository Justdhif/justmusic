import { LibraryService } from './application/services/library.service.js';
import { MusicService } from './application/services/music.service.js';
import { PlaylistImportService } from './application/services/playlist-import.service.js';
import { PlaylistsService } from './application/services/playlists.service.js';
import { ProfileService } from './application/services/profile.service.js';
import { PlaylistCoverStorageService } from './infrastructure/storage/playlist-cover-storage.service.js';
import { ProfileAvatarService } from './infrastructure/storage/profile-avatar.service.js';
import { YTMusicProvider } from './infrastructure/providers/ytmusic.provider.js';

const ytmusic = new YTMusicProvider();
const playlistCoverStorage = new PlaylistCoverStorageService();
const playlists = new PlaylistsService(playlistCoverStorage);

export const services = {
  music: new MusicService(ytmusic),
  library: new LibraryService(),
  playlists,
  playlistImport: new PlaylistImportService(ytmusic, playlists),
  profile: new ProfileService(),
  profileAvatar: new ProfileAvatarService(),
};
