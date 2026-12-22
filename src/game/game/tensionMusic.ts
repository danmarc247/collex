/** Tells the music about the tension of the Zone, only when something it can hear has changed. */
import {
  createMusicHookController,
  type MusicIntensityState,
  type MusicLoopDriver,
  type MusicState,
  type MusicStateTransition,
  resolveMusicState,
} from '../../engine/audio/musicHook';
import type { ZoneTensionInput, ZoneTensionState } from '../../sim/systems/zoneTension';

type Mutable<T> = { -readonly [K in keyof T]-?: T[K] };

export interface TensionMusic {
  update(
    state: Pick<ZoneTensionState, 'band' | 'tension'>,
    input: Required<Pick<ZoneTensionInput, 'floorIndex' | 'totalFloors' | 'bossPhase'>>,
    inCombatZone: boolean,
  ): void;
  readonly state: MusicState;
  readonly transitions: readonly MusicStateTransition[];
  driver(): MusicLoopDriver;
  setDriver(driver?: MusicLoopDriver | null): void;
  dispose(): void;
}

export function createTensionMusic(driver: MusicLoopDriver | null): TensionMusic {
  const hook = createMusicHookController(driver);
  /** What the music heard last; the same object every time. */
  const told: Mutable<MusicIntensityState> = {
    band: 'recon',
    tension: 0,
    floorIndex: 1,
    totalFloors: 1,
    bossActive: false,
    bossPhase: 1,
    musicState: 'ambient',
  };
  let toldOnce = false;

  return {
    update({ band, tension }, { floorIndex, totalFloors, bossPhase }, inCombatZone) {
      const musicState = resolveMusicState(band, inCombatZone);
      const bossActive = band === 'boss_climax';
      if (
        toldOnce &&
        told.band === band &&
        told.tension === tension &&
        told.floorIndex === floorIndex &&
        told.totalFloors === totalFloors &&
        told.bossActive === bossActive &&
        told.bossPhase === bossPhase &&
        told.musicState === musicState
      ) {
        return;
      }
      toldOnce = true;
      told.band = band;
      told.tension = tension;
      told.floorIndex = floorIndex;
      told.totalFloors = totalFloors;
      told.bossActive = bossActive;
      told.bossPhase = bossPhase;
      told.musicState = musicState;
      hook.update(told);
    },
    get state() {
      return hook.getMusicState();
    },
    get transitions() {
      return hook.getTransitionHistory();
    },
    driver: () => hook.getDriver(),
    setDriver: (next) => hook.setDriver(next),
    dispose: () => hook.dispose(),
  };
}
