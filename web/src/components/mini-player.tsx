"use client";

import {
  Loader2,
  Mic2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { Artwork } from "@/components/ui/artwork";
import { usePlayerStore } from "@/stores/player-store";

interface MiniPlayerProps {
  isLyricsVisible: boolean;
  onToggleNowPlaying: () => void;
  onToggleLyrics: () => void;
}

export function MiniPlayer({
  isLyricsVisible,
  onToggleNowPlaying,
  onToggleLyrics,
}: MiniPlayerProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const loadingSource = usePlayerStore((s) => s.loadingSource);
  const playbackError = usePlayerStore((s) => s.playbackError);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);

  const progressRatio =
    duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <section
      aria-label="Music mini player"
      className="relative flex h-[68px] w-full shrink-0 items-center overflow-hidden border-0 border-border/50 bg-surface md:border"
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-2.5 md:px-6">
        <button
          type="button"
          onClick={onToggleNowPlaying}
          aria-label="Toggle Now Playing panel"
          aria-controls="now-playing-panel"
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Artwork
            src={currentTrack?.artworkUrl}
            alt={currentTrack?.title ?? "Track artwork"}
            className="h-11 w-11 rounded-lg"
            iconClassName="h-5 w-5"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {currentTrack ? currentTrack.title : "Nothing playing yet"}
            </p>
            <p className="truncate text-xs text-muted">
              {playbackError
                ? playbackError
                : currentTrack
                  ? currentTrack.artist
                  : "Search or pick a licensed track to start"}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void previous()}
            aria-label="Previous track"
            className="cursor-pointer rounded-full p-2 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <SkipBack className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            disabled={loadingSource}
            aria-label={isPlaying ? "Pause playback" : "Play playback"}
            className="cursor-pointer rounded-full p-2 text-accent transition-transform duration-150 hover:scale-110 disabled:opacity-60"
          >
            {loadingSource ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : isPlaying ? (
              <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void next()}
            aria-label="Next track"
            className="cursor-pointer rounded-full p-2 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleLyrics}
            aria-label={isLyricsVisible ? "Hide lyrics" : "Show lyrics"}
            aria-pressed={isLyricsVisible}
            className={`hidden h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:flex ${
              isLyricsVisible
                ? "bg-primary text-accent"
                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <Mic2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-surface-muted">
        <div
          className="h-full w-full origin-left bg-accent transition-transform duration-100 ease-linear"
          style={{ transform: `scaleX(${progressRatio})` }}
        />
      </div>
    </section>
  );
}
