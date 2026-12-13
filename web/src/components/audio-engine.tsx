"use client";

import { useEffect, useRef } from "react";
import { libraryClient } from "@/lib/library-client";
import { usePlayerStore } from "@/stores/player-store";

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getIframe: () => HTMLIFrameElement;
  setSize: (width: number, height: number) => void;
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytHomeRef = useRef<HTMLDivElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytVideoIdRef = useRef<string | null>(null);
  const lastRecordedTrackId = useRef<string | null>(null);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const currentSource = usePlayerStore((s) => s.currentSource);
  const playbackVisualMode = usePlayerStore((s) => s.playbackVisualMode);
  const videoTargetElement = usePlayerStore((s) => s.videoTargetElement);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const seekTarget = usePlayerStore((s) => s.seekTarget);
  const sleepTimerEndsAt = usePlayerStore((s) => s.sleepTimerEndsAt);
  const setProgress = usePlayerStore((s) => s.setProgress);
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying);
  const clearSeekTarget = usePlayerStore((s) => s.clearSeekTarget);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const setVideoUnavailable = usePlayerStore((s) => s.setVideoUnavailable);
  const setVideoAvailable = usePlayerStore((s) => s.setVideoAvailable);
  const setError = usePlayerStore((s) => s.setError);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const requestSeek = usePlayerStore((s) => s.requestSeek);

  const isYtMode =
    currentSource?.playable &&
    currentSource.mode === "youtube_iframe" &&
    Boolean(currentSource.videoId);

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
      audio.play().catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setIsPlaying(false);
        setError("Playback blocked by browser or stream unavailable");
      });
    } else {
      audio.pause();
    }
  }, [currentSource, isPlaying, setError, setIsPlaying]);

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
          playerVars: { autoplay: 1, playsinline: 1, controls: 0 },
          events: {
            onReady: () => {
              if (cancelled) return;
              const p = ytPlayerRef.current;
              if (!p) return;
              p.setVolume(Math.round(volume * 100));
              if (muted) p.mute();
              else p.unMute();
              const iframe = p.getIframe();
              const state = usePlayerStore.getState();
              const target =
                state.playbackVisualMode === "video" && state.videoTargetElement
                  ? state.videoTargetElement
                  : ytHomeRef.current;
              if (target && iframe.parentElement !== target) {
                target.appendChild(iframe);
              }
              iframe.title = `${state.currentTrack?.title ?? "Track"} video`;
              if (target === state.videoTargetElement && state.videoTargetElement) {
                iframe.style.width = "100%";
                iframe.style.height = "100%";
                p.setSize(
                  state.videoTargetElement.clientWidth,
                  state.videoTargetElement.clientHeight,
                );
              }
              if (usePlayerStore.getState().isPlaying) p.playVideo();
            },
            onStateChange: (e) => {
              if (e.data === YT.PlayerState.PLAYING) {
                const state = usePlayerStore.getState();
                const track = state.currentTrack;
                if (state.currentSource?.videoId === videoId && track) {
                  setVideoAvailable(track.id);
                }
                if (track && lastRecordedTrackId.current !== track.id) {
                  lastRecordedTrackId.current = track.id;
                  void libraryClient.recordPlayback(track);
                }
              } else if (e.data === YT.PlayerState.ENDED) {
                void usePlayerStore.getState().next();
              }
            },
            onError: () => {
              const state = usePlayerStore.getState();
              if (state.currentSource?.videoId !== videoId) return;
              if (state.currentTrack) setVideoUnavailable(state.currentTrack.id);
              setError("YouTube playback unavailable for this track");
            },
          },
        });
        return;
      }

      if (ytVideoIdRef.current !== videoId) {
        ytVideoIdRef.current = videoId;
        ytPlayerRef.current.loadVideoById(videoId);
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
    setError,
    setVideoAvailable,
    setVideoUnavailable,
    volume,
  ]);

  useEffect(() => {
    const player = ytPlayerRef.current;
    const home = ytHomeRef.current;
    if (!player || !home) return;

    const iframe = player.getIframe();
    const showVideo = playbackVisualMode === "video" && videoTargetElement;
    const destination = showVideo ? videoTargetElement : home;
    if (!destination) return;

    if (iframe.parentElement !== destination) {
      destination.appendChild(iframe);
    }

    if (showVideo) {
      iframe.style.width = "100%";
      iframe.style.height = "100%";
      player.setSize(destination.clientWidth, destination.clientHeight);
    } else {
      iframe.style.width = "1px";
      iframe.style.height = "1px";
    }
  }, [playbackVisualMode, videoTargetElement, currentSource?.videoId]);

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
          }
        }
      } else if (audioRef.current) {
        const el = audioRef.current;
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setProgress(el.currentTime, el.duration);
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
    if (isYtMode && ytPlayerRef.current) {
      ytPlayerRef.current.seekTo(seekTarget, true);
    } else if (audioRef.current && Number.isFinite(seekTarget)) {
      audioRef.current.currentTime = seekTarget;
    }
    clearSeekTarget();
  }, [seekTarget, isYtMode, clearSeekTarget]);

  // Media Session API metadata & hardware controls.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !currentTrack) return;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album ?? "",
      artwork: currentTrack.artworkUrl
        ? [{ src: currentTrack.artworkUrl, sizes: "512x512", type: "image/jpeg" }]
        : [],
    });

    navigator.mediaSession.setActionHandler("play", () => setIsPlaying(true));
    navigator.mediaSession.setActionHandler("pause", () => setIsPlaying(false));
    navigator.mediaSession.setActionHandler("nexttrack", () => void next());
    navigator.mediaSession.setActionHandler("previoustrack", () => void previous());
    navigator.mediaSession.setActionHandler("seekto", (details) => {
      if (details.seekTime !== undefined) requestSeek(details.seekTime);
    });
  }, [currentTrack, next, previous, requestSeek, setIsPlaying]);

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
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          setProgress(el.currentTime, Number.isFinite(el.duration) ? el.duration : 0);
        }}
        onPlaying={() => {
          if (currentTrack && lastRecordedTrackId.current !== currentTrack.id) {
            lastRecordedTrackId.current = currentTrack.id;
            void libraryClient.recordPlayback(currentTrack);
          }
        }}
        onEnded={() => void next()}
        onError={() => setError("Audio stream failed or expired")}
      />
    </>
  );
}
