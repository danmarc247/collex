import { type GameHooks, stats } from '../hooks';

/** The test hooks before the game is ready: they do nothing, and `snapshot()` says why. */
export function createPendingHooks(): GameHooks {
  return {
    ready: false,
    error: null,
    faults: 0,
    snapshot: () => {
      throw new Error('not ready');
    },
    step: () => {},
    frame: async () => {},
    setActions: () => {},
    setCamera: async () => {},
    bench: async () => ({
      adaptiveScale: 1,
      simStepMs: stats([]),
      renderedFrames: 0,
      peakDrawCalls: 0,
      cpuMs: stats([]),
      frameMs: stats([]),
      gpuMs: 'not available',
      drawCalls: 0,
      triangles: 0,
    }),
    probe: () => ({ enemy: null, stations: [], exitOpen: false, openStation: null }),
    save: async () => {},
  };
}
