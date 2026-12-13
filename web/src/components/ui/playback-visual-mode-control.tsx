"use client";

import { Image as ImageIcon, Video } from "lucide-react";
import { usePlayerStore } from "@/stores/player-store";

export function PlaybackVisualModeControl() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const currentSource = usePlayerStore((s) => s.currentSource);
  const playbackVisualMode = usePlayerStore((s) => s.playbackVisualMode);
  const videoUnavailableTrackId = usePlayerStore(
    (s) => s.videoUnavailableTrackId,
  );
  const setPlaybackVisualMode = usePlayerStore(
    (s) => s.setPlaybackVisualMode,
  );

  const videoAvailable = Boolean(
    currentTrack &&
      currentSource?.playable &&
      currentSource.mode === "youtube_iframe" &&
      currentSource.videoId &&
      videoUnavailableTrackId !== currentTrack.id,
  );

  const buttonClass =
    "inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

  return (
    <div
      role="group"
      aria-label="Tampilan Now Playing"
      className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full bg-black/25 p-0.5"
    >
      <button
        type="button"
        aria-pressed={playbackVisualMode === "artwork"}
        onClick={() => setPlaybackVisualMode("artwork")}
        className={`${buttonClass} ${
          playbackVisualMode === "artwork"
            ? "bg-white/20 text-white"
            : "text-white/75 hover:bg-white/10 hover:text-white"
        }`}
      >
        <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
        Artwork
      </button>
      <button
        type="button"
        aria-pressed={playbackVisualMode === "video"}
        aria-label={
          videoAvailable ? "Tampilkan video" : "Video tidak tersedia"
        }
        title={videoAvailable ? "Tampilkan video" : "Video tidak tersedia"}
        disabled={!videoAvailable}
        onClick={() => setPlaybackVisualMode("video")}
        className={`${buttonClass} ${
          playbackVisualMode === "video"
            ? "bg-white/20 text-white"
            : "text-white/75 hover:bg-white/10 hover:text-white"
        } disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-white/75`}
      >
        <Video className="h-3.5 w-3.5" aria-hidden="true" />
        Video
      </button>
    </div>
  );
}
