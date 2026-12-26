/** Lightweight live session wrapper around the pure simulation replay recorder. Zero overhead when idle. */
import {
  createReplayRecorder,
  DEFAULT_MAX_REPLAY_FRAMES,
  type ReplayRecorder,
  replayHeaderFromSim,
  serializeReplay,
} from '../../sim/replay';
import type { Actions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';

export interface LiveReplayRecorder {
  readonly active: boolean;
  start(sim: Sim): void;
  capture(step: number, actions: Actions): void;
  exportJson(): string | null;
  reset(): void;
}

export function createLiveReplayRecorder(maxFrames = DEFAULT_MAX_REPLAY_FRAMES): LiveReplayRecorder {
  let recorder: ReplayRecorder | null = null;
  let totalSteps = 0;

  return {
    get active() {
      return recorder !== null;
    },
    start(sim) {
      recorder = createReplayRecorder(replayHeaderFromSim(sim), maxFrames);
      totalSteps = 0;
    },
    capture(step, actions) {
      if (!recorder) return;
      recorder.record(step, actions);
      totalSteps = Math.max(totalSteps, step + 1);
    },
    exportJson() {
      if (!recorder) return null;
      return serializeReplay(recorder.finish(totalSteps));
    },
    reset() {
      recorder = null;
      totalSteps = 0;
    },
  };
}
