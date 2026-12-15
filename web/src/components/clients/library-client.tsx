"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Heart, History, ListMusic, Plus, Trash2 } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-box";
import { MediaItem } from "@/components/ui/media-item";
import { libraryClient, trackFromHistory } from "@/lib/library-client";
import { usePlayerStore } from "@/stores/player-store";

const TABS = ["Playlists", "Liked Songs", "History"] as const;

export function LibraryClient() {
  const queryClient = useQueryClient();
  const playTrack = usePlayerStore((state) => state.playTrack);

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

  const clearHistory = useMutation({
    mutationFn: () => libraryClient.clearHistory(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["history"] });
      toast.success("Listening history cleared.");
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
            <div className="flex flex-wrap gap-4">
              {playlistsQuery.data?.map((pl) => (
                <MediaItem
                  mode="card"
                  type="playlist"
                  key={pl.id}
                  title={pl.name}
                  subtitle={`${pl.trackCount} tracks`}
                  artworkUrl={pl.coverUrl}
                  artworkUrls={pl.artworkUrls}
                  href={`/playlist/${encodeURIComponent(pl.id)}`}
                  className="w-44 shrink-0"
                />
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
            <div className="space-y-3">
              {likesQuery.data?.map((item) => {
                const routeId =
                  item.provider && item.externalId
                    ? `${item.provider}:${item.externalId}`
                    : item.id;
                const track = trackFromHistory(item);
                return (
                  <MediaItem
                    mode="list"
                    type="track"
                    key={item.id}
                    title={item.title}
                    subtitle={item.artist || ""}
                    artworkUrl={item.artworkUrl}
                    href={`/track/${encodeURIComponent(routeId)}`}
                    onPlay={
                      track ? () => void playTrack(track) : undefined
                    }
                  />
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
            <div className="space-y-3">
              {historyQuery.data?.map((item, idx) => {
                const track = trackFromHistory(item);
                const routeId =
                  item.provider && item.externalId
                    ? `${item.provider}:${item.externalId}`
                    : item.id;
                return (
                  <MediaItem
                    mode="list"
                    type="track"
                    key={`${item.id}-${idx}`}
                    title={item.title}
                    subtitle={item.artist || ""}
                    artworkUrl={item.artworkUrl}
                    href={`/track/${encodeURIComponent(routeId)}`}
                    trailingContent={
                      <span className="shrink-0 text-[11px] text-muted">
                        {new Date(item.timestamp).toLocaleDateString()}
                      </span>
                    }
                    onPlay={
                      track
                        ? () =>
                            void playTrack(track, undefined, {
                              startAt: item.positionSec ?? 0,
                              autoplay: true,
                            })
                        : undefined
                    }
                    playLabel={`Resume ${item.title}`}
                  />
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
