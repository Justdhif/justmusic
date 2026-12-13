"use client";

import {
  ArrowDown,
  ArrowUp,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { AddToPlaylistButton } from "@/components/clients/add-to-playlist-button";
import { Artwork } from "@/components/ui/artwork";
import { formatDuration } from "@/lib/api-client";
import { usePlayerStore } from "@/stores/player-store";

export function NowPlayingClient() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const currentSource = usePlayerStore((s) => s.currentSource);
  const playbackVisualMode = usePlayerStore((s) => s.playbackVisualMode);
  const setVideoTargetElement = usePlayerStore((s) => s.setVideoTargetElement);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const loadingSource = usePlayerStore((s) => s.loadingSource);
  const playbackError = usePlayerStore((s) => s.playbackError);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const requestSeek = usePlayerStore((s) => s.requestSeek);
  const playIndex = usePlayerStore((s) => s.playIndex);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const reorderQueue = usePlayerStore((s) => s.reorderQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const videoTargetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVideoTargetElement(videoTargetRef.current);
    return () => setVideoTargetElement(null);
  }, [setVideoTargetElement]);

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
            ref={videoTargetRef}
            aria-label={`${currentTrack?.title ?? "Track"} video`}
            className={`absolute inset-0 z-10 overflow-hidden ${
              playbackVisualMode === "video" ? "block" : "hidden"
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 h-36 bg-linear-to-t from-surface via-surface/75 to-transparent ${
              playbackVisualMode === "video" ? "hidden" : ""
            }`}
          />
          <div className="absolute inset-x-0 bottom-0 z-20 px-4 pb-4 text-left">
            <h1 className="line-clamp-2 font-display text-xl leading-tight text-white drop-shadow-sm">
              {currentTrack ? currentTrack.title : "No track selected"}
            </h1>
            <p className="mt-1 truncate text-sm text-white/80">
              {currentTrack
                ? `${currentTrack.artist}${currentTrack.album ? ` · ${currentTrack.album}` : ""}`
                : "Select a track to play"}
            </p>
          </div>
        </div>

        {currentTrack && (
          <div className="mt-3 flex w-full max-w-md justify-end">
            <AddToPlaylistButton track={currentTrack} showLabel />
          </div>
        )}

        {playbackError && (
          <p
            role="alert"
            className="mt-3 rounded-lg bg-destructive/15 px-3 py-1.5 text-xs text-destructive"
          >
            {playbackError}
          </p>
        )}

        {currentSource?.playable && currentSource.attribution && (
          <p className="mt-2 text-[11px] text-muted">
            {currentSource.attribution}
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
            className="h-1.5 w-full cursor-pointer accent-accent"
          />
          <div className="flex justify-between text-xs text-muted">
            <span>{formatDuration(currentTime)}</span>
            <span>{formatDuration(duration)}</span>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-4 xl:hidden">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label="Toggle shuffle"
            aria-pressed={shuffle}
            className={`cursor-pointer rounded-full p-2 transition-colors hover:bg-surface-muted ${
              shuffle ? "text-accent" : "text-muted hover:text-foreground"
            }`}
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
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
                className="h-5 w-5 translate-x-0.5 fill-current"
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
              <Repeat1 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Repeat className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="mt-6 flex w-full max-w-xs items-center gap-3 text-muted xl:hidden">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute" : "Mute"}
            className="cursor-pointer rounded-lg p-1 hover:text-foreground"
          >
            {muted || volume === 0 ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <label htmlFor="volume-slider" className="sr-only">
            Volume
          </label>
          <input
            id="volume-slider"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-accent"
          />
        </div>
      </section>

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
