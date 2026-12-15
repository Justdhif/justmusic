"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Heart, ListPlus, Play, ShieldAlert, ShieldCheck } from "lucide-react";
import { Artwork } from "@/components/ui/artwork";
import { ErrorState, LoadingState } from "@/components/ui/state-box";
import { AddToPlaylistButton } from "@/components/clients/add-to-playlist-button";
import { formatDuration, musicApi } from "@/lib/api-client";
import { libraryClient } from "@/lib/library-client";
import { usePlayerStore } from "@/stores/player-store";

export function TrackDetailClient() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const queryClient = useQueryClient();
  const trackQuery = useQuery({
    queryKey: ["track", id],
    queryFn: () => musicApi.getTrack(id),
  });

  const sourceQuery = useQuery({
    queryKey: ["sources", id],
    queryFn: () => musicApi.getSources(id),
  });

  const likedQuery = useQuery({
    queryKey: ["isLiked", id],
    queryFn: () => libraryClient.isTrackLiked(id),
  });

  const toggleLike = useMutation({
    mutationFn: () => libraryClient.toggleLike(trackQuery.data!),
    onSuccess: (liked) => {
      void queryClient.invalidateQueries({ queryKey: ["isLiked", id] });
      void queryClient.invalidateQueries({ queryKey: ["likedSongs"] });
      toast.success(
        liked ? "Track added to liked songs." : "Track removed from liked songs.",
      );
    },
  });

  const playTrack = usePlayerStore((s) => s.playTrack);
  const addToQueue = usePlayerStore((s) => s.addToQueue);

  if (trackQuery.isLoading) return <LoadingState label="Loading track..." />;

  if (trackQuery.isError || !trackQuery.data) {
    return (
      <div className="space-y-4">
        <Link href="/search" className="inline-flex items-center gap-2 text-xs text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to search</span>
        </Link>
        <ErrorState
          message="Track could not be loaded."
          onRetry={() => void trackQuery.refetch()}
        />
      </div>
    );
  }

  const track = trackQuery.data;
  const source = sourceQuery.data;

  return (
    <div className="space-y-6">
      <Link href="/search" className="inline-flex items-center gap-2 text-xs text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to search</span>
      </Link>

      <div className="flex flex-col gap-6 rounded-2xl border border-border/70 bg-surface p-6 sm:flex-row sm:items-center">
        <Artwork
          src={track.artworkUrl}
          alt={track.title}
          className="h-28 w-28 rounded-2xl"
          iconClassName="h-12 w-12"
        />
        <div className="space-y-2">
          <span className="inline-block rounded-md bg-surface-muted px-2 py-0.5 text-[11px] uppercase text-muted">
            {track.provider}
          </span>
          <h1 className="font-display text-2xl text-foreground sm:text-3xl">
            {track.title}
          </h1>
          <p className="text-sm text-muted">
            {track.artist}
            {track.album ? ` · ${track.album}` : ""} · {formatDuration(track.durationSec)}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => void playTrack(track)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-accent hover:opacity-90"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Play</span>
            </button>
            <button
              type="button"
              onClick={() => addToQueue(track)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border/70 bg-surface-muted px-4 py-2 text-xs font-medium text-foreground hover:bg-primary"
            >
              <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add to queue</span>
            </button>
            <AddToPlaylistButton track={track} />
            <button
              type="button"
              onClick={() => toggleLike.mutate()}
              aria-pressed={Boolean(likedQuery.data)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium transition-colors ${
                likedQuery.data
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-border/70 bg-surface-muted text-foreground hover:bg-primary"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${likedQuery.data ? "fill-current" : ""}`} aria-hidden="true" />
              <span>{likedQuery.data ? "Liked" : "Like"}</span>
            </button>
          </div>
        </div>
      </div>

      <section className="space-y-2 rounded-2xl border border-border/70 bg-surface p-5">
        <h2 className="text-sm font-semibold text-foreground">Playback availability</h2>
        {source?.playable ? (
          <div className="flex items-start gap-2.5 text-xs text-accent">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">Licensed playback available</p>
              {source.license && <p className="text-muted">License: {source.license}</p>}
              {source.attribution && <p className="text-muted">{source.attribution}</p>}
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 text-xs text-muted">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{source?.reason ?? "Metadata only — no licensed playback source."}</p>
          </div>
        )}
      </section>
    </div>
  );
}
