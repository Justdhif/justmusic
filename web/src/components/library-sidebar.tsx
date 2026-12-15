"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlignJustify,
  Check,
  Download,
  Grid3X3,
  Heart,
  List,
  Pin,
  Plus,
  Search,
  X,
} from "lucide-react";
import { Artwork } from "./ui/artwork";
import { PlaylistCover } from "./ui/playlist-cover";
import { OverlayScrollArea } from "./ui/overlay-scroll-area";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { libraryClient } from "@/lib/library-client";

type FilterKind = "all" | "playlist" | "artist";
type SortBy = "recents" | "recently_added" | "alphabetical" | "creator";
type ViewMode = "compact_list" | "default_list" | "grid";

const LIBRARY_PREFERENCES_KEY = "justmusic-library-sidebar-preferences";

function isSortBy(value: unknown): value is SortBy {
  return SORT_OPTIONS.some((option) => option.id === value);
}

function isViewMode(value: unknown): value is ViewMode {
  return VIEW_OPTIONS.some((option) => option.id === value);
}

interface LibraryEntry {
  id: string;
  name: string;
  kind: "playlist" | "artist";
  creator: string;
  pinned?: boolean;
  pinOrder?: number | null;
  addedOrder: number;
  recentOrder: number;
  href: string;
  coverUrl?: string | null;
  artworkUrls?: Array<string | null>;
  trackCount?: number;
}

const SORT_OPTIONS: ReadonlyArray<{ id: SortBy; label: string }> = [
  { id: "recents", label: "Recents" },
  { id: "recently_added", label: "Recently added" },
  { id: "alphabetical", label: "Alphabetical" },
  { id: "creator", label: "Creator" },
];

const VIEW_OPTIONS: ReadonlyArray<{
  id: ViewMode;
  label: string;
  icon: typeof AlignJustify;
}> = [
  { id: "compact_list", label: "Compact list", icon: AlignJustify },
  { id: "default_list", label: "Default list", icon: List },
  { id: "grid", label: "Compact grid", icon: Grid3X3 },
];

const DUMMY_ARTIST_BASE = { name: "Featured Artist", kind: "artist" as const, creator: "YouTube Music" };

const DUMMY_ITEMS: LibraryEntry[] = [
  {
    id: "liked-songs",
    name: "Liked Songs",
    kind: "playlist",
    creator: "You",
    pinned: true,
    addedOrder: 0,
    recentOrder: 0,
    href: "/library",
  },
  ...Array.from({ length: 5 }, (_, i) => ({
    id: `dummy-artist-${i + 1}`,
    name: `${DUMMY_ARTIST_BASE.name} #${i + 1}`,
    kind: DUMMY_ARTIST_BASE.kind,
    creator: DUMMY_ARTIST_BASE.creator,
    addedOrder: 6 + i,
    recentOrder: 6 + i,
    href: "/search",
  })),
];

