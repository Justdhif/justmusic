"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, History, ListMusic, Sparkles } from "lucide-react";
import { MediaItem } from "@/components/ui/media-item";
import { EmptyState, ErrorState } from "@/components/ui/state-box";
import { formatDuration, musicApi } from "@/lib/api-client";
import { libraryClient, trackFromHistory } from "@/lib/library-client";
import { usePlayerStore } from "@/stores/player-store";
import type { TrackSummary } from "@/types/music";

const HOME_WORDMARK = String.raw`       ____  _______________  _____  _______ __________
      / / / / / ___/_  __/  |/  / / / / ___//  _/ ____/
 __  / / / / /\__ \ / / / /|_/ / / / /\__ \ / // /
/ /_/ / /_/ /___/ // / / /  / / /_/ /___/ // // /___
\____/\____//____//_/ /_/  /_/\____//____/___/\____/`;

function splitPages(tracks: TrackSummary[], pageSize: number) {
  const pages: TrackSummary[][] = [];
  for (let index = 0; index < tracks.length; index += pageSize) {
    pages.push(tracks.slice(index, index + pageSize));
  }
  return pages;
}

function TopSongsCarousel({
  tracks,
  pageSize,
  gridClassName,
  className = "",
}: {
  tracks: TrackSummary[];
  pageSize: number;
  gridClassName: string;
  className?: string;
}) {
  const playTrack = usePlayerStore((state) => state.playTrack);
  const viewportRef = useRef<HTMLDivElement>(null);
  const scrollEndTimeoutRef = useRef<number | null>(null);
  const headingId = useId();
  const [activePage, setActivePage] = useState(0);
  const pages = splitPages(tracks, pageSize);
  const pageCount = pages.length;
  const currentPage = Math.min(activePage, Math.max(0, pageCount - 1));

  useEffect(() => {
    viewportRef.current?.scrollTo({ left: 0, behavior: "auto" });
  }, [pageCount]);

  useEffect(
    () => () => {
      if (scrollEndTimeoutRef.current !== null) {
        window.clearTimeout(scrollEndTimeoutRef.current);
      }
    },
    [],
  );

  const scrollToPage = (pageIndex: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const nextPage = Math.max(0, Math.min(pageIndex, pageCount - 1));
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setActivePage(nextPage);
    viewport.scrollTo({
      left: nextPage * viewport.clientWidth,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2
          id={headingId}
          className="text-lg font-semibold text-foreground"
        >
          Top Songs
        </h2>
        {pageCount > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous top songs page"
              disabled={currentPage === 0}
              onClick={() => scrollToPage(currentPage - 1)}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <span
              aria-live="polite"
              className="min-w-16 text-center text-xs text-muted"
            >
              {currentPage + 1} / {pageCount}
            </span>
            <button
              type="button"
              aria-label="Next top songs page"
              disabled={currentPage >= pageCount - 1}
              onClick={() => scrollToPage(currentPage + 1)}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div
        role="region"
        aria-roledescription="carousel"
        aria-labelledby={headingId}
        ref={viewportRef}
        tabIndex={0}
        onScroll={(event) => {
          const viewport = event.currentTarget;
          if (scrollEndTimeoutRef.current !== null) {
            window.clearTimeout(scrollEndTimeoutRef.current);
          }
          scrollEndTimeoutRef.current = window.setTimeout(() => {
            scrollEndTimeoutRef.current = null;
            if (viewport.clientWidth === 0) return;
            const nextPage = Math.round(
              viewport.scrollLeft / viewport.clientWidth,
            );
            setActivePage((currentPage) =>
              currentPage === nextPage ? currentPage : nextPage,
            );
          }, 120);
        }}
        className="scrollbar-hidden snap-x snap-mandatory overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <div className="flex">
          {pages.map((page, pageIndex) => (
            <div
              key={pageIndex}
              role="group"
              aria-roledescription="slide"
              aria-label={`Page ${pageIndex + 1} of ${pageCount}`}
              className="w-full shrink-0 snap-start"
            >
              <div className={`grid gap-3 ${gridClassName}`}>
                {page.map((track) => (
                  <MediaItem
                    mode="list"
                    type="track"
                    key={track.id}
                    title={track.title}
                    subtitle={track.artist}
                    artworkUrl={track.artworkUrl}
                    href={`/track/${encodeURIComponent(track.id)}`}
                    onPlay={() => void playTrack(track)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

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

  const topSongs = Array.from(
    new Map(
      [...(data?.trending ?? []), ...(data?.recommended ?? [])].map((track) => [
        track.id,
        track,
      ]),
    ).values(),
  );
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
              <MediaItem
                mode="list"
                type="track"
                key={`${track.id}-${item.historyId ?? item.timestamp}`}
                title={track.title}
                subtitle={track.artist}
                artworkUrl={track.artworkUrl}
                href={`/track/${encodeURIComponent(track.id)}`}
                trailingContent={
                  item.positionSec ? (
                    <span className="shrink-0 text-xs text-muted">
                      {formatDuration(item.positionSec)} /{" "}
                      {formatDuration(item.durationSec ?? undefined)}
                    </span>
                  ) : null
                }
                onPlay={() =>
                  void playTrack(track, undefined, {
                    startAt: item.positionSec ?? 0,
                    autoplay: true,
                  })
                }
                playLabel={`Resume ${track.title} by ${track.artist}`}
              />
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
              <div key={n} className="w-44 shrink-0 space-y-2">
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
              <MediaItem
                mode="card"
                type="playlist"
                key={playlist.id}
                title={playlist.name}
                subtitle={`${playlist.trackCount} ${
                  playlist.trackCount === 1 ? "song" : "songs"
                }`}
                artworkUrl={playlist.coverUrl}
                artworkUrls={playlist.artworkUrls}
                href={`/playlist/${encodeURIComponent(playlist.id)}`}
                className="w-44 shrink-0 snap-start"
              />
            ))}
          </div>
        )}
      </section>

      <section aria-label="Top Songs" className="space-y-4">
        {isLoading ? (
          <>
            <h2 className="text-lg font-semibold text-foreground">
              Top Songs
            </h2>
            <div
              aria-hidden="true"
              className="grid grid-cols-1 grid-rows-[repeat(4,4rem)] gap-3 sm:hidden"
            >
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  className="h-16 animate-pulse rounded-xl border border-border/50 bg-surface/60"
                />
              ))}
            </div>
            <div
              aria-hidden="true"
              className="hidden grid-cols-3 grid-rows-[repeat(3,4rem)] gap-3 sm:grid"
            >
              {Array.from({ length: 9 }, (_, index) => (
                <div
                  key={index}
                  className="h-16 animate-pulse rounded-xl border border-border/50 bg-surface/60"
                />
              ))}
            </div>
          </>
        ) : isError || topSongs.length === 0 ? (
          <>
            <h2 className="text-lg font-semibold text-foreground">
              Top Songs
            </h2>
            <EmptyState
              icon={Sparkles}
              title="Top songs unavailable offline"
              description="Start the API server or use Search to discover tracks when online."
            />
          </>
        ) : (
          <>
            <TopSongsCarousel
              tracks={topSongs}
              pageSize={4}
              gridClassName="grid-cols-1 grid-rows-[repeat(4,4rem)]"
              className="sm:hidden"
            />
            <TopSongsCarousel
              tracks={topSongs}
              pageSize={9}
              gridClassName="grid-flow-col grid-cols-3 grid-rows-[repeat(3,4rem)]"
              className="hidden sm:block"
            />
          </>
        )}
      </section>
    </div>
  );
}
