import { create } from "zustand";
import { musicApi } from "@/lib/api-client";
import type { PlaybackSource, TrackSummary } from "@/types/music";
import type { RepeatMode } from "@/types/player";

interface PlayerStore {
  currentTrack: TrackSummary | null;
  currentSource: PlaybackSource | null;
  playbackVisualMode: "artwork" | "video";
  videoUnavailableTrackId: string | null;
  videoTargetElement: HTMLDivElement | null;
  queue: TrackSummary[];
  currentIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  loadingSource: boolean;
  playbackError: string | null;
  seekTarget: number | null;
  sleepTimerEndsAt: number | null;

  playTrack: (track: TrackSummary, newQueue?: TrackSummary[]) => Promise<void>;
  playIndex: (index: number) => Promise<void>;
  addToQueue: (track: TrackSummary) => void;
  playNextInQueue: (track: TrackSummary) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  togglePlay: () => void;
  setIsPlaying: (playing: boolean) => void;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setProgress: (currentTime: number, duration: number) => void;
  requestSeek: (seconds: number) => void;
  clearSeekTarget: () => void;
  setSleepTimer: (minutes: number | null) => void;
  setPlaybackVisualMode: (mode: "artwork" | "video") => void;
  setVideoUnavailable: (trackId: string) => void;
  setVideoAvailable: (trackId: string) => void;
  setVideoTargetElement: (element: HTMLDivElement | null) => void;
  setError: (message: string | null) => void;
}

function isPlayableSource(source: PlaybackSource | null): boolean {
  if (!source?.playable) return false;
  return Boolean(source.streamUrl || (source.mode === "youtube_iframe" && source.videoId));
}

