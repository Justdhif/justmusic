import {
  NotFoundException,
  ServiceUnavailableException,
} from '../../domain/errors.js';
import { and, desc, eq } from 'drizzle-orm';
import { getOptionalDb, type Database } from '../../infrastructure/database/index.js';
import {
  likedSongs,
  listeningHistory,
  savedAlbums,
  savedArtists,
  songs,
  songSources,
} from '../../infrastructure/database/schema.js';
import type {
  RecordPlaybackInput,
  TrackRefInput,
} from '../validation/library.dto.js';

export class LibraryService {
  private requireDb(dbOverride?: Database): Database {
    const db = dbOverride ?? getOptionalDb();
    if (!db) throw new ServiceUnavailableException('Database is not configured');
    return db;
  }

  private async ensureSongId(db: Database, input: TrackRefInput): Promise<string> {
    const [existing] = await db
      .select({ songId: songSources.songId })
      .from(songSources)
      .where(
        and(
          eq(songSources.provider, input.provider),
          eq(songSources.externalId, input.externalId),
        ),
      );
    if (existing) {
      await db
        .update(songs)
        .set({
          title: input.title,
          artist: input.artist,
          durationSec: input.durationSec,
          artworkUrl: input.artworkUrl,
        })
        .where(eq(songs.id, existing.songId));
      return existing.songId;
    }

    const [created] = await db
      .insert(songs)
      .values({
        title: input.title,
        artist: input.artist,
        durationSec: input.durationSec,
        artworkUrl: input.artworkUrl,
      })
      .returning({ id: songs.id });

    await db
      .insert(songSources)
      .values({
        songId: created.id,
        provider: input.provider,
        externalId: input.externalId,
        playable: input.provider === 'jamendo',
      })
      .onConflictDoNothing();

    return created.id;
  }

  async getLibrary(userId: string, dbOverride?: Database) {
    const db = this.requireDb(dbOverride);
    const [likes, albums, artists] = await Promise.all([
      db
        .select({
          songId: songs.id,
          title: songs.title,
          artist: songs.artist,
          durationSec: songs.durationSec,
          artworkUrl: songs.artworkUrl,
          provider: songSources.provider,
          externalId: songSources.externalId,
          likedAt: likedSongs.likedAt,
        })
        .from(likedSongs)
        .innerJoin(songs, eq(likedSongs.songId, songs.id))
        .leftJoin(songSources, eq(songSources.songId, songs.id))
        .where(eq(likedSongs.userId, userId))
        .orderBy(desc(likedSongs.likedAt)),
      db.select().from(savedAlbums).where(eq(savedAlbums.userId, userId)),
      db.select().from(savedArtists).where(eq(savedArtists.userId, userId)),
    ]);

    return { likedSongs: likes, savedAlbums: albums, savedArtists: artists };
  }

  async likeTrack(userId: string, input: TrackRefInput, dbOverride?: Database) {
    const db = this.requireDb(dbOverride);
    const songId = await this.ensureSongId(db, input);
    await db.insert(likedSongs).values({ userId, songId }).onConflictDoNothing();
    return { liked: true, songId };
  }

  async unlikeTrack(userId: string, songId: string, dbOverride?: Database) {
    const db = this.requireDb(dbOverride);
    await db
      .delete(likedSongs)
      .where(and(eq(likedSongs.userId, userId), eq(likedSongs.songId, songId)));
    return { liked: false, songId };
  }

  async getHistory(userId: string, dbOverride?: Database) {
    const db = this.requireDb(dbOverride);
    return db
      .select({
        id: listeningHistory.id,
        songId: songs.id,
        title: songs.title,
        durationSec: songs.durationSec,
        artworkUrl: songs.artworkUrl,
        provider: songSources.provider,
        externalId: songSources.externalId,
        playedAt: listeningHistory.playedAt,
        positionSec: listeningHistory.positionSec,
        artist: songs.artist,
      })
      .from(listeningHistory)
      .innerJoin(songs, eq(listeningHistory.songId, songs.id))
      .leftJoin(songSources, eq(songSources.songId, songs.id))
      .where(eq(listeningHistory.userId, userId))
      .orderBy(desc(listeningHistory.playedAt))
      .limit(50);
  }

  async recordPlayback(
    userId: string,
    input: RecordPlaybackInput,
    dbOverride?: Database,
  ) {
    const db = this.requireDb(dbOverride);
    const songId = await this.ensureSongId(db, input);
    const [entry] = await db
      .insert(listeningHistory)
      .values({
        userId,
        songId,
        positionSec: input.positionSec ?? 0,
      })
      .returning();
    return entry;
  }

  async updatePlaybackProgress(
    userId: string,
    historyId: string,
    positionSec: number,
    dbOverride?: Database,
  ) {
    const db = this.requireDb(dbOverride);
    const [entry] = await db
      .update(listeningHistory)
      .set({ positionSec })
      .where(
        and(
          eq(listeningHistory.id, historyId),
          eq(listeningHistory.userId, userId),
        ),
      )
      .returning({ id: listeningHistory.id });
    if (!entry) throw new NotFoundException('Listening history entry not found');
    return { historyId: entry.id, positionSec };
  }

  async clearHistory(userId: string, dbOverride?: Database) {
    const db = this.requireDb(dbOverride);
    await db.delete(listeningHistory).where(eq(listeningHistory.userId, userId));
    return { cleared: true };
  }
}
