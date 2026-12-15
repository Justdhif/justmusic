import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// Note: Identity tables (user, session, account, verification) are managed by
// Neon Auth in the `neon_auth` schema. Application tables reference `user_id` (text).

// User Preferences
export const userSettings = pgTable('user_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull().unique(),
  theme: text('theme').default('dark').notNull(),
  language: text('language').default('en').notNull(),
  audioQuality: text('audio_quality').default('standard').notNull(),
  crossfadeSec: integer('crossfade_sec').default(0).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// Canonical Music Metadata
export const artists = pgTable(
  'artists',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    imageUrl: text('image_url'),
    provider: text('provider').notNull(),
    externalId: text('external_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('artists_provider_external_idx').on(t.provider, t.externalId),
    index('artists_name_idx').on(t.name),
  ],
);

export const albums = pgTable(
  'albums',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    artworkUrl: text('artwork_url'),
    releaseDate: text('release_date'),
    provider: text('provider').notNull(),
    externalId: text('external_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('albums_provider_external_idx').on(t.provider, t.externalId),
    index('albums_title_idx').on(t.title),
  ],
);

export const songs = pgTable(
  'songs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    artist: text('artist'),
    durationSec: integer('duration_sec'),
    artworkUrl: text('artwork_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('songs_title_idx').on(t.title)],
);

// External provider references (stores license & attribution; never stores permanent signed media URLs)
export const songSources = pgTable(
  'song_sources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    songId: uuid('song_id')
      .notNull()
      .references(() => songs.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    externalId: text('external_id').notNull(),
    playable: boolean('playable').default(false).notNull(),
    license: text('license'),
    attribution: text('attribution'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('song_sources_provider_external_idx').on(t.provider, t.externalId),
    index('song_sources_song_id_idx').on(t.songId),
  ],
);

export const songArtists = pgTable(
  'song_artists',
  {
    songId: uuid('song_id')
      .notNull()
      .references(() => songs.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.songId, t.artistId] })],
);

export const albumArtists = pgTable(
  'album_artists',
  {
    albumId: uuid('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.albumId, t.artistId] })],
);

export const albumTracks = pgTable(
  'album_tracks',
  {
    albumId: uuid('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    songId: uuid('song_id')
      .notNull()
      .references(() => songs.id, { onDelete: 'cascade' }),
    trackNumber: integer('track_number').default(1).notNull(),
  },
  (t) => [primaryKey({ columns: [t.albumId, t.songId] })],
);

// Playlists & Personal Library
export const playlists = pgTable(
  'playlists',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    coverUrl: text('cover_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('playlists_user_id_idx').on(t.userId)],
);

export const playlistTracks = pgTable(
  'playlist_tracks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    playlistId: uuid('playlist_id')
      .notNull()
      .references(() => playlists.id, { onDelete: 'cascade' }),
    songId: uuid('song_id')
      .notNull()
      .references(() => songs.id, { onDelete: 'cascade' }),
    position: integer('position').default(0).notNull(),
    addedAt: timestamp('added_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('playlist_tracks_playlist_idx').on(t.playlistId, t.position)],
);

export const pinnedPlaylists = pgTable(
  'pinned_playlists',
  {
    userId: text('user_id').notNull(),
    playlistId: uuid('playlist_id')
      .notNull()
      .references(() => playlists.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    pinnedAt: timestamp('pinned_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.playlistId] }),
    uniqueIndex('pinned_playlists_user_position_idx').on(t.userId, t.position),
    check(
      'pinned_playlists_position_check',
      sql`${t.position} >= 0 AND ${t.position} <= 2`,
    ),
  ],
);

export const likedSongs = pgTable(
  'liked_songs',
  {
    userId: text('user_id').notNull(),
    songId: uuid('song_id')
      .notNull()
      .references(() => songs.id, { onDelete: 'cascade' }),
    likedAt: timestamp('liked_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.songId] })],
);

export const savedAlbums = pgTable(
  'saved_albums',
  {
    userId: text('user_id').notNull(),
    albumId: uuid('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    savedAt: timestamp('saved_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.albumId] })],
);

export const savedArtists = pgTable(
  'saved_artists',
  {
    userId: text('user_id').notNull(),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    savedAt: timestamp('saved_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.artistId] })],
);

export const listeningHistory = pgTable(
  'listening_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull(),
    songId: uuid('song_id')
      .notNull()
      .references(() => songs.id, { onDelete: 'cascade' }),
    positionSec: integer('position_sec').default(0).notNull(),
    playedAt: timestamp('played_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('listening_history_user_played_idx').on(t.userId, t.playedAt)],
);

export const userProfiles = pgTable(
  'user_profiles',
  {
    userId: text('user_id').primaryKey(),
    username: text('username').notNull(),
    displayName: text('display_name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('user_profiles_username_unique_idx').on(t.username),
    check(
      'user_profiles_username_format_check',
      sql`${t.username} ~ '^[a-z0-9_]{3,20}$'`,
    ),
  ],
);

