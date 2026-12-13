import type { TrackSummary } from './music';

export type RepeatMode = 'off' | 'one' | 'all';

export interface PlayerState {
  currentTrack: TrackSummary | null;
  queue: TrackSummary[];
  isPlaying: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
}
