import type { BossPhase, TensionBand } from '../../sim/systems/zoneTension';

/**
 * Snapshot passed to any pluggable music loop driver when zone tension changes.
 * Today the game ships zero music (GAME.md); this hook keeps loop integration zero-refactor later.
 */
export interface MusicIntensityState {
  readonly band: TensionBand;
  readonly tension: number;
  readonly floorIndex: number;
  readonly totalFloors: number;
  readonly bossActive: boolean;
  readonly bossPhase: BossPhase;
}

/** Pluggable driver contract for owner-supplied adaptive music loops. */
export interface MusicLoopDriver {
  update(state: MusicIntensityState): void;
  dispose(): void;
}

export interface MusicHookController {
  getDriver(): MusicLoopDriver;
  setDriver(driver?: MusicLoopDriver | null): void;
  update(state: MusicIntensityState): void;
  getLastState(): MusicIntensityState | null;
  dispose(): void;
}

/** Default silent no-op driver respecting the zero-music-today rule. */
export function createNoopMusicDriver(): MusicLoopDriver {
  return {
    update(_state: MusicIntensityState): void {},
    dispose(): void {},
  };
}

/**
 * Creates a hot-swappable music hook controller.
 * Defaults to a silent no-op driver and replays the most recent state when a new driver is attached.
 */
export function createMusicHookController(initialDriver?: MusicLoopDriver | null): MusicHookController {
  let activeDriver: MusicLoopDriver = initialDriver ?? createNoopMusicDriver();
  let lastState: MusicIntensityState | null = null;

  return {
    getDriver(): MusicLoopDriver {
      return activeDriver;
    },

    setDriver(driver?: MusicLoopDriver | null): void {
      const nextDriver = driver ?? createNoopMusicDriver();
      if (nextDriver !== activeDriver) {
        activeDriver.dispose();
        activeDriver = nextDriver;
      }
      if (lastState !== null) {
        activeDriver.update(lastState);
      }
    },

    update(state: MusicIntensityState): void {
      lastState = state;
      activeDriver.update(state);
    },

    getLastState(): MusicIntensityState | null {
      return lastState;
    },

    dispose(): void {
      activeDriver.dispose();
      activeDriver = createNoopMusicDriver();
      lastState = null;
    },
  };
}
