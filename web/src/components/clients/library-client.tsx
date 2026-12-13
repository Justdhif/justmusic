"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, History, ListMusic, Plus, Trash2 } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-box";
import { PlaylistCover } from "@/components/ui/playlist-cover";
import { libraryClient } from "@/lib/library-client";

const TABS = ["Playlists", "Liked Songs", "History"] as const;

export function LibraryClient() {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>("Playlists");

  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => libraryClient.getPlaylists(),
  });

  const likesQuery = useQuery({
    queryKey: ["likedSongs"],
    queryFn: () => libraryClient.getLikedSongs(),
    enabled: activeTab === "Liked Songs",
  });

  const historyQuery = useQuery({
    queryKey: ["history"],
    queryFn: () => libraryClient.getHistory(),
    enabled: activeTab === "History",
  });

  const deletePlaylist = useMutation({
    mutationFn: (id: string) => libraryClient.deletePlaylist(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["playlists"] });
    },
  });

  const clearHistory = useMutation({
    mutationFn: () => libraryClient.clearHistory(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl tracking-wide text-foreground sm:text-3xl">
            Library
          </h1>
          <p className="text-sm text-muted">Synced to your account.</p>
        </div>

        <Link
          href="/playlist/new"
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New playlist</span>
        </Link>
      </header>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Library sections">
        {TABS.map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab)}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-primary text-foreground ring-1 ring-border"
                  : "bg-surface text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {activeTab === "Playlists" && (
        <section className="space-y-3">
          {playlistsQuery.isLoading ? (
            <LoadingState label="Loading playlists..." />
          ) : playlistsQuery.isError ? (
            <ErrorState
              message="Could not load playlists."
              onRetry={() => void playlistsQuery.refetch()}
            />
          ) : (playlistsQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              icon={ListMusic}
              title="No playlists yet"
              description="Create a playlist to organize your favorite tracks."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {playlistsQuery.data?.map((pl) => (
                <div
                  key={pl.id}
                  className="flex items-center gap-3 rounded-2xl border border-border/60 bg-surface p-3"
                >
                  <Link
                    href={`/playlist/${encodeURIComponent(pl.id)}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
                  >
                    <PlaylistCover
                      name={pl.name}
                      coverUrl={pl.coverUrl}
                      artworkUrls={pl.artworkUrls}
                      className="h-12 w-12"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {pl.name}
                      </span>
                      <span className="block text-xs text-muted">
                        {pl.trackCount} tracks
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={`Delete ${pl.name}`}
                    onClick={() => deletePlaylist.mutate(pl.id)}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "Liked Songs" && (
        <section className="space-y-3">
          {(likesQuery.data?.length ?? 0) === 0 ? (
            <EmptyState icon={Heart} title="No liked songs yet" />
          ) : (
            <div className="divide-y divide-border/50 rounded-2xl border border-border/60 bg-surface">
              {likesQuery.data?.map((item) => {
                const routeId =
                  item.provider && item.externalId
                    ? `${item.provider}:${item.externalId}`
                    : item.id;
                return (
                  <Link
                    key={item.id}
                    href={`/track/${encodeURIComponent(routeId)}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-surface-muted/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.title}
                      </p>
                      {item.artist && (
                        <p className="truncate text-xs text-muted">{item.artist}</p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === "History" && (
        <section className="space-y-3">
          {(historyQuery.data?.length ?? 0) > 0 && (
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted">
                Total plays recorded:{" "}
                <span className="font-semibold text-foreground">
                  {historyQuery.data?.length ?? 0}
                </span>
              </p>
              <button
                type="button"
                onClick={() => clearHistory.mutate()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border/70 bg-surface px-3 py-1.5 text-xs text-muted hover:text-foreground"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear history</span>
              </button>
            </div>
          )}
          {(historyQuery.data?.length ?? 0) === 0 ? (
            <EmptyState icon={History} title="No listening history yet" />
          ) : (
            <div className="divide-y divide-border/50 rounded-2xl border border-border/60 bg-surface">
              {historyQuery.data?.map((item, idx) => (
                <div
                  key={`${item.id}-${idx}`}
                  className="flex items-center justify-between px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.title}
                    </p>
                    {item.artist && (
                      <p className="truncate text-xs text-muted">{item.artist}</p>
                    )}
                  </div>
                  <span className="text-[11px] text-muted">
                    {new Date(item.timestamp).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
