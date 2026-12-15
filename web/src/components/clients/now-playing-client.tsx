"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  ListMusic,
  Loader2,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from "lucide-react";
import { AddToPlaylistButton } from "@/components/clients/add-to-playlist-button";
import { Artwork } from "@/components/ui/artwork";
import { formatDuration, musicApi } from "@/lib/api-client";
import { usePlayerStore } from "@/stores/player-store";

interface NowPlayingClientProps {
  hideLyricsPreview?: boolean;
  onShowLyrics: () => void;
}

export function NowPlayingClient({
  hideLyricsPreview = false,
  onShowLyrics,
}: NowPlayingClientProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const loadingSource = usePlayerStore((s) => s.loadingSource);
  const playbackError = usePlayerStore((s) => s.playbackError);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const requestSeek = usePlayerStore((s) => s.requestSeek);
  const playIndex = usePlayerStore((s) => s.playIndex);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const reorderQueue = usePlayerStore((s) => s.reorderQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const shouldReduceMotion = useReducedMotion();
  const trackId = currentTrack?.id;
  const lyricsQuery = useQuery({
    queryKey: ["lyrics", trackId],
    queryFn: () => {
      if (!trackId) throw new Error("Cannot load lyrics without a selected track.");
      return musicApi.getLyrics(trackId);
    },
    enabled: Boolean(trackId),
  });
  const lyricsLines = lyricsQuery.data?.lines ?? [];
  const activeLyricIndex = lyricsQuery.data?.synced
    ? lyricsLines.findIndex(
        (line) =>
          line.startTimeMs !== undefined &&
          line.endTimeMs !== undefined &&
          currentTime * 1000 >= line.startTimeMs &&
          currentTime * 1000 <= line.endTimeMs,
      )
    : -1;
  const previewStartIndex = activeLyricIndex >= 0 ? activeLyricIndex : 0;
  const previewLines = lyricsLines.slice(previewStartIndex, previewStartIndex + 3);
  const layoutTransition = {
    layout: {
      duration: shouldReduceMotion ? 0 : 0.35,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  };
  const progressPercent =
    duration > 0
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : 0;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <section className="flex min-w-0 flex-col items-center text-center">
        <div className="relative -mx-3 -mt-3 aspect-4/5 w-[calc(100%+1.5rem)] overflow-hidden">
          <Artwork
            src={currentTrack?.artworkUrl}
            alt={currentTrack?.title ?? "Track artwork"}
            className="h-full w-full rounded-none"
            iconClassName="h-20 w-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-48 bg-linear-to-t from-surface via-surface/80 to-transparent"
          />
          <div className="absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 px-4 pb-4 text-left">
            <div className="min-w-0">
              <h1 className="line-clamp-2 font-display text-xl leading-tight text-white drop-shadow-sm">
                {currentTrack ? currentTrack.title : "No track selected"}
              </h1>
              <p className="mt-1 truncate text-sm text-white/80">
                {currentTrack
                  ? `${currentTrack.artist}${currentTrack.album ? ` · ${currentTrack.album}` : ""}`
                  : "Select a track to play"}
              </p>
            </div>
            {currentTrack && (
              <AddToPlaylistButton track={currentTrack} iconOnly />
            )}
          </div>
        </div>

        {playbackError && (
          <p
            role="alert"
            className="mt-3 rounded-lg bg-destructive/15 px-3 py-1.5 text-xs text-destructive"
          >
            {playbackError}
          </p>
        )}

        <div className="mt-6 w-full max-w-md space-y-2 xl:hidden">
          <label htmlFor="seek-slider" className="sr-only">
            Seek playback position
          </label>
          <input
            id="seek-slider"
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            value={Math.min(currentTime, Math.max(duration, 1))}
            onChange={(e) => requestSeek(Number(e.target.value))}
            className="h-1 w-full cursor-pointer appearance-none rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:mt-[-4px] [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent [&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-transparent [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-accent"
            style={{
              backgroundImage: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${progressPercent}%, var(--surface-muted) ${progressPercent}%, var(--surface-muted) 100%)`,
            }}
          />
          <div className="flex justify-between text-xs text-muted">
            <span>{formatDuration(currentTime)}</span>
            <span>{formatDuration(duration)}</span>
          </div>
        </div>

        <div className="mt-6 flex w-full max-w-md items-center justify-between xl:hidden">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label="Toggle shuffle"
            aria-pressed={shuffle}
            className={`cursor-pointer rounded-full p-2 transition-colors hover:bg-surface-muted ${
              shuffle ? "text-accent" : "text-muted hover:text-foreground"
            }`}
          >
            <Shuffle className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => void previous()}
            aria-label="Previous track"
            className="cursor-pointer rounded-full p-2.5 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <SkipBack className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            disabled={loadingSource}
            aria-label={isPlaying ? "Pause playback" : "Play playback"}
            className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-accent text-on-accent transition-transform hover:scale-105 disabled:opacity-60"
          >
            {loadingSource ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : isPlaying ? (
              <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
            ) : (
              <Play
                className="h-5 w-5 fill-current"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => void next()}
            aria-label="Next track"
            className="cursor-pointer rounded-full p-2.5 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <SkipForward className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={cycleRepeat}
            aria-label={`Repeat mode: ${repeat}`}
            className={`cursor-pointer rounded-full p-2 transition-colors hover:bg-surface-muted ${
              repeat !== "off"
                ? "text-accent"
                : "text-muted hover:text-foreground"
            }`}
          >
            {repeat === "one" ? (
              <Repeat1 className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Repeat className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

      </section>

      {!hideLyricsPreview && (
        <motion.button
          type="button"
          data-lyrics-preview
          layoutId="lyrics-preview-surface"
          transition={layoutTransition}
          onClick={onShowLyrics}
          disabled={!currentTrack}
          aria-label={`Open lyrics for ${currentTrack?.title ?? "this track"}`}
          className="w-full space-y-3 bg-primary/50 p-4 text-left transition-colors hover:bg-primary/70 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Mic2 className="h-4 w-4 text-accent" aria-hidden="true" />
            Lyrics
          </span>
          <span className="block space-y-1">
            {!currentTrack ? (
              <span className="block text-sm text-muted">
                Play a track to preview its lyrics.
              </span>
            ) : lyricsQuery.isLoading ? (
              <span className="block text-sm text-muted">Loading lyrics…</span>
            ) : lyricsQuery.isError ? (
              <span className="block text-sm text-muted">
                Lyrics could not load. Open to retry.
              </span>
            ) : !lyricsQuery.data?.available || previewLines.length === 0 ? (
              <span className="block text-sm text-muted">
                {lyricsQuery.data?.reason ?? "Lyrics are unavailable."}
              </span>
            ) : (
              previewLines.map((line, index) => (
                <span
                  key={`${line.startTimeMs ?? "line"}-${index}`}
                  className={`block truncate text-base leading-snug ${
                    index === 0 ? "text-foreground" : "text-muted"
                  }`}
                >
                  {line.text}
                </span>
              ))
            )}
          </span>
          <span className="block text-xs font-medium text-accent">
            View lyrics
          </span>
        </motion.button>
      )}

      <div className="min-w-0">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <ListMusic className="h-4 w-4" aria-hidden="true" />
            <span>Queue ({queue.length})</span>
          </h2>

          {queue.length > 0 && (
            <button
              type="button"
              onClick={clearQueue}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface-muted hover:text-foreground"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {queue.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            Queue is empty. Add tracks from Search or Track Detail to build your
            queue.
          </p>
        ) : (
          <ul className="divide-y divide-border/50">
            {queue.map((item, idx) => {
              const active = idx === currentIndex;
              return (
                <li
                  key={`${item.id}-${idx}`}
                  className={`flex items-center justify-between gap-2 py-2.5 ${
                    active ? "text-accent" : "text-foreground"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void playIndex(idx)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="truncate text-xs text-muted">{item.artist}</p>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => reorderQueue(idx, idx - 1)}
                      disabled={idx === 0}
                      aria-label={`Move ${item.title} up`}
                      className="cursor-pointer rounded p-1 text-muted hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => reorderQueue(idx, idx + 1)}
                      disabled={idx === queue.length - 1}
                      aria-label={`Move ${item.title} down`}
                      className="cursor-pointer rounded p-1 text-muted hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromQueue(idx)}
                      aria-label={`Remove ${item.title} from queue`}
                      className="cursor-pointer rounded p-1 text-muted hover:text-destructive"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
