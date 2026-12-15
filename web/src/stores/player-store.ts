import { create } from "zustand";
import { musicApi } from "@/lib/api-client";
import type { PlaybackSource, TrackSummary } from "@/types/music";
import type { RepeatMode } from "@/types/player";

interface PlayerStore {
  playbackUserId: string | null;
  playbackRequestId: number;
  currentTrack: TrackSummary | null;
  currentSource: PlaybackSource | null;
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

  playTrack: (
    track: TrackSummary,
    newQueue?: TrackSummary[],
    options?: { startAt?: number; autoplay?: boolean },
  ) => Promise<void>;
  restoreTrack: (track: TrackSummary, positionSec: number) => Promise<void>;
  setPlaybackUser: (userId: string) => void;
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
  setError: (message: string | null) => void;
}

function isPlayableSource(source: PlaybackSource | null): boolean {
  if (!source?.playable) return false;
  return Boolean(source.streamUrl || (source.mode === "youtube_iframe" && source.videoId));
}

export const usePlayerStore = create<PlayerStore>((set, get) => ({
  playbackUserId: null,
  playbackRequestId: 0,
  currentTrack: null,
  currentSource: null,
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

  playTrack: async (track, newQueue, options) => {
    const state = get();
    const playbackRequestId = state.playbackRequestId + 1;
    const queue = newQueue ?? (state.queue.length > 0 ? state.queue : [track]);
    let idx = queue.findIndex((t) => t.id === track.id);
    const updatedQueue = idx === -1 ? [...queue, track] : queue;
    if (idx === -1) idx = updatedQueue.length - 1;
    const requestedStart = Math.max(0, options?.startAt ?? 0);
    const trackDuration = track.durationSec ?? 0;
    const startAt =
      trackDuration > 0
        ? Math.min(requestedStart, Math.max(0, trackDuration - 1))
        : requestedStart;

    set({
      playbackRequestId,
      currentTrack: track,
      currentSource: null,
      queue: updatedQueue,
      currentIndex: idx,
      isPlaying: false,
      currentTime: startAt,
      duration: trackDuration,
      loadingSource: true,
      playbackError: null,
      seekTarget: startAt,
    });

    try {
      const source = await musicApi.getSources(track.id);
      if (get().playbackRequestId !== playbackRequestId) return;

      if (!isPlayableSource(source)) {
        set({
          currentSource: source,
          loadingSource: false,
          isPlaying: false,
          seekTarget: null,
          playbackError:
            source.reason ?? "No licensed playback source available for this track",
        });
        return;
      }

      set({
        currentSource: source,
        loadingSource: false,
        isPlaying: options?.autoplay ?? true,
        playbackError: null,
      });
    } catch {
      if (get().playbackRequestId !== playbackRequestId) return;
      set({
        loadingSource: false,
        isPlaying: false,
        seekTarget: null,
        playbackError: "Failed to verify playback source",
      });
    }
  },

  restoreTrack: async (track, positionSec) => {
    if (get().currentTrack) return;
    await get().playTrack(track, [track], {
      startAt: positionSec,
      autoplay: false,
    });
  },

  setPlaybackUser: (userId) => {
    if (get().playbackUserId === userId) return;
    set({
      playbackUserId: userId,
      playbackRequestId: get().playbackRequestId + 1,
      currentTrack: null,
      currentSource: null,
      queue: [],
      currentIndex: -1,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      loadingSource: false,
      playbackError: null,
      seekTarget: null,
      sleepTimerEndsAt: null,
    });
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
    set({
      isPlaying: !isPlaying,
      ...(isPlaying ? {} : { playbackRequestId: get().playbackRequestId + 1 }),
    });
  },

  setIsPlaying: (isPlaying) =>
    set((state) => ({
      isPlaying,
      ...(isPlaying && !state.isPlaying
        ? { playbackRequestId: state.playbackRequestId + 1 }
        : {}),
    })),

  next: async () => {
    const { queue, currentIndex, shuffle, repeat, playIndex } = get();
    if (queue.length === 0) return;

    if (repeat === "one" && currentIndex >= 0) {
      set((state) => ({
        seekTarget: 0,
        isPlaying: true,
        playbackRequestId: state.playbackRequestId + 1,
      }));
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

  setError: (playbackError) => set({ playbackError, isPlaying: false }),
}));
