"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { libraryClient } from "@/lib/library-client";
import type { LibraryTrackItem } from "@/lib/library-client";
import { usePlayerStore } from "@/stores/player-store";
import type { TrackSummary } from "@/types/music";

interface YTPlayerInstance {
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  cueVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getIframe: () => HTMLIFrameElement;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement,
    opts: {
      height: string;
      width: string;
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: () => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeApi(): Promise<YTGlobal> {
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    document.head.appendChild(script);
  });
  return ytApiPromise;
}

export function AudioEngine() {
  const queryClient = useQueryClient();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytHomeRef = useRef<HTMLDivElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const ytVideoIdRef = useRef<string | null>(null);
  const lastRecordedRequestId = useRef<number | null>(null);
  const historyEntryRef = useRef<{ id: string; trackId: string } | null>(null);
  const lastSavedPositionRef = useRef(0);
  const progressSaveInFlightRef = useRef(false);
  const pendingProgressRef = useRef<{
    historyId: string;
    positionSec: number;
  } | null>(null);
  const saveProgressRef = useRef<
    (positionSec: number, force?: boolean, keepalive?: boolean, historyId?: string) => void
  >(() => {});
  const recordPlaybackRef = useRef<(track: TrackSummary) => void>(() => {});

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const currentTrackId = currentTrack?.id ?? null;
  const currentSource = usePlayerStore((s) => s.currentSource);
  const playbackUserId = usePlayerStore((s) => s.playbackUserId);
  const playbackRequestId = usePlayerStore((s) => s.playbackRequestId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const seekTarget = usePlayerStore((s) => s.seekTarget);
  const sleepTimerEndsAt = usePlayerStore((s) => s.sleepTimerEndsAt);
  const setProgress = usePlayerStore((s) => s.setProgress);
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying);
  const clearSeekTarget = usePlayerStore((s) => s.clearSeekTarget);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const setError = usePlayerStore((s) => s.setError);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const requestSeek = usePlayerStore((s) => s.requestSeek);

  useEffect(() => {
    lastRecordedRequestId.current = null;
    historyEntryRef.current = null;
    lastSavedPositionRef.current = 0;
    pendingProgressRef.current = null;
  }, [playbackUserId]);

  const isYtMode =
    currentSource?.playable &&
    currentSource.mode === "youtube_iframe" &&
    Boolean(currentSource.videoId);

  useEffect(() => {
    saveProgressRef.current = (
      positionSec,
      force = false,
      keepalive = false,
      expectedHistoryId,
    ) => {
      const entry = historyEntryRef.current;
      if (
        !entry ||
        (expectedHistoryId && entry.id !== expectedHistoryId) ||
        usePlayerStore.getState().currentTrack?.id !== entry.trackId ||
        !Number.isFinite(positionSec)
      ) {
        return;
      }

      const duration = usePlayerStore.getState().duration;
      const boundedPosition = Math.floor(
        Math.max(0, duration > 0 ? Math.min(positionSec, duration) : positionSec),
      );
      if (
        !force &&
        Math.abs(boundedPosition - lastSavedPositionRef.current) < 5
      ) {
        return;
      }

      if (progressSaveInFlightRef.current) {
        pendingProgressRef.current = {
          historyId: entry.id,
          positionSec: boundedPosition,
        };
        return;
      }

      progressSaveInFlightRef.current = true;
      lastSavedPositionRef.current = boundedPosition;
      void libraryClient
        .updatePlaybackProgress(entry.id, boundedPosition, keepalive)
        .then(() => {
          queryClient.setQueryData<LibraryTrackItem[]>(
            ["history"],
            (history) =>
              history?.map((item) =>
                item.historyId === entry.id
                  ? { ...item, positionSec: boundedPosition }
                  : item,
              ),
          );
        })
        .catch((error: unknown) => {
          console.warn("Could not save listening progress", error);
          if (historyEntryRef.current?.id === entry.id) {
            lastSavedPositionRef.current = 0;
          }
        })
        .finally(() => {
          progressSaveInFlightRef.current = false;
          const pending = pendingProgressRef.current;
          pendingProgressRef.current = null;
          if (
            pending &&
            (pending.historyId !== entry.id ||
              pending.positionSec !== boundedPosition)
          ) {
            saveProgressRef.current(
              pending.positionSec,
              true,
              false,
              pending.historyId,
            );
          }
        });
    };

    recordPlaybackRef.current = (track) => {
      const stateAtStart = usePlayerStore.getState();
      const requestId = stateAtStart.playbackRequestId;
      if (lastRecordedRequestId.current === requestId) return;
      lastRecordedRequestId.current = requestId;
      historyEntryRef.current = null;
      lastSavedPositionRef.current = 0;
      pendingProgressRef.current = null;

      const playbackUserId = stateAtStart.playbackUserId;
      const positionSec = stateAtStart.currentTime;
      void libraryClient.recordPlayback(track, positionSec).then((historyId) => {
        const state = usePlayerStore.getState();
        if (
          !historyId ||
          state.currentTrack?.id !== track.id ||
          state.playbackUserId !== playbackUserId ||
          state.playbackRequestId !== requestId
        ) {
          return;
        }

        historyEntryRef.current = { id: historyId, trackId: track.id };
        lastSavedPositionRef.current = positionSec;
        void queryClient.invalidateQueries({ queryKey: ["history"] });
        if (state.isPlaying) {
          saveProgressRef.current(state.currentTime, true);
        }
      });
    };
  }, [queryClient]);

  useEffect(() => {
    const saveBeforePageExit = () => {
      saveProgressRef.current(
        usePlayerStore.getState().currentTime,
        true,
        true,
      );
    };
    window.addEventListener("pagehide", saveBeforePageExit);
    return () => {
      window.removeEventListener("pagehide", saveBeforePageExit);
      saveBeforePageExit();
    };
  }, []);

  // Sync HTML5 <audio> for direct licensed streams (e.g. Jamendo).
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const url =
      currentSource?.playable && currentSource.mode !== "youtube_iframe"
        ? currentSource.streamUrl
        : undefined;

    if (!url) {
      audio.pause();
      if (audio.hasAttribute("src")) {
        audio.removeAttribute("src");
        audio.load();
      }
      return;
    }

    if (audio.src !== url) {
      audio.src = url;
    }

    if (isPlaying) {
      if (seekTarget !== null) {
        if (audio.readyState >= 1) {
          audio.currentTime = seekTarget;
          clearSeekTarget();
        }
        return;
      }
      audio.play().catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setIsPlaying(false);
        setError("Playback blocked by browser or stream unavailable");
      });
    } else {
      audio.pause();
    }
  }, [
    currentSource,
    isPlaying,
    seekTarget,
    clearSeekTarget,
    setError,
    setIsPlaying,
  ]);

  // Sync YouTube IFrame Player for ytmusic:* tracks.
  useEffect(() => {
    let cancelled = false;

    if (!isYtMode || !currentSource?.videoId) {
      ytPlayerRef.current?.pauseVideo();
      return;
    }

    const videoId = currentSource.videoId;

    void loadYouTubeIframeApi().then((YT) => {
      if (cancelled || !ytMountRef.current) return;

      if (!ytPlayerRef.current) {
        ytVideoIdRef.current = videoId;
        ytPlayerRef.current = new YT.Player(ytMountRef.current, {
          height: "1",
          width: "1",
          videoId,
          playerVars: { autoplay: 0, playsinline: 1, controls: 0 },
          events: {
            onReady: () => {
              if (cancelled) return;
              const p = ytPlayerRef.current;
              if (!p) return;
              ytReadyRef.current = true;
              p.setVolume(Math.round(volume * 100));
              if (muted) p.mute();
              else p.unMute();
              const iframe = p.getIframe();
              const state = usePlayerStore.getState();
              iframe.title = `${state.currentTrack?.title ?? "Track"} audio playback`;
              if (state.seekTarget !== null) {
                p.seekTo(state.seekTarget, true);
                clearSeekTarget();
              }
              if (state.isPlaying) p.playVideo();
            },
            onStateChange: (e) => {
              if (e.data === YT.PlayerState.PLAYING) {
                const state = usePlayerStore.getState();
                const track = state.currentTrack;
                if (
                  ytVideoIdRef.current === state.currentSource?.videoId &&
                  track
                ) {
                  recordPlaybackRef.current(track);
                }
              } else if (e.data === YT.PlayerState.PAUSED) {
                const position = ytPlayerRef.current?.getCurrentTime() ?? 0;
                saveProgressRef.current(position, true);
              } else if (e.data === YT.PlayerState.ENDED) {
                saveProgressRef.current(0, true);
                void usePlayerStore.getState().next();
              }
            },
            onError: () => {
              const state = usePlayerStore.getState();
              if (state.currentSource?.videoId !== videoId) return;
              setError("YouTube playback unavailable for this track");
            },
          },
        });
        return;
      }

      if (ytVideoIdRef.current !== videoId) {
        ytVideoIdRef.current = videoId;
        const state = usePlayerStore.getState();
        const options = {
          videoId,
          startSeconds: state.seekTarget ?? 0,
        };
        if (isPlaying) ytPlayerRef.current.loadVideoById(options);
        else ytPlayerRef.current.cueVideoById(options);
        if (state.seekTarget !== null) clearSeekTarget();
      }
      if (isPlaying) ytPlayerRef.current.playVideo();
      else ytPlayerRef.current.pauseVideo();
    });

    return () => {
      cancelled = true;
    };
  }, [
    currentSource?.videoId,
    isPlaying,
    isYtMode,
    muted,
    clearSeekTarget,
    setError,
    volume,
  ]);

  // Smooth 60fps progress updates via requestAnimationFrame while playing.
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;

    const tick = () => {
      if (isYtMode) {
        const p = ytPlayerRef.current;
        if (p) {
          const t = p.getCurrentTime?.() ?? 0;
          const d = p.getDuration?.() ?? 0;
          if (Number.isFinite(t) && Number.isFinite(d) && d > 0) {
            setProgress(t, d);
            saveProgressRef.current(t);
          }
        }
      } else if (audioRef.current) {
        const el = audioRef.current;
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setProgress(el.currentTime, el.duration);
          saveProgressRef.current(el.currentTime);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isYtMode, isPlaying, setProgress]);

  // Sync volume & mute to both engines.
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
    if (ytPlayerRef.current) {
      ytPlayerRef.current.setVolume(Math.round(volume * 100));
      if (muted) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    }
  }, [volume, muted]);

  // Handle seek requests.
  useEffect(() => {
    if (seekTarget === null) return;
    if (isYtMode && ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.seekTo(seekTarget, true);
      clearSeekTarget();
      return;
    }

    const audio = audioRef.current;
    if (
      !isYtMode &&
      currentSource?.playable &&
      audio &&
      audio.readyState >= 1 &&
      Number.isFinite(seekTarget)
    ) {
      audio.currentTime = seekTarget;
      clearSeekTarget();
    }
  }, [seekTarget, isYtMode, currentSource, clearSeekTarget]);

  // Media Session API metadata & hardware controls.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;

    const mediaSession = navigator.mediaSession;
    if (!currentTrack) {
      mediaSession.metadata = null;
      mediaSession.setActionHandler("play", null);
      mediaSession.setActionHandler("pause", null);
      mediaSession.setActionHandler("nexttrack", null);
      mediaSession.setActionHandler("previoustrack", null);
      mediaSession.setActionHandler("seekto", null);
      return;
    }

    mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album ?? "",
      artwork: currentTrack.artworkUrl
        ? [{ src: currentTrack.artworkUrl, sizes: "512x512", type: "image/jpeg" }]
        : [],
    });

    mediaSession.setActionHandler("play", () => setIsPlaying(true));
    mediaSession.setActionHandler("pause", () => setIsPlaying(false));
    mediaSession.setActionHandler("nexttrack", () => void next());
    mediaSession.setActionHandler("previoustrack", () => void previous());
    mediaSession.setActionHandler("seekto", (details) => {
      if (details.seekTime !== undefined) requestSeek(details.seekTime);
    });
  }, [currentTrack, next, previous, requestSeek, setIsPlaying]);

  // Keep the lock-screen media controls and playback position in sync.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;

    const mediaSession = navigator.mediaSession;
    mediaSession.playbackState = currentTrackId !== null
      ? isPlaying
        ? "playing"
        : "paused"
      : "none";

    const updatePosition = () => {
      const { currentTime, duration } = usePlayerStore.getState();
      if (
        currentTrackId === null ||
        !Number.isFinite(currentTime) ||
        !Number.isFinite(duration) ||
        duration <= 0
      ) {
        mediaSession.setPositionState();
        return;
      }

      mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(Math.max(0, currentTime), duration),
      });
    };

    updatePosition();
    if (currentTrackId === null || !isPlaying) return;

    const intervalId = window.setInterval(updatePosition, 1000);
    return () => window.clearInterval(intervalId);
  }, [currentTrackId, isPlaying]);

  // Sleep timer expiration check.
  useEffect(() => {
    if (!sleepTimerEndsAt) return;
    const ms = sleepTimerEndsAt - Date.now();
    if (ms <= 0) {
      setIsPlaying(false);
      setSleepTimer(null);
      return;
    }
    const timer = setTimeout(() => {
      setIsPlaying(false);
      setSleepTimer(null);
    }, ms);
    return () => clearTimeout(timer);
  }, [sleepTimerEndsAt, setIsPlaying, setSleepTimer]);

  // Global keyboard shortcuts: Space (play/pause), ArrowLeft/Right (seek ±5s), M (mute).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.code === "ArrowRight") {
        requestSeek(usePlayerStore.getState().currentTime + 5);
      } else if (e.code === "ArrowLeft") {
        requestSeek(Math.max(0, usePlayerStore.getState().currentTime - 5));
      } else if (e.code === "KeyM") {
        toggleMute();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay, toggleMute, requestSeek]);

  return (
    <>
      <div
        ref={ytHomeRef}
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-0 h-px w-px opacity-0"
      >
        <div ref={ytMountRef} />
      </div>
      <audio
        ref={audioRef}
        className="hidden"
        preload="metadata"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setProgress(el.currentTime, Number.isFinite(el.duration) ? el.duration : 0);
          saveProgressRef.current(el.currentTime);
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          const seek = usePlayerStore.getState().seekTarget;
          if (seek !== null) {
            el.currentTime = seek;
            clearSeekTarget();
          }
          setProgress(el.currentTime, Number.isFinite(el.duration) ? el.duration : 0);
        }}
        onPlaying={() => {
          const state = usePlayerStore.getState();
          if (
            currentTrack &&
            state.currentTrack?.id === currentTrack.id &&
            state.currentSource?.trackId === currentTrack.id &&
            state.playbackRequestId === playbackRequestId
          ) {
            recordPlaybackRef.current(currentTrack);
          }
        }}
        onPause={(e) => saveProgressRef.current(e.currentTarget.currentTime, true)}
        onEnded={() => {
          saveProgressRef.current(0, true);
          void next();
        }}
        onError={() => setError("Audio stream failed or expired")}
      />
    </>
  );
}
