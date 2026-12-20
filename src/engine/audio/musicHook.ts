import type { BossPhase, TensionBand } from '../../sim/systems/zoneTension';

/**
 * High-level adaptive music playback state derived from live Zone Tension.
 * Purely a technical state/transition hook awaiting owner-supplied music loops.
 */
export type MusicState = 'ambient' | 'tension' | 'boss_climax' | 'victory';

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
  readonly musicState?: MusicState;
}

export interface MusicStateTransition {
  readonly from: MusicState;
  readonly to: MusicState;
  readonly band: TensionBand;
  readonly tension: number;
  readonly floorIndex: number;
  readonly totalFloors: number;
  readonly bossPhase: BossPhase;
}

/** Pluggable driver contract for owner-supplied adaptive music loops. */
export interface MusicLoopDriver {
  update(state: MusicIntensityState): void;
  onTransition?(transition: MusicStateTransition): void;
  dispose(): void;
}

export interface MusicHookController {
  getDriver(): MusicLoopDriver;
  setDriver(driver?: MusicLoopDriver | null): void;
  update(state: MusicIntensityState): void;
  getLastState(): MusicIntensityState | null;
  getMusicState(): MusicState;
  getTransitionHistory(): readonly MusicStateTransition[];
  dispose(): void;
}

/** Maps a simulation TensionBand and combat-zone flag to the discrete adaptive MusicState. */
export function resolveMusicState(band: TensionBand, inCombatZone = true): MusicState {
  if (!inCombatZone) return 'ambient';
  if (band === 'extraction_relief') return 'victory';
  if (band === 'boss_climax') return 'boss_climax';
  if (band === 'escalating' || band === 'compressed' || band === 'boss_telegraph') return 'tension';
  return 'ambient';
}

/** Default silent no-op driver respecting the zero-music-today rule. */
export function createNoopMusicDriver(): MusicLoopDriver {
  return {
    update(_state: MusicIntensityState): void {},
    onTransition(_transition: MusicStateTransition): void {},
    dispose(): void {},
  };
}

/**
 * Creates a hot-swappable music hook controller.
 * Defaults to a silent no-op driver and replays the most recent state when a new driver is attached.
 */
export function createMusicHookController(initialDriver?: MusicLoopDriver | null): MusicHookController {
  let activeDriver: MusicLoopDriver = initialDriver ?? createNoopMusicDriver();
  let hasState = false;
  let currentMusicState: MusicState = 'ambient';
  const transitions: MusicStateTransition[] = [];

  const lastStateBuf: {
    band: TensionBand;
    tension: number;
    floorIndex: number;
    totalFloors: number;
    bossActive: boolean;
    bossPhase: BossPhase;
    musicState?: MusicState;
  } = {
    band: 'recon',
    tension: 0,
    floorIndex: 1,
    totalFloors: 1,
    bossActive: false,
    bossPhase: 1,
  };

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
      if (hasState) {
        activeDriver.update(lastStateBuf);
      }
    },

    update(state: MusicIntensityState): void {
      const nextMusicState = state.musicState ?? resolveMusicState(state.band);
      const prevMusicState = currentMusicState;

      hasState = true;
      lastStateBuf.band = state.band;
      lastStateBuf.tension = state.tension;
      lastStateBuf.floorIndex = state.floorIndex;
      lastStateBuf.totalFloors = state.totalFloors;
      lastStateBuf.bossActive = state.bossActive;
      lastStateBuf.bossPhase = state.bossPhase;
      if (state.musicState !== undefined) {
        lastStateBuf.musicState = state.musicState;
      } else {
        delete lastStateBuf.musicState;
      }

      if (nextMusicState !== prevMusicState) {
        currentMusicState = nextMusicState;
        const transition: MusicStateTransition = {
          from: prevMusicState,
          to: nextMusicState,
          band: state.band,
          tension: state.tension,
          floorIndex: state.floorIndex,
          totalFloors: state.totalFloors,
          bossPhase: state.bossPhase,
        };
        transitions.push(transition);
        activeDriver.onTransition?.(transition);
      }

      activeDriver.update(lastStateBuf);
    },

    getLastState(): MusicIntensityState | null {
      return hasState ? lastStateBuf : null;
    },

    getMusicState(): MusicState {
      return currentMusicState;
    },

    getTransitionHistory(): readonly MusicStateTransition[] {
      return transitions;
    },

    dispose(): void {
      activeDriver.dispose();
      activeDriver = createNoopMusicDriver();
      hasState = false;
      currentMusicState = 'ambient';
      transitions.length = 0;
    },
  };
}
