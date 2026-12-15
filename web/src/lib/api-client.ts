import type {
  AlbumDetail,
  AlbumSummary,
  ArtistDetail,
  ArtistSummary,
  LyricsResponse,
  PlaybackSource,
  TrackSummary,
} from "@/types/music";
import { getAuthHeaders } from "@/lib/auth-client";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

async function apiGet<T>(path: string): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: authHeaders,
  });
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export interface SearchResponse {
  query: string;
  tracks: TrackSummary[];
  artists: ArtistSummary[];
  albums: AlbumSummary[];
  warnings: string[];
}

export interface HomeResponse {
  trending: TrackSummary[];
  recommended: TrackSummary[];
}

export const musicApi = {
  getHome: () => apiGet<HomeResponse>("/home"),
  search: (q: string, category = "all") => {
    const params = new URLSearchParams({ q, category });
    return apiGet<SearchResponse>(`/search?${params.toString()}`);
  },
  getTrack: (id: string) =>
    apiGet<TrackSummary>(`/tracks/${encodeURIComponent(id)}`),
  getArtist: (id: string) =>
    apiGet<ArtistDetail>(`/artists/${encodeURIComponent(id)}`),
  getAlbum: (id: string) =>
    apiGet<AlbumDetail>(`/albums/${encodeURIComponent(id)}`),
  getSources: (trackId: string) =>
    apiGet<PlaybackSource>(`/sources/${encodeURIComponent(trackId)}`),
  getLyrics: (trackId: string) =>
    apiGet<LyricsResponse>(`/tracks/${encodeURIComponent(trackId)}/lyrics`),
};

export function formatDuration(seconds?: number): string {
  if (seconds === undefined || !Number.isFinite(seconds)) return "--:--";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