export function LibrarySidebar() {
  const queryClient = useQueryClient();
  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => libraryClient.getPlaylists(),
  });
  const pinPlaylistMutation = useMutation({
    mutationFn: ({
      playlistId,
      pinned,
    }: {
      playlistId: string;
      pinned: boolean;
    }) => libraryClient.setPlaylistPinned(playlistId, pinned),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
    },
    onError: (error: Error) => setPinError(error.message),
  });
  const [filter, setFilter] = useState<FilterKind>("all");
  const [sortBy, setSortBy] = useState<SortBy>("recents");
  const [viewMode, setViewMode] = useState<ViewMode>("compact_list");
  const [pinError, setPinError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let storedPreferences: { sortBy?: unknown; viewMode?: unknown } | null = null;
    try {
      const saved = localStorage.getItem(LIBRARY_PREFERENCES_KEY);
      if (saved) {
        const preferences: unknown = JSON.parse(saved);
        if (typeof preferences === "object" && preferences !== null) {
          storedPreferences = preferences as {
            sortBy?: unknown;
            viewMode?: unknown;
          };
        }
      }
    } catch (error) {
      console.error("Could not load library sidebar preferences", error);
    }

    const frame = requestAnimationFrame(() => {
      if (storedPreferences) {
        if (isSortBy(storedPreferences.sortBy)) {
          setSortBy(storedPreferences.sortBy);
        }
        if (isViewMode(storedPreferences.viewMode)) {
          setViewMode(storedPreferences.viewMode);
        }
      }
      setPreferencesLoaded(true);
    });

    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!preferencesLoaded) return;
    try {
      localStorage.setItem(
        LIBRARY_PREFERENCES_KEY,
        JSON.stringify({ sortBy, viewMode }),
      );
    } catch (error) {
      console.error("Could not save library sidebar preferences", error);
    }
  }, [preferencesLoaded, sortBy, viewMode]);

  useEffect(() => {
    if (!menuOpen) return;

    function onMouseDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const playlistEntries: LibraryEntry[] = (playlistsQuery.data ?? []).map(
    (playlist, index) => {
      const createdOrder = Date.parse(playlist.createdAt ?? "") || index;
      const recentOrder = Date.parse(playlist.updatedAt ?? "") || createdOrder;
      return {
        id: playlist.id,
        name: playlist.name,
        kind: "playlist",
        creator: "You",
        pinned: playlist.isPinned ?? false,
        pinOrder: playlist.pinOrder,
        addedOrder: createdOrder,
        recentOrder,
        href: `/playlist/${encodeURIComponent(playlist.id)}`,
        coverUrl: playlist.coverUrl,
        artworkUrls: playlist.artworkUrls,
        trackCount: playlist.trackCount,
      };
    },
  );
  const allItems = [
    ...DUMMY_ITEMS.filter((item) => item.id === "liked-songs"),
    ...playlistEntries,
    ...DUMMY_ITEMS.filter((item) => item.kind === "artist"),
  ];

  const filtered = allItems.filter((item) => {
    if (filter !== "all" && item.kind !== filter) return false;
    if (query.trim() && !item.name.toLowerCase().includes(query.trim().toLowerCase())) {
      return false;
    }
    return true;
  }).sort((a, b) => {
    if (a.id === "liked-songs") return -1;
    if (b.id === "liked-songs") return 1;
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    if (a.pinned && b.pinned && a.pinOrder !== b.pinOrder) {
      return (a.pinOrder ?? 0) - (b.pinOrder ?? 0);
    }
    if (sortBy === "alphabetical") return a.name.localeCompare(b.name);
    if (sortBy === "creator") return a.creator.localeCompare(b.creator);
    if (sortBy === "recently_added") return b.addedOrder - a.addedOrder;
    return b.recentOrder - a.recentOrder;
  });

  function toggleFilter(next: "playlist" | "artist") {
    setFilter((prev) => (prev === next ? "all" : next));
  }

  function togglePlaylistPin(playlistId: string, currentlyPinned: boolean) {
    if (pinPlaylistMutation.isPending) return;
    setPinError(null);
    const pinnedCount = playlistEntries.filter(
      (playlist) => playlist.pinned,
    ).length;
    if (!currentlyPinned && pinnedCount >= 3) {
      setPinError("Maksimal 3 playlist yang bisa disematkan.");
      return;
    }
    pinPlaylistMutation.mutate({
      playlistId,
      pinned: !currentlyPinned,
    });
  }

  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.id === sortBy)?.label ?? "Recents";
  const ActiveViewIcon =
    VIEW_OPTIONS.find((opt) => opt.id === viewMode)?.icon ?? AlignJustify;

  return (
    <div className="flex min-h-0 flex-1 flex-col border border-border/50 bg-surface">
      <div className="shrink-0 space-y-3 p-4 pb-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Your Library</h2>
          <div className="flex items-center gap-1">
            <Link
              href="/playlist/import"
              className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-primary"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import</span>
            </Link>
            <Link
              href="/playlist/new"
              className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-primary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create</span>
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleFilter("playlist")}
            aria-pressed={filter === "playlist"}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              filter === "playlist"
                ? "bg-accent text-on-accent"
                : "bg-surface-muted text-foreground hover:bg-primary"
            }`}
          >
            Playlists
          </button>
          <button
            type="button"
            onClick={() => toggleFilter("artist")}
            aria-pressed={filter === "artist"}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              filter === "artist"
                ? "bg-accent text-on-accent"
                : "bg-surface-muted text-foreground hover:bg-primary"
            }`}
          >
            Artists
          </button>
        </div>

        <div className="relative flex items-center gap-2" ref={menuRef}>
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search in Your Library"
              aria-label="Search in Your Library"
              className="w-full rounded-md bg-surface-muted/80 py-1.5 pl-8 pr-7 text-xs text-foreground placeholder:text-muted transition-colors focus:bg-surface-muted focus:outline-none focus:ring-1 focus:ring-border"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear library search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            title={`Sort: ${activeSortLabel}`}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <span>{activeSortLabel}</span>
            <ActiveViewIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Sort and view options"
              className="absolute right-0 top-full z-40 mt-2 w-52 rounded-xl border border-border/80 bg-surface p-2 shadow-xl"
            >
              <p className="px-2.5 py-1.5 text-[11px] font-medium text-muted">
                Sort by
              </p>
              <div className="space-y-0.5">
                {SORT_OPTIONS.map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        setSortBy(opt.id);
                        setMenuOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-surface-muted ${
                        active ? "font-medium text-accent" : "text-foreground"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              <div className="my-2 border-t border-border/60" />

              <p className="px-2.5 py-1 text-[11px] font-medium text-muted">
                View as
              </p>
              <div className="grid grid-cols-3 gap-1 px-1 pb-1">
                {VIEW_OPTIONS.map(({ id, label, icon: Icon }) => {
                  const active = viewMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      title={label}
                      aria-label={label}
                      aria-pressed={active}
                      onClick={() => {
                        setViewMode(id);
                        setMenuOpen(false);
                      }}
                      className={`flex h-9 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                        active
                          ? "bg-surface-muted text-accent ring-1 ring-border"
                          : "text-muted hover:bg-surface-muted/70 hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <OverlayScrollArea
        className="min-h-0 flex-1"
        viewportClassName="h-full px-2 pb-3"
        scrollbarLabel="Your Library"
      >
        {pinError && (
          <p role="alert" className="px-3 py-2 text-xs text-destructive">
            {pinError}
          </p>
        )}
        {filter === "playlist" &&
          playlistsQuery.isLoading &&
          <p className="px-3 py-2 text-xs text-muted">Loading playlists...</p>}
        {filter === "playlist" && playlistsQuery.isError && (
          <p role="alert" className="px-3 py-2 text-xs text-destructive">
            Could not load playlists.
          </p>
        )}
        {filter === "playlist" &&
          playlistsQuery.data?.length === 0 &&
          !playlistsQuery.isLoading && (
            <p className="px-3 py-2 text-xs text-muted">
              No playlists yet. Create or import one above.
            </p>
          )}
        {viewMode === "grid" ? (
          <div className="grid grid-cols-3 gap-2 px-1 pt-1">
              {filtered.map((item) => {
                const canPin = item.kind === "playlist" && item.id !== "liked-songs";
                return (
                  <div key={item.id} className="group relative aspect-square">
                    <Link
                      href={item.href}
                      title={`${item.name} · ${item.kind === "playlist" ? "Playlist" : "Artist"}`}
                      className="block h-full overflow-hidden rounded-lg transition-transform hover:scale-[1.03]"
                    >
                      {item.kind === "playlist" ? (
                        <PlaylistCover
                          name={item.name}
                          coverUrl={item.coverUrl}
                          artworkUrls={item.artworkUrls}
                          className="h-full w-full rounded-lg"
                        />
                      ) : item.id === "liked-songs" ? (
                        <span className="flex h-full w-full items-center justify-center bg-linear-to-br from-secondary to-primary text-foreground">
                          <Heart className="h-6 w-6 fill-current" aria-hidden="true" />
                        </span>
                      ) : (
                        <Artwork
                          alt={item.name}
                          kind={item.kind === "artist" ? "artist" : "album"}
                          className={`h-full w-full ${
                            item.kind === "artist" ? "rounded-full" : "rounded-lg"
                          }`}
                          iconClassName="h-6 w-6"
                        />
                      )}
                    </Link>
                    {canPin && (
                      <button
                        type="button"
                        onClick={() =>
                          togglePlaylistPin(item.id, Boolean(item.pinned))
                        }
                        aria-label={`${item.pinned ? "Unpin" : "Pin"} ${item.name}`}
                        aria-pressed={Boolean(item.pinned)}
                        disabled={!preferencesLoaded}
                        className={`absolute right-1 top-1 z-10 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-background/80 transition-opacity hover:text-accent focus-visible:opacity-100 disabled:cursor-not-allowed ${
                          item.pinned
                            ? "text-accent"
                            : "text-muted opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        <Pin
                          className={`h-4 w-4 ${item.pinned ? "fill-current" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map((item) => (
                <li key={item.id} className="group flex items-center gap-1">
                <Link
                  href={item.href}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-surface-muted/70"
                >
                  {viewMode === "default_list" &&
                    (item.kind === "playlist" ? (
                      <PlaylistCover
                        name={item.name}
                        coverUrl={item.coverUrl}
                        artworkUrls={item.artworkUrls}
                        className="h-11 w-11 rounded-lg"
                      />
                    ) : item.id === "liked-songs" ? (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-secondary to-primary text-foreground">
                        <Heart className="h-5 w-5 fill-current" aria-hidden="true" />
                      </span>
                    ) : (
                      <Artwork
                        alt={item.name}
                        kind={item.kind === "artist" ? "artist" : "album"}
                        className={`h-11 w-11 ${
                          item.kind === "artist" ? "rounded-full" : "rounded-lg"
                        }`}
                        iconClassName="h-5 w-5"
                      />
                    ))}

                  {viewMode === "compact_list" ? (
                    <>
                      {item.pinned && (
                        <Pin
                          className="h-3.5 w-3.5 shrink-0 rotate-45 text-accent"
                          aria-hidden="true"
                        />
                      )}
                      <p className="min-w-0 truncate text-foreground">
                        <span className="font-medium">{item.name}</span>
                        <span className="text-xs text-muted">
                          {" · "}
                          {item.kind === "playlist" ? "Playlist" : "Artist"}
                        </span>
                      </p>
                    </>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">
                        {item.name}
                      </p>
                      <p className="flex items-center gap-1 truncate text-xs text-muted">
                        {item.pinned && (
                          <Pin
                            className="h-3 w-3 shrink-0 rotate-45 text-accent"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">
                          {item.kind === "playlist" ? "Playlist" : "Artist"}
                          {" · "}
                          {item.creator}
                        </span>
                      </p>
                    </div>
                  )}
                </Link>
                {item.kind === "playlist" && item.id !== "liked-songs" && (
                  <button
                    type="button"
                    onClick={() =>
                      togglePlaylistPin(item.id, Boolean(item.pinned))
                    }
                    aria-label={`${item.pinned ? "Unpin" : "Pin"} ${item.name}`}
                    aria-pressed={Boolean(item.pinned)}
                    disabled={!preferencesLoaded}
                    className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-surface-muted focus-visible:opacity-100 disabled:cursor-not-allowed ${
                      item.pinned
                        ? "text-accent"
                        : "text-muted opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    <Pin
                      className={`h-4 w-4 ${item.pinned ? "fill-current" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </OverlayScrollArea>
    </div>
  );
}
