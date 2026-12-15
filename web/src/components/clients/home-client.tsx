"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { History, ListMusic, Play, Sparkles } from "lucide-react";
import { Artwork } from "@/components/ui/artwork";
import { EmptyState, ErrorState } from "@/components/ui/state-box";
import { formatDuration, musicApi } from "@/lib/api-client";
import { libraryClient, trackFromHistory } from "@/lib/library-client";
import { PlaylistCover } from "@/components/ui/playlist-cover";
import { usePlayerStore } from "@/stores/player-store";

const HOME_WORDMARK = String.raw`       ____  _______________  _____  _______ __________
      / / / / / ___/_  __/  |/  / / / / ___//  _/ ____/
 __  / / / / /\__ \ / / / /|_/ / / / /\__ \ / // /
/ /_/ / /_/ /___/ // / / /  / / /_/ /___/ // // /___
\____/\____//____//_/ /_/  /_/\____//____/___/\____/`;

export function HomeClient() {
  const playTrack = usePlayerStore((s) => s.playTrack);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["home"],
    queryFn: musicApi.getHome,
  });
  const historyQuery = useQuery({
    queryKey: ["history"],
    queryFn: () => libraryClient.getHistory(),
  });
  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => libraryClient.getPlaylists(),
  });

  const tracks = [...(data?.recommended ?? []), ...(data?.trending ?? [])];
  const pinnedPlaylists = (playlistsQuery.data ?? [])
    .filter((playlist) => playlist.isPinned)
    .sort((a, b) => (a.pinOrder ?? Infinity) - (b.pinOrder ?? Infinity));
  const recentTracks = [];
  const seenTrackIds = new Set<string>();
  for (const item of historyQuery.data ?? []) {
    const track = trackFromHistory(item);
    if (!track || seenTrackIds.has(track.id)) continue;
    seenTrackIds.add(track.id);
    recentTracks.push({ item, track });
    if (recentTracks.length === 8) break;
  }

  return (
    <div className="space-y-6">
      <header className="-mx-4 -mt-4 flex items-center px-6 py-4 sm:-mx-6 sm:-mt-6 sm:px-10 sm:py-5 lg:px-12">
        <h1 className="w-full">
          <span className="sr-only">JUSTMUSIC</span>
          <span className="block w-full overflow-x-auto text-left">
            <pre
              aria-hidden="true"
              className="inline-block text-left font-mono text-[clamp(9px,1.5vw,19px)] font-normal leading-[0.85] text-accent"
            >
              {HOME_WORDMARK}
            </pre>
          </span>
        </h1>
      </header>

      <section aria-labelledby="recently-played-heading" className="space-y-4">
        {historyQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-xl border border-border/50 bg-surface/60"
              />
            ))}
          </div>
        ) : historyQuery.isError ? (
          <p role="status" className="text-sm text-muted">
            Recently played tracks are unavailable right now.
          </p>
        ) : recentTracks.length === 0 ? (
          <EmptyState
            icon={History}
            title="No recent tracks yet"
            description="Tracks you play will appear here."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {recentTracks.map(({ item, track }) => (
              <button
                key={`${track.id}-${item.historyId ?? item.timestamp}`}
                type="button"
                onClick={() =>
                  void playTrack(track, undefined, {
                    startAt: item.positionSec ?? 0,
                    autoplay: true,
                  })
                }
                aria-label={`Resume ${track.title} by ${track.artist}`}
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface p-3.5 text-left transition-colors hover:border-secondary hover:bg-surface-muted/60"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Artwork src={track.artworkUrl} alt={track.title} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {track.artist}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-muted">
                  {item.positionSec ? (
                    <span className="text-xs">
                      {formatDuration(item.positionSec)} /{" "}
                      {formatDuration(item.durationSec ?? undefined)}
                    </span>
                  ) : null}
                  <Play className="h-4 w-4" aria-hidden="true" />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="pinned-playlists-heading" className="space-y-4">
        <h2
          id="pinned-playlists-heading"
          className="text-lg font-semibold text-foreground"
        >
          Your Playlists
        </h2>

        {playlistsQuery.isLoading ? (
          <div
            aria-hidden="true"
            className="scrollbar-hidden flex snap-x gap-4 overflow-x-auto"
          >
            {[1, 2, 3].map((n) => (
              <div key={n} className="w-36 shrink-0 space-y-2">
                <div className="aspect-square animate-pulse rounded-xl bg-surface-muted" />
                <div className="h-4 animate-pulse rounded bg-surface-muted" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-surface-muted" />
              </div>
            ))}
          </div>
        ) : playlistsQuery.isError ? (
          <ErrorState
            message="Could not load your pinned playlists."
            onRetry={() => void playlistsQuery.refetch()}
          />
        ) : pinnedPlaylists.length === 0 ? (
          <EmptyState
            icon={ListMusic}
            title="No pinned playlists"
            description="Pin a playlist from your library to see it here."
          />
        ) : (
          <div
            role="region"
            aria-labelledby="pinned-playlists-heading"
            className="scrollbar-hidden flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2"
            tabIndex={0}
          >
            {pinnedPlaylists.map((playlist) => (
              <Link
                key={playlist.id}
                href={`/playlist/${encodeURIComponent(playlist.id)}`}
                className="group w-36 shrink-0 snap-start rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              >
                <PlaylistCover
                  name={playlist.name}
                  coverUrl={playlist.coverUrl}
                  artworkUrls={playlist.artworkUrls}
                  className="aspect-square w-full rounded-xl transition-transform group-hover:scale-[1.02]"
                />
                <span className="mt-2 block truncate text-sm font-medium text-foreground">
                  {playlist.name}
                </span>
                <span className="block text-left text-xs text-muted">
                  {playlist.trackCount}{" "}
                  {playlist.trackCount === 1 ? "song" : "songs"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="discovery-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="discovery-heading"
            className="text-lg font-semibold text-foreground"
          >
            Discover
          </h2>
          <Link
            href="/library"
            className="text-xs font-medium text-muted hover:text-foreground"
          >
            View library
          </Link>
        </div>

        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-xl border border-border/50 bg-surface/60"
              />
            ))}
          </div>
        ) : isError || tracks.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="Discovery feed unavailable offline"
            description="Start the API server or use Search to discover tracks when online."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {tracks.slice(0, 8).map((track) => (
              <Link
                key={track.id}
                href={`/track/${encodeURIComponent(track.id)}`}
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface p-3.5 transition-colors hover:border-secondary hover:bg-surface-muted/60"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Artwork src={track.artworkUrl} alt={track.title} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {track.artist}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs text-muted">
                  {formatDuration(track.durationSec)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
