import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '../../domain/errors.js';
import { and, asc, desc, eq, inArray, isNull, max, or } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { getOptionalDb, type Database } from '../../infrastructure/database/index.js';
import {
  playlists,
  pinnedPlaylists,
  playlistTracks,
  songs,
  songSources,
} from '../../infrastructure/database/schema.js';
import type { z } from 'zod';
import type {
  addPlaylistTrackSchema,
  createPlaylistSchema,
  importedPlaylistTrackSchema,
  playlistCoverUploadUrlSchema,
  updatePlaylistSchema,
} from '../validation/playlists.dto.js';
import { PlaylistCoverStorageService } from '../../infrastructure/storage/playlist-cover-storage.service.js';

export class PlaylistsService {
  constructor(private readonly coverStorage: PlaylistCoverStorageService) {}

  private requireDb(dbOverride?: Database): Database {
    const db = dbOverride ?? getOptionalDb();
    if (!db)
      throw new ServiceUnavailableException('Database is not configured');
    return db;
  }

  private getPinnedPlaylists(userId: string, db: Database) {
    return db
      .select({
        playlistId: pinnedPlaylists.playlistId,
        position: pinnedPlaylists.position,
      })
      .from(pinnedPlaylists)
      .where(eq(pinnedPlaylists.userId, userId))
      .orderBy(asc(pinnedPlaylists.position));
  }

  async list(userId: string, dbOverride?: Database) {
    const db = this.requireDb(dbOverride);
    const rows = await db
      .select()
      .from(playlists)
      .where(eq(playlists.userId, userId))
      .orderBy(desc(playlists.updatedAt));
    if (rows.length === 0) return [];

    const pinnedRows = await this.getPinnedPlaylists(userId, db);
    const pinPositionByPlaylistId = new Map(
      pinnedRows.map((row) => [row.playlistId, row.position]),
    );
    const trackRows = await db
      .select({
        playlistId: playlistTracks.playlistId,
        artworkUrl: songs.artworkUrl,
      })
      .from(playlistTracks)
      .innerJoin(songs, eq(playlistTracks.songId, songs.id))
      .where(
        inArray(
          playlistTracks.playlistId,
          rows.map((row) => row.id),
        ),
      )
      .orderBy(asc(playlistTracks.position), asc(playlistTracks.addedAt));
    const tracksByPlaylist = new Map<string, Array<string | null>>();
    for (const track of trackRows) {
      const artworks = tracksByPlaylist.get(track.playlistId) ?? [];
      artworks.push(track.artworkUrl);
      tracksByPlaylist.set(track.playlistId, artworks);
    }

    return rows.map((row) => {
      const artworks = tracksByPlaylist.get(row.id) ?? [];
      const pinPosition = pinPositionByPlaylistId.get(row.id);
      return {
        ...row,
        isPinned: pinPosition !== undefined,
        pinOrder: pinPosition ?? null,
        trackCount: artworks.length,
        artworkUrls: artworks.slice(0, 4),
      };
    });
  }