export const usePlayerStore = create<PlayerStore>((set, get) => ({
  currentTrack: null,
  currentSource: null,
  playbackVisualMode: "artwork",
  videoUnavailableTrackId: null,
  videoTargetElement: null,
  queue: [],
  currentIndex: -1,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 0.8,
  muted: false,
  shuffle: false,
  repeat: "off",
  loadingSource: false,
  playbackError: null,
  seekTarget: null,
  sleepTimerEndsAt: null,

  playTrack: async (track, newQueue) => {
    const state = get();
    const queue = newQueue ?? (state.queue.length > 0 ? state.queue : [track]);
    let idx = queue.findIndex((t) => t.id === track.id);
    const updatedQueue = idx === -1 ? [...queue, track] : queue;
    if (idx === -1) idx = updatedQueue.length - 1;

    set({
      currentTrack: track,
      currentSource: null,
      playbackVisualMode: "artwork",
      queue: updatedQueue,
      currentIndex: idx,
      isPlaying: false,
      currentTime: 0,
      duration: track.durationSec ?? 0,
      loadingSource: true,
      playbackError: null,
    });

    try {
      const source = await musicApi.getSources(track.id);
      if (get().currentTrack?.id !== track.id) return;

      if (!isPlayableSource(source)) {
        set({
          currentSource: source,
          loadingSource: false,
          isPlaying: false,
          playbackError:
            source.reason ?? "No licensed playback source available for this track",
        });
        return;
      }

      set({
        currentSource: source,
        loadingSource: false,
        isPlaying: true,
        playbackError: null,
      });
    } catch {
      if (get().currentTrack?.id !== track.id) return;
      set({
        loadingSource: false,
        isPlaying: false,
        playbackError: "Failed to verify playback source",
      });
    }
  },

  playIndex: async (index) => {
    const { queue, playTrack } = get();
    const track = queue[index];
    if (!track) return;
    await playTrack(track, queue);
  },

  addToQueue: (track) =>
    set((state) => {
      if (state.queue.some((t) => t.id === track.id)) return state;
      return { queue: [...state.queue, track] };
    }),

  playNextInQueue: (track) =>
    set((state) => {
      const filtered = state.queue.filter((t) => t.id !== track.id);
      const insertAt = Math.max(0, state.currentIndex + 1);
      filtered.splice(insertAt, 0, track);
      return { queue: filtered };
    }),

  removeFromQueue: (index) =>
    set((state) => {
      if (index < 0 || index >= state.queue.length) return state;
      const nextQueue = state.queue.filter((_, i) => i !== index);
      let nextIndex = state.currentIndex;
      if (index < state.currentIndex) nextIndex -= 1;
      else if (index === state.currentIndex) nextIndex = -1;
      return { queue: nextQueue, currentIndex: nextIndex };
    }),

  reorderQueue: (fromIndex, toIndex) =>
    set((state) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.queue.length ||
        toIndex >= state.queue.length
      ) {
        return state;
      }
      const nextQueue = [...state.queue];
      const [moved] = nextQueue.splice(fromIndex, 1);
      nextQueue.splice(toIndex, 0, moved);
      const currentId = state.currentTrack?.id;
      const nextIndex = currentId
        ? nextQueue.findIndex((t) => t.id === currentId)
        : state.currentIndex;
      return { queue: nextQueue, currentIndex: nextIndex };
    }),

  clearQueue: () =>
    set({
      queue: [],
      currentIndex: -1,
    }),

  togglePlay: () => {
    const { currentSource, isPlaying } = get();
    if (!isPlayableSource(currentSource)) return;
    set({ isPlaying: !isPlaying });
  },

  setIsPlaying: (isPlaying) => set({ isPlaying }),

  next: async () => {
    const { queue, currentIndex, shuffle, repeat, playIndex } = get();
    if (queue.length === 0) return;

    if (repeat === "one" && currentIndex >= 0) {
      set({ seekTarget: 0, isPlaying: true });
      return;
    }

    if (shuffle && queue.length > 1) {
      let rand = Math.floor(Math.random() * queue.length);
      if (rand === currentIndex) rand = (rand + 1) % queue.length;
      await playIndex(rand);
      return;
    }

    const nextIdx = currentIndex + 1;
    if (nextIdx < queue.length) {
      await playIndex(nextIdx);
    } else if (repeat === "all") {
      await playIndex(0);
    } else {
      set({ isPlaying: false });
    }
  },

  previous: async () => {
    const { currentTime, queue, currentIndex, playIndex } = get();
    if (currentTime > 3) {
      set({ seekTarget: 0 });
      return;
    }
    if (queue.length === 0) return;
    const prevIdx = currentIndex > 0 ? currentIndex - 1 : queue.length - 1;
    await playIndex(prevIdx);
  },

  toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),

  cycleRepeat: () =>
    set((s) => ({
      repeat: s.repeat === "off" ? "all" : s.repeat === "all" ? "one" : "off",
    })),

  setVolume: (volume) =>
    set({ volume: Math.min(1, Math.max(0, volume)), muted: false }),

  toggleMute: () => set((s) => ({ muted: !s.muted })),

  setProgress: (currentTime, duration) => set({ currentTime, duration }),

  requestSeek: (seconds) => set({ seekTarget: Math.max(0, seconds) }),

  clearSeekTarget: () => set({ seekTarget: null }),

  setSleepTimer: (minutes) =>
    set({
      sleepTimerEndsAt:
        minutes && minutes > 0 ? Date.now() + minutes * 60_000 : null,
    }),

  setPlaybackVisualMode: (playbackVisualMode) => set({ playbackVisualMode }),

  setVideoUnavailable: (trackId) =>
    set({ videoUnavailableTrackId: trackId, playbackVisualMode: "artwork" }),

  setVideoAvailable: (trackId) =>
    set((state) =>
      state.videoUnavailableTrackId === trackId
        ? { videoUnavailableTrackId: null }
        : state,
    ),

  setVideoTargetElement: (videoTargetElement) => set({ videoTargetElement }),

  setError: (playbackError) => set({ playbackError, isPlaying: false }),
}));
