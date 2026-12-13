"use client";

import { useQuery } from "@tanstack/react-query";
import { Mic2 } from "lucide-react";
import { usePlayerStore } from "@/stores/player-store";
import { ErrorState, EmptyState, LoadingState } from "@/components/ui/state-box";
import { musicApi } from "@/lib/api-client";

export function LyricsClient() {
  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const currentTime = usePlayerStore((state) => state.currentTime);
  const trackId = currentTrack?.id;

  const lyricsQuery = useQuery({
    queryKey: ["lyrics", trackId],
    queryFn: () => {
      if (!trackId) throw new Error("Cannot load lyrics without a selected track.");
      return musicApi.getLyrics(trackId);
    },
    enabled: Boolean(trackId),
  });

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent">
          Lyrics
        </p>
        <h1 className="wrap-break-word font-display text-3xl text-foreground">
          {currentTrack?.title ?? "No track selected"}
        </h1>
        {currentTrack && <p className="text-sm text-muted">{currentTrack.artist}</p>}
      </header>

      {!currentTrack ? (
        <EmptyState
          icon={Mic2}
          title="Select a track to view lyrics"
          description="Start playback to see lyrics here."
        />
      ) : lyricsQuery.isLoading ? (
        <LoadingState label="Loading lyrics..." />
      ) : lyricsQuery.isError ? (
        <ErrorState
          message="Unable to load lyrics."
          onRetry={() => void lyricsQuery.refetch()}
        />
      ) : !lyricsQuery.data?.available || lyricsQuery.data.lines.length === 0 ? (
        <EmptyState
          icon={Mic2}
          title={lyricsQuery.data?.reason ?? "Lyrics unavailable"}
        />
      ) : (
        <div className="max-w-3xl space-y-4">
          {lyricsQuery.data.lines.map((line, index) => {
            const active =
              lyricsQuery.data.synced &&
              line.startTimeMs !== undefined &&
              line.endTimeMs !== undefined &&
              currentTime * 1000 >= line.startTimeMs &&
              currentTime * 1000 <= line.endTimeMs;

            return (
              <p
                key={index}
                className={`text-lg leading-relaxed transition-colors ${
                  active ? "font-semibold text-accent" : "text-muted"
                }`}
              >
                {line.text}
              </p>
            );
          })}
        </div>
      )}
    </section>
  );
}
