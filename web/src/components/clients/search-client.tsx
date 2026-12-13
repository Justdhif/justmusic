"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Artwork } from "@/components/ui/artwork";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/state-box";
import { AddToPlaylistButton } from "@/components/clients/add-to-playlist-button";
import { formatDuration, musicApi } from "@/lib/api-client";

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "tracks", label: "Tracks" },
  { id: "artists", label: "Artists" },
  { id: "albums", label: "Albums" },
] as const;

export function SearchClient() {
  const [input, setInput] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]["id"]>("all");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(input.trim()), 350);
    return () => clearTimeout(timer);
  }, [input]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["search", debounced, category],
    queryFn: () => musicApi.search(debounced, category),
    enabled: debounced.length > 0,
  });

  const hasResults =
    (data?.tracks.length ?? 0) > 0 ||
    (data?.artists.length ?? 0) > 0 ||
    (data?.albums.length ?? 0) > 0;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl tracking-wide text-foreground sm:text-3xl">
          Search
        </h1>
        <p className="text-sm text-muted">
          Find tracks, artists, and albums on YouTube Music.
        </p>
      </header>

      <div className="space-y-4">
        <label htmlFor="music-search-input" className="sr-only">
          Search music
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="music-search-input"
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search songs, artists, or albums..."
            className="w-full rounded-xl border border-border/70 bg-surface py-3 pl-11 pr-4 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Search categories">
          {CATEGORIES.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(item.id)}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-accent text-on-accent"
                    : "bg-surface text-muted hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {!debounced && (
        <EmptyState
          icon={Search}
          title="Start typing to search music"
          description="Search songs, artists, and albums directly from YouTube Music."
        />
      )}

      {debounced && isLoading && <LoadingState label="Searching YouTube Music..." />}

      {debounced && isError && (
        <ErrorState message="Search request failed" onRetry={() => void refetch()} />
      )}

      {debounced && data && (
        <div className="space-y-6">
          {data.warnings.length > 0 && (
            <p className="rounded-xl border border-border/70 bg-surface px-4 py-2 text-xs text-muted">
              Partial results: {data.warnings.join(" · ")}
            </p>
          )}

          {!hasResults ? (
            <EmptyState
              icon={Search}
              title={`No matches found for "${debounced}"`}
            />
          ) : (
            <>
              {data.tracks.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">Tracks</h2>
                  <div className="divide-y divide-border/50 overflow-hidden rounded-2xl border border-border/60 bg-surface">
                    {data.tracks.map((track) => (
                      <div
                        key={track.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 transition-colors hover:bg-surface-muted/60 sm:px-4"
                      >
                        <Link
                          href={`/track/${encodeURIComponent(track.id)}`}
                          className="flex min-w-0 flex-1 items-center gap-3 py-1"
                        >
                          <Artwork src={track.artworkUrl} alt={track.title} />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-foreground">
                              {track.title}
                            </span>
                            <span className="block truncate text-xs text-muted">
                              {track.artist}
                              {track.album ? ` · ${track.album}` : ""}
                            </span>
                          </span>
                        </Link>
                        <span className="shrink-0 text-xs text-muted">
                          {formatDuration(track.durationSec)}
                        </span>
                        <AddToPlaylistButton track={track} />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {data.artists.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">Artists</h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {data.artists.map((artist) => (
                      <Link
                        key={artist.id}
                        href={`/artist/${encodeURIComponent(artist.id)}`}
                        className="flex items-center gap-3 rounded-xl border border-border/60 bg-surface p-3.5 transition-colors hover:border-secondary"
                      >
                        <Artwork
                          src={artist.artworkUrl}
                          alt={artist.name}
                          kind="artist"
                          className="h-10 w-10 rounded-full"
                        />
                        <p className="truncate text-sm font-medium text-foreground">
                          {artist.name}
                        </p>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {data.albums.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">Albums</h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {data.albums.map((album) => (
                      <Link
                        key={album.id}
                        href={`/album/${encodeURIComponent(album.id)}`}
                        className="flex items-center gap-3 rounded-xl border border-border/60 bg-surface p-3.5 transition-colors hover:border-secondary"
                      >
                        <Artwork
                          src={album.artworkUrl}
                          alt={album.title}
                          kind="album"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {album.title}
                          </p>
                          <p className="truncate text-xs text-muted">{album.artist}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
