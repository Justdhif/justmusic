import { getAuthHeaders } from "@/lib/auth-client";
import type { TrackSummary } from "@/types/music";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

export interface PlaylistItem {
  id: string;
  name: string;
  description?: string | null;
  coverUrl?: string | null;
  isPinned?: boolean;
  pinOrder?: number | null;
  trackCount: number;
  artworkUrls?: Array<string | null>;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlaylistTrackItem {
  id: string;
  title: string;
  artworkUrl?: string | null;
  durationSec?: number | null;
  addedAt: string;
  provider?: string | null;
  externalId?: string | null;
}

export interface PlaylistDetail extends PlaylistItem {
  tracks: PlaylistTrackItem[];
}

export interface PlaylistImportPreviewTrack {
  sourceTitle: string;
  sourceArtist: string;
  sourceArtworkUrl?: string;
  matchedTrack: TrackSummary | null;
}

export interface PlaylistImportPreview {
  sourceProvider: "ytmusic" | "spotify";
  name: string;
  description?: string;
  coverUrl?: string;
  tracks: PlaylistImportPreviewTrack[];
}

export interface ImportedPlaylistTrackInput {
  title: string;
  artist: string;
  durationSec?: number;
  artworkUrl?: string;
  provider: "ytmusic";
  externalId: string;
}

interface PlaylistCoverUploadResponse {
  uploadUrl: string;
  imageUrl: string;
}

export interface LibraryTrackItem {
  id: string;
  title: string;
  artist?: string;
  provider?: string | null;
  externalId?: string | null;
  durationSec?: number | null;
  timestamp: string;
}

async function apiReq<T>(path: string, init?: RequestInit): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message =
      typeof body?.message === "string"
        ? body.message
        : Array.isArray(body?.message)
          ? body.message.join(", ")
          : `API error (${res.status})`;
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const libraryClient = {
  async getPlaylists(): Promise<PlaylistItem[]> {
    return apiReq<PlaylistItem[]>("/playlists");
  },

  getPlaylist(id: string) {
    return apiReq<PlaylistDetail>(`/playlists/${encodeURIComponent(id)}`);
  },

  createPlaylist(input: {
    name: string;
    description: string;
    coverUrl: string | null;
  }) {
    return apiReq<PlaylistItem>("/playlists", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  previewPlaylistImport(url: string) {
    return apiReq<PlaylistImportPreview>("/playlists/import/preview", {
      method: "POST",
      body: JSON.stringify({ url }),
    });
  },

  saveImportedPlaylist(input: {
    name: string;
    description?: string;
    coverUrl: string | null;
    tracks: ImportedPlaylistTrackInput[];
  }) {
    return apiReq<{ id: string; name: string; importedCount: number }>(
      "/playlists/import",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  },

  updatePlaylist(
    id: string,
    input: { name: string; description: string; coverUrl: string | null },
  ) {
    return apiReq<PlaylistItem>(`/playlists/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  setPlaylistPinned(id: string, pinned: boolean) {
    return apiReq<{
      playlistId: string;
      isPinned: boolean;
      pinOrder: number | null;
    }>(`/playlists/${encodeURIComponent(id)}/pin`, {
      method: "PATCH",
      body: JSON.stringify({ pinned }),
    });
  },

  deletePlaylist(id: string) {
    return apiReq(`/playlists/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  addTrackToPlaylist(playlistId: string, track: TrackSummary) {
    return apiReq(`/playlists/${encodeURIComponent(playlistId)}/tracks`, {
      method: "POST",
      body: JSON.stringify({
        trackId: track.id,
        title: track.title,
        artist: track.artist,
        durationSec: track.durationSec,
        artworkUrl: track.artworkUrl,
        provider: track.provider,
        externalId: track.externalId,
      }),
    });
  },

  removeTrackFromPlaylist(playlistId: string, trackId: string) {
    return apiReq(
      `/playlists/${encodeURIComponent(playlistId)}/tracks/${encodeURIComponent(trackId)}`,
      { method: "DELETE" },
    );
  },

  async uploadPlaylistCover(file: File): Promise<string> {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("Pilih gambar PNG, JPEG, atau WEBP.");
    }
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      throw new Error("Ukuran gambar maksimal 5 MB.");
    }

    const upload = await apiReq<PlaylistCoverUploadResponse>(
      "/playlists/cover/upload-url",
      {
        method: "POST",
        body: JSON.stringify({ contentType: file.type, fileSize: file.size }),
      },
    );
    const response = await fetch(upload.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) {
      throw new Error("Gagal mengunggah thumbnail playlist.");
    }
    return upload.imageUrl;
  },

  deleteUploadedPlaylistCover(imageUrl: string) {
    return apiReq("/playlists/cover", {
      method: "DELETE",
      body: JSON.stringify({ imageUrl }),
    });
  },

  async getLikedSongs(): Promise<LibraryTrackItem[]> {
    const data = await apiReq<{
      likedSongs: Array<{
        songId: string;
        title: string;
        provider: string | null;
        externalId: string | null;
        durationSec: number | null;
        likedAt: string;
      }>;
    }>("/library");
    return data.likedSongs.map((song) => ({
      id: song.songId,
      title: song.title,
      provider: song.provider,
      externalId: song.externalId,
      durationSec: song.durationSec,
      timestamp: song.likedAt,
    }));
  },

  async isTrackLiked(trackId: string): Promise<boolean> {
    const likes = await this.getLikedSongs();
    return likes.some(
      (like) => `${like.provider}:${like.externalId}` === trackId,
    );
  },

  async toggleLike(track: TrackSummary): Promise<boolean> {
    const likes = await this.getLikedSongs();
    const match = likes.find(
      (like) => `${like.provider}:${like.externalId}` === track.id,
    );
    if (match) {
      await apiReq(`/library/likes/${encodeURIComponent(match.id)}`, {
        method: "DELETE",
      });
      return false;
    }
    await apiReq("/library/likes", {
      method: "POST",
      body: JSON.stringify({
        title: track.title,
        durationSec: track.durationSec,
        artworkUrl: track.artworkUrl,
        provider: track.provider,
        externalId: track.externalId,
      }),
    });
    return true;
  },

  async getHistory(): Promise<LibraryTrackItem[]> {
    const rows = await apiReq<
      Array<{
        songId: string;
        title: string;
        provider: string | null;
        externalId: string | null;
        durationSec: number | null;
        playedAt: string;
      }>
    >("/history");
    return rows.map((row) => ({
      id: row.songId,
      title: row.title,
      provider: row.provider,
      externalId: row.externalId,
      durationSec: row.durationSec,
      timestamp: row.playedAt,
    }));
  },

  async recordPlayback(track: TrackSummary) {
    await apiReq("/history", {
      method: "POST",
      body: JSON.stringify({
        title: track.title,
        durationSec: track.durationSec,
        artworkUrl: track.artworkUrl,
        provider: track.provider,
        externalId: track.externalId,
      }),
    }).catch(() => {
      // Playback should continue if history recording fails.
    });
  },

  clearHistory() {
    return apiReq("/history", { method: "DELETE" });
  },
};
