"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Disc3, Search } from "lucide-react";
import { Artwork } from "@/components/ui/artwork";
import { MediaItem } from "@/components/ui/media-item";
import { TextInput } from "@/components/ui/text-input";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/state-box";
import { AddToPlaylistButton } from "@/components/clients/add-to-playlist-button";
import { formatDuration, musicApi } from "@/lib/api-client";
import { usePlayerStore } from "@/stores/player-store";

const DISCOVERY_CATEGORIES = [
  { id: "pop", label: "Pop", query: "lagu pop Indonesia", color: "#6B3FA0" },
  { id: "galau", label: "Galau", query: "lagu galau Indonesia", color: "#A33F63" },
  { id: "cinta", label: "Cinta", query: "lagu cinta Indonesia", color: "#B91C1C" },
  { id: "pop-melayu", label: "Pop Melayu", query: "lagu pop melayu", color: "#087F8C" },
  { id: "dangdut", label: "Dangdut", query: "lagu dangdut", color: "#9A3412" },
  { id: "koplo", label: "Koplo", query: "lagu dangdut koplo", color: "#9D174D" },
  { id: "religi", label: "Religi", query: "lagu religi Indonesia", color: "#047857" },
  { id: "pop-jawa", label: "Pop Jawa", query: "lagu pop jawa", color: "#6D4C41" },
  { id: "k-pop", label: "K-Pop", query: "K-pop songs", color: "#BE185D" },
  { id: "rock", label: "Rock", query: "rock songs", color: "#991B1B" },
  { id: "metal", label: "Metal", query: "metal songs", color: "#374151" },
  { id: "hip-hop", label: "Hip-Hop", query: "hip hop songs", color: "#92400E" },
  { id: "r-and-b", label: "R&B", query: "R&B songs", color: "#4338CA" },
  { id: "indie", label: "Indie", query: "lagu indie Indonesia", color: "#0F766E" },
  { id: "edm", label: "EDM", query: "EDM songs", color: "#6B21A8" },
  { id: "jazz", label: "Jazz", query: "jazz music", color: "#1E40AF" },
] as const;

export function SearchClient() {
  const playTrack = usePlayerStore((state) => state.playTrack);
  const [input, setInput] = useState("");
  const [debounced, setDebounced] = useState("");
  const [discoveryCategory, setDiscoveryCategory] =
    useState<(typeof DISCOVERY_CATEGORIES)[number] | null>(null);
  const searchTerm = discoveryCategory?.query ?? debounced;
  const searchType = discoveryCategory ? "tracks" : "all";
  const searchLabel = discoveryCategory?.label ?? debounced;

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(input.trim()), 350);
    return () => clearTimeout(timer);
  }, [input]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["search", searchTerm, searchType],
    queryFn: () => musicApi.search(searchTerm, searchType),
    enabled: searchTerm.length > 0,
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
        <TextInput
          id="music-search-input"
          type="search"
          icon={<Search className="h-5 w-5" />}
          value={input}
          onChange={(e) => {
            setDiscoveryCategory(null);
            setInput(e.target.value);
          }}
          placeholder="Search songs, artists, or albums..."
          className="min-h-12 text-base"
        />
      </div>

      {(!input.trim() || discoveryCategory) && (
        <section aria-label="Browse songs by mood or genre">
          <div
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
            role="group"
            aria-label="Music moods and genres"
          >
            {DISCOVERY_CATEGORIES.map((item) => {
              const active = discoveryCategory?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  style={{ backgroundColor: item.color }}
                  onClick={() => {
                    setDiscoveryCategory(item);
                  }}
                  className={`group relative aspect-square cursor-pointer overflow-hidden rounded-xl border p-4 text-left text-white shadow-sm transition-[filter,box-shadow] duration-200 hover:brightness-110 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:brightness-95 sm:rounded-2xl sm:p-5 ${
                    active
                      ? "border-white ring-2 ring-white ring-offset-2 ring-offset-background"
                      : "border-white/10 hover:border-white/30"
                  }`}
                >
                  <span className="absolute left-4 right-4 top-4 z-10 text-left text-lg font-semibold leading-tight sm:left-5 sm:right-5 sm:top-5 sm:text-xl">
                    {item.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-5 -right-5 grid h-28 w-28 rotate-12 place-items-center rounded-full bg-white/20 shadow-lg transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105 sm:h-32 sm:w-32"
                  >
                    <span className="grid h-[68%] w-[68%] place-items-center rounded-full border border-white/40 bg-black/10">
                      <span className="grid h-1/3 w-1/3 place-items-center rounded-full bg-white/80">
                        <Disc3 className="h-4 w-4 text-black/80" />
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {searchTerm && isLoading && <LoadingState label="Searching YouTube Music..." />}

      {searchTerm && isError && (
        <ErrorState message="Search request failed" onRetry={() => void refetch()} />
      )}

      {searchTerm && data && (
        <div className="space-y-6">
          {data.warnings.length > 0 && (
            <p className="rounded-xl border border-border/70 bg-surface px-4 py-2 text-xs text-muted">
              Partial results: {data.warnings.join(" · ")}
            </p>
          )}

          {!hasResults ? (
            <EmptyState
              icon={Search}
              title={`No matches found for "${searchLabel}"`}
            />
          ) : (
            <>
              {data.tracks.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">
                    {discoveryCategory
                      ? `${discoveryCategory.label} songs`
                      : "Tracks"}
                  </h2>
                  <div className="space-y-3">
                    {data.tracks.map((track) => (
                      <MediaItem
                        mode="list"
                        type="track"
                        key={track.id}
                        title={track.title}
                        subtitle={
                          <>
                            {track.artist}
                            {track.album ? ` · ${track.album}` : ""}
                          </>
                        }
                        artworkUrl={track.artworkUrl}
                        href={`/track/${encodeURIComponent(track.id)}`}
                        trailingContent={
                          <span className="shrink-0 text-xs text-muted">
                            {formatDuration(track.durationSec)}
                          </span>
                        }
                        secondaryAction={<AddToPlaylistButton track={track} />}
                        onPlay={() => void playTrack(track)}
                      />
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