  async setPinned(
    userId: string,
    playlistId: string,
    pinned: boolean,
    dbOverride?: Database,
  ) {
    const db = this.requireDb(dbOverride);
    const [ownedPlaylist] = await db
      .select({ id: playlists.id })
      .from(playlists)
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)));
    if (!ownedPlaylist) throw new NotFoundException('Playlist not found');

    const existingPins = await this.getPinnedPlaylists(userId, db);
    const existingPin = existingPins.find(
      (pin) => pin.playlistId === playlistId,
    );
    if (!pinned) {
      if (existingPin) {
        await db
          .delete(pinnedPlaylists)
          .where(
            and(
              eq(pinnedPlaylists.userId, userId),
              eq(pinnedPlaylists.playlistId, playlistId),
            ),
          );
      }
      return { playlistId, isPinned: false, pinOrder: null };
    }
    if (existingPin) {
      return {
        playlistId,
        isPinned: true,
        pinOrder: existingPin.position,
      };
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const currentPins = await this.getPinnedPlaylists(userId, db);
      const existing = currentPins.find((pin) => pin.playlistId === playlistId);
      if (existing) {
        return {
          playlistId,
          isPinned: true,
          pinOrder: existing.position,
        };
      }
      if (currentPins.length >= 3) {
        throw new ConflictException('A maximum of 3 playlists can be pinned');
      }

      const occupiedPositions = new Set(currentPins.map((pin) => pin.position));
      const position = [0, 1, 2].find(
        (candidate) => !occupiedPositions.has(candidate),
      );
      if (position === undefined) {
        throw new ConflictException('A maximum of 3 playlists can be pinned');
      }

      await db
        .insert(pinnedPlaylists)
        .values({ userId, playlistId, position })
        .onConflictDoNothing();
    }

    const finalPins = await this.getPinnedPlaylists(userId, db);
    const finalPin = finalPins.find((pin) => pin.playlistId === playlistId);
    if (finalPin) {
      return {
        playlistId,
        isPinned: true,
        pinOrder: finalPin.position,
      };
    }
    throw new ConflictException(
      'Could not reserve a playlist pin slot; please try again',
    );
  }

  async get(userId: string, playlistId: string, dbOverride?: Database) {
    const db = this.requireDb(dbOverride);
    const [playlist] = await db
      .select()
      .from(playlists)
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)));
    if (!playlist) throw new NotFoundException('Playlist not found');

    const tracks = await db
      .select({
        id: songs.id,
        title: songs.title,
        artist: songs.artist,
        artworkUrl: songs.artworkUrl,
        durationSec: songs.durationSec,
        addedAt: playlistTracks.addedAt,
      })
      .from(playlistTracks)
      .innerJoin(songs, eq(playlistTracks.songId, songs.id))
      .where(eq(playlistTracks.playlistId, playlistId))
      .orderBy(asc(playlistTracks.position), asc(playlistTracks.addedAt));
    const sourceRows = tracks.length
      ? await db
          .select({
            songId: songSources.songId,
            provider: songSources.provider,
            externalId: songSources.externalId,
          })
          .from(songSources)
          .where(
            and(
              inArray(
                songSources.songId,
                tracks.map((track) => track.id),
              ),
              eq(songSources.provider, 'ytmusic'),
            ),
          )
          .orderBy(asc(songSources.createdAt))
      : [];
    const sourceBySongId = new Map<
      string,
      { provider: string; externalId: string }
    >();
    for (const source of sourceRows) {
      if (!sourceBySongId.has(source.songId)) {
        sourceBySongId.set(source.songId, {
          provider: source.provider,
          externalId: source.externalId,
        });
      }
    }

    const pinnedRows = await this.getPinnedPlaylists(userId, db);
    const pinPosition = pinnedRows.find(
      (pin) => pin.playlistId === playlistId,
    )?.position;

    return {
      ...playlist,
      isPinned: pinPosition !== undefined,
      pinOrder: pinPosition ?? null,
      tracks: tracks.map((track) => ({
        ...track,
        provider: sourceBySongId.get(track.id)?.provider ?? null,
        externalId: sourceBySongId.get(track.id)?.externalId ?? null,
      })),
    };
  }

  async create(
    userId: string,
    input: z.infer<typeof createPlaylistSchema>,
    dbOverride?: Database,
  ) {
    const db = this.requireDb(dbOverride);
    if (
      input.coverUrl &&
      !this.coverStorage.isOwnedImageUrl(userId, input.coverUrl)
    ) {
      throw new BadRequestException(
        'Playlist cover was not uploaded by this user',
      );
    }
    const [created] = await db
      .insert(playlists)
      .values({
        userId,
        name: input.name,
        description: input.description,
        coverUrl: input.coverUrl,
      })
      .returning();
    return created;
  }

  createCoverUploadUrl(
    userId: string,
    input: z.infer<typeof playlistCoverUploadUrlSchema>,
  ) {
    return this.coverStorage.createUploadUrl(userId, input);
  }

  async createImportedPlaylist(
    userId: string,
    input: {
      name: string;
      description?: string;
      coverUrl?: string | null;
      tracks: z.infer<typeof importedPlaylistTrackSchema>[];
    },
    dbOverride?: Database,
  ) {
    if (input.tracks.length === 0) {
      throw new BadRequestException(
        'The source playlist does not contain importable tracks',
      );
    }
    const db = this.requireDb(dbOverride);
    const [playlist] = await db
      .insert(playlists)
      .values({
        userId,
        name: input.name.slice(0, 120),
        description: input.description?.slice(0, 500),
        coverUrl: input.coverUrl ?? null,
      })
      .returning();

    const uniqueTracks = new Map(
      input.tracks.map((track) => [
        `${track.provider}:${track.externalId}`,
        track,
      ]),
    );
    const tracksByProvider = new Map<string, string[]>();
    for (const track of uniqueTracks.values()) {
      const externalIds = tracksByProvider.get(track.provider) ?? [];
      externalIds.push(track.externalId);
      tracksByProvider.set(track.provider, externalIds);
    }
    const sourceFilters = Array.from(
      tracksByProvider,
      ([provider, externalIds]) =>
        and(
          eq(songSources.provider, provider),
          inArray(songSources.externalId, externalIds),
        ),
    );
    const existingSources = await db
      .select({
        provider: songSources.provider,
        externalId: songSources.externalId,
        songId: songSources.songId,
      })
      .from(songSources)
      .where(or(...sourceFilters));
    const songIdsBySource = new Map(
      existingSources.map((source) => [
        `${source.provider}:${source.externalId}`,
        source.songId,
      ]),
    );
    const missingTracks = Array.from(uniqueTracks.values()).filter(
      (track) => !songIdsBySource.has(`${track.provider}:${track.externalId}`),
    );

    if (missingTracks.length > 0) {
      const newSongIds = new Map(
        missingTracks.map((track) => [
          `${track.provider}:${track.externalId}`,
          randomUUID(),
        ]),
      );
      await db.insert(songs).values(
        missingTracks.map((track) => ({
          id: newSongIds.get(`${track.provider}:${track.externalId}`)!,
          title: track.title,
          artist: track.artist,
          durationSec: track.durationSec,
          artworkUrl: track.artworkUrl,
        })),
      );
      await db
        .insert(songSources)
        .values(
          missingTracks.map((track) => ({
            songId: newSongIds.get(`${track.provider}:${track.externalId}`)!,
            provider: track.provider,
            externalId: track.externalId,
            playable: track.provider === 'ytmusic',
          })),
        )
        .onConflictDoNothing();
    }

    const allSources = await db
      .select({
        provider: songSources.provider,
        externalId: songSources.externalId,
        songId: songSources.songId,
      })
      .from(songSources)
      .where(or(...sourceFilters));
    for (const source of allSources) {
      songIdsBySource.set(
        `${source.provider}:${source.externalId}`,
        source.songId,
      );
    }

    await db.insert(playlistTracks).values(
      input.tracks.map((track, position) => {
        const songId = songIdsBySource.get(
          `${track.provider}:${track.externalId}`,
        );
        if (!songId) {
          throw new ServiceUnavailableException(
            'Could not resolve an imported playlist track',
          );
        }
        return { playlistId: playlist.id, songId, position };
      }),
    );

    return { ...playlist, importedCount: input.tracks.length };
  }

  async update(
    userId: string,
    playlistId: string,
    input: z.infer<typeof updatePlaylistSchema>,
    dbOverride?: Database,
  ) {
    const db = this.requireDb(dbOverride);
    const [current] = await db
      .select({ coverUrl: playlists.coverUrl })
      .from(playlists)
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)));
    if (!current) throw new NotFoundException('Playlist not found');

    if (
      input.coverUrl &&
      input.coverUrl !== current.coverUrl &&
      !this.coverStorage.isOwnedImageUrl(userId, input.coverUrl)
    ) {
      throw new BadRequestException(
        'Playlist cover was not uploaded by this user',
      );
    }

    const [updated] = await db
      .update(playlists)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)))
      .returning();
    if (!updated) throw new NotFoundException('Playlist not found');
    if (current.coverUrl && current.coverUrl !== updated.coverUrl) {
      await this.coverStorage.deleteOwnedImage(userId, current.coverUrl);
    }
    return updated;
  }

  async remove(userId: string, playlistId: string, dbOverride?: Database) {
    const db = this.requireDb(dbOverride);
    const [deleted] = await db
      .delete(playlists)
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)))
      .returning({ id: playlists.id, coverUrl: playlists.coverUrl });
    if (!deleted) throw new NotFoundException('Playlist not found');
    if (deleted.coverUrl) {
      await this.coverStorage.deleteOwnedImage(userId, deleted.coverUrl);
    }
    return { deleted: true, id: deleted.id };
  }

  async deleteUploadedCover(userId: string, imageUrl: string) {
    if (!this.coverStorage.isOwnedImageUrl(userId, imageUrl)) {
      throw new BadRequestException(
        'Playlist cover was not uploaded by this user',
      );
    }
    await this.coverStorage.deleteOwnedImage(userId, imageUrl);
    return { deleted: true };
  }

  async addTrack(
    userId: string,
    playlistId: string,
    input: z.infer<typeof addPlaylistTrackSchema>,
    dbOverride?: Database,
  ) {
    const db = this.requireDb(dbOverride);
    const [owned] = await db
      .select({ id: playlists.id })
      .from(playlists)
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)));
    if (!owned) throw new NotFoundException('Playlist not found');

    const [existingSource] = await db
      .select({ songId: songSources.songId })
      .from(songSources)
      .where(
        and(
          eq(songSources.provider, input.provider),
          eq(songSources.externalId, input.externalId),
        ),
      );

    let songId = existingSource?.songId;
    if (!songId) {
      const [createdSong] = await db
        .insert(songs)
        .values({
          title: input.title,
          artist: input.artist,
          durationSec: input.durationSec,
          artworkUrl: input.artworkUrl,
        })
        .returning({ id: songs.id });
      songId = createdSong.id;

      await db
        .insert(songSources)
        .values({
          songId,
          provider: input.provider,
          externalId: input.externalId,
          playable: input.provider === 'ytmusic' || input.provider === 'jamendo',
        })
        .onConflictDoNothing();
    } else {
      await db
        .update(songs)
        .set({ artist: input.artist })
        .where(and(eq(songs.id, songId), isNull(songs.artist)));
    }

    const [existingEntry] = await db
      .select()
      .from(playlistTracks)
      .where(
        and(
          eq(playlistTracks.playlistId, playlistId),
          eq(playlistTracks.songId, songId),
        ),
      );
    if (existingEntry) return existingEntry;

    const [lastPosition] = await db
      .select({ position: max(playlistTracks.position) })
      .from(playlistTracks)
      .where(eq(playlistTracks.playlistId, playlistId));

    const [entry] = await db
      .insert(playlistTracks)
      .values({
        playlistId,
        songId,
        position: (lastPosition?.position ?? -1) + 1,
      })
      .returning();

    return entry;
  }

  async removeTrack(
    userId: string,
    playlistId: string,
    songId: string,
    dbOverride?: Database,
  ) {
    const db = this.requireDb(dbOverride);
    const [owned] = await db
      .select({ id: playlists.id })
      .from(playlists)
      .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)));
    if (!owned) throw new NotFoundException('Playlist not found');

    await db
      .delete(playlistTracks)
      .where(
        and(
          eq(playlistTracks.playlistId, playlistId),
          eq(playlistTracks.songId, songId),
        ),
      );

    return { deleted: true };
  }
}
