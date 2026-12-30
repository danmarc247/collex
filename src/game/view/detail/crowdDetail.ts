import { bandProgress } from './crossfade';

/** Metres from the focus. Narrow to limit the cost of drawing both bodies at once. */
export const CROWD_DETAIL_BAND = { start: 22, end: 26 } as const;
export const CROWD_RANK_FADE_SECONDS = 0.18;

export interface CrowdDetailState {
  initialized: boolean;
  hasFullRank: boolean;
  progress: number;
  from: number;
  elapsed: number;
  fading: boolean;
}

export function createCrowdDetailState(): CrowdDetailState {
  return {
    initialized: false,
    hasFullRank: false,
    progress: 0,
    from: 0,
    elapsed: 0,
    fading: false,
  };
}

/** Progress from full detail (0) to crowd detail (1), with time-based changes when rank is lost. */
export function updateCrowdDetail(
  state: CrowdDetailState,
  distance: number,
  hasFullRank: boolean,
  dt: number,
  reducedMotion: boolean,
): number {
  const distanceProgress = bandProgress(distance, CROWD_DETAIL_BAND.start, CROWD_DETAIL_BAND.end);
  if (!state.initialized) {
    state.initialized = true;
    state.hasFullRank = hasFullRank;
    state.progress = hasFullRank ? distanceProgress : 1;
    return state.progress;
  }

  if (state.hasFullRank !== hasFullRank) {
    state.hasFullRank = hasFullRank;
    state.from = state.progress;
    state.elapsed = 0;
    state.fading = !reducedMotion;
    if (!state.fading) state.progress = hasFullRank ? distanceProgress : 1;
  }

  if (!state.fading) {
    state.progress = hasFullRank ? distanceProgress : 1;
    return state.progress;
  }

  state.elapsed = Math.min(CROWD_RANK_FADE_SECONDS, state.elapsed + Math.max(0, dt));
  const target = hasFullRank ? distanceProgress : 1;
  const t = state.elapsed / CROWD_RANK_FADE_SECONDS;
  state.progress = state.from + (target - state.from) * t;
  if (state.elapsed >= CROWD_RANK_FADE_SECONDS) {
    state.progress = target;
    state.fading = false;
  }
  return state.progress;
}
