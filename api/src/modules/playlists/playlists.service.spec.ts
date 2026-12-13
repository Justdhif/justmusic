import { ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  createPlaylistSchema,
  importedPlaylistTrackSchema,
  playlistCoverUploadUrlSchema,
  saveImportedPlaylistSchema,
  setPlaylistPinSchema,
} from './playlists.dto.js';
import { PlaylistsService } from './playlists.service.js';
import { PlaylistCoverStorageService } from './playlist-cover-storage.service.js';

describe('PlaylistsService & DTO', () => {
  it('validates playlist creation payload', () => {
    expect(createPlaylistSchema.safeParse({ name: 'Road Trip' }).success).toBe(
      true,
    );
    expect(createPlaylistSchema.safeParse({ name: '' }).success).toBe(false);
  });

  it('validates playlist pin updates', () => {
    expect(setPlaylistPinSchema.safeParse({ pinned: true }).success).toBe(true);
    expect(setPlaylistPinSchema.safeParse({ pinned: 'true' }).success).toBe(
      false,
    );
  });

  it('only accepts playable YouTube Music tracks for playlist imports', () => {
    const validTrack = {
      title: 'Song',
      artist: 'Artist',
      provider: 'ytmusic',
      externalId: 'video-1',
    };
    expect(importedPlaylistTrackSchema.safeParse(validTrack).success).toBe(
      true,
    );
    expect(
      importedPlaylistTrackSchema.safeParse({
        ...validTrack,
        provider: 'spotify',
      }).success,
    ).toBe(false);
    expect(
      saveImportedPlaylistSchema.safeParse({
        name: 'Imported',
        tracks: [validTrack],
      }).success,
    ).toBe(true);
    expect(
      saveImportedPlaylistSchema.safeParse({
        name: 'Imported',
        tracks: [],
      }).success,
    ).toBe(false);
  });

  it('validates supported playlist cover uploads and size limits', () => {
    expect(
      playlistCoverUploadUrlSchema.safeParse({
        contentType: 'image/webp',
        fileSize: 1024,
      }).success,
    ).toBe(true);
    expect(
      playlistCoverUploadUrlSchema.safeParse({
        contentType: 'image/svg+xml',
        fileSize: 1024,
      }).success,
    ).toBe(false);
    expect(
      playlistCoverUploadUrlSchema.safeParse({
        contentType: 'image/png',
        fileSize: 5 * 1024 * 1024 + 1,
      }).success,
    ).toBe(false);
  });

  it('creates playlist for user in DB', async () => {
    const returning = vi
      .fn()
      .mockResolvedValue([{ id: 'pl-1', name: 'Chill' }]);
    const values = vi.fn().mockReturnValue({ returning });
    const fakeDb = { insert: vi.fn().mockReturnValue({ values }) };

    const service = new PlaylistsService(new PlaylistCoverStorageService());
    const res = await service.create(
      'user-1',
      { name: 'Chill' },
      fakeDb as never,
    );
    expect(res).toEqual({ id: 'pl-1', name: 'Chill' });
  });

  it('does not add the same song to a playlist twice', async () => {
    const makeSelect = (rows: unknown[]) => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(rows),
      }),
    });
    const existingEntry = {
      id: 'entry-1',
      playlistId: 'pl-1',
      songId: 'song-1',
      position: 0,
    };
    const fakeDb = {
      select: vi
        .fn()
        .mockReturnValueOnce(makeSelect([{ id: 'pl-1' }]))
        .mockReturnValueOnce(makeSelect([{ songId: 'song-1' }]))
        .mockReturnValueOnce(makeSelect([existingEntry])),
      insert: vi.fn(),
    };
    const service = new PlaylistsService(new PlaylistCoverStorageService());

    await expect(
      service.addTrack(
        'user-1',
        'pl-1',
        {
          trackId: 'ytmusic:video-1',
          title: 'Song',
          artist: 'Artist',
          provider: 'ytmusic',
          externalId: 'video-1',
        },
        fakeDb as never,
      ),
    ).resolves.toEqual(existingEntry);
    expect(fakeDb.insert).not.toHaveBeenCalled();
  });

  it('returns pin state and provider IDs with playlist tracks', async () => {
    const playlist = { id: 'pl-1', userId: 'user-1', name: 'Mix' };
    const track = {
      id: 'song-1',
      title: 'Song',
      artworkUrl: null,
      durationSec: 180,
      addedAt: new Date('2026-01-01T00:00:00.000Z'),
    };
    const makePlaylistQuery = () => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([playlist]),
      }),
    });
    const makeTracksQuery = () => ({
      from: vi.fn().mockReturnValue({
        innerJoin: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue([track]),
          }),
        }),
      }),
    });
    const makeOrderedQuery = (rows: unknown[]) => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockResolvedValue(rows),
        }),
      }),
    });
    const fakeDb = {
      select: vi
        .fn()
        .mockReturnValueOnce(makePlaylistQuery())
        .mockReturnValueOnce(makeTracksQuery())
        .mockReturnValueOnce(
          makeOrderedQuery([
            { songId: 'song-1', provider: 'ytmusic', externalId: 'video-1' },
          ]),
        )
        .mockReturnValueOnce(
          makeOrderedQuery([{ playlistId: 'pl-1', position: 1 }]),
        ),
    };
    const service = new PlaylistsService(new PlaylistCoverStorageService());

    await expect(
      service.get('user-1', 'pl-1', fakeDb as never),
    ).resolves.toEqual({
      ...playlist,
      isPinned: true,
      pinOrder: 1,
      tracks: [{ ...track, provider: 'ytmusic', externalId: 'video-1' }],
    });
  });

  it('rejects pinning a fourth playlist for the same user', async () => {
    const makeOwnedPlaylistQuery = () => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([{ id: 'pl-4' }]),
      }),
    });
    const makePinnedPlaylistQuery = () => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockResolvedValue([
            { playlistId: 'pl-1', position: 0 },
            { playlistId: 'pl-2', position: 1 },
            { playlistId: 'pl-3', position: 2 },
          ]),
        }),
      }),
    });
    const fakeDb = {
      select: vi
        .fn()
        .mockReturnValueOnce(makeOwnedPlaylistQuery())
        .mockReturnValueOnce(makePinnedPlaylistQuery())
        .mockReturnValueOnce(makePinnedPlaylistQuery()),
      insert: vi.fn(),
    };

    const service = new PlaylistsService(new PlaylistCoverStorageService());
    await expect(
      service.setPinned('user-1', 'pl-4', true, fakeDb as never),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fakeDb.insert).not.toHaveBeenCalled();
  });

  it('deletes the previous uploaded cover after switching to generated artwork', async () => {
    const oldCoverUrl = 'https://storage.example/playlist-covers/old.png';
    const coverStorage = new PlaylistCoverStorageService();
    const deleteOwnedImage = vi
      .spyOn(coverStorage, 'deleteOwnedImage')
      .mockResolvedValue();

    const currentQuery = {
      where: vi.fn().mockResolvedValue([{ coverUrl: oldCoverUrl }]),
    };
    const currentSelect = {
      from: vi.fn().mockReturnValue(currentQuery),
    };
    const updateReturning = vi
      .fn()
      .mockResolvedValue([{ id: 'pl-1', coverUrl: null }]);
    const updateWhere = vi.fn().mockReturnValue({ returning: updateReturning });
    const updateSet = vi.fn().mockReturnValue({ where: updateWhere });
    const fakeDb = {
      select: vi.fn().mockReturnValue(currentSelect),
      update: vi.fn().mockReturnValue({ set: updateSet }),
    };

    const service = new PlaylistsService(coverStorage);
    await service.update('user-1', 'pl-1', { coverUrl: null }, fakeDb as never);

    expect(deleteOwnedImage).toHaveBeenCalledWith('user-1', oldCoverUrl);
  });
});
