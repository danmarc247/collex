/** Live tension of the Zone: music, fog, and the short power dip when a boss begins or changes phase. */

import * as THREE from 'three/webgpu';
import type { AudioEngine } from '../../engine/audio/api';
import type { MusicLoopDriver } from '../../engine/audio/musicHook';
import type { PostControls } from '../../engine/look';
import { observeClock, observeWorld } from '../../sim/observations';
import {
  type BossPhase,
  createZoneTensionInput,
  createZoneTensionState,
  sampleLiveZoneTension,
  type TensionBand,
  type ZoneTensionState,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { CameraRig } from '../camera';
import type { FlashLimiter } from '../flashLimiter';
import type { QuarksFx } from '../view/fx/quarks';
import type { Point } from './targets';
import { createTensionMusic } from './tensionMusic';
import type { ZoneTensionTelemetry } from './types';

/** Seconds the power dip of a boss climax lasts. */
const CLIMAX_VFX_DURATION = 1.35;

export interface ZoneTension {
  /** Values of the last update. */
  readonly state: ZoneTensionState;
  /** Once per rendered frame, after camera and views. */
  update(hero: Point, dt: number): void;
  /** Flash, shake, burst and power dip at a place on the ground. */
  triggerClimax(x: number, z: number): void;
  /** A new level brings its own fog and no running dip. */
  levelChanged(): void;
  telemetry(): ZoneTensionTelemetry;
  musicDriver(): MusicLoopDriver;
  setMusicDriver(driver?: MusicLoopDriver | null): void;
  dispose(): void;
}

/** Where the boss stands, or `fallback` without one. */
function bossPosition(sim: Sim, fallback: Point): Point {
  return observeWorld(sim).enemies.find((e) => e.boss)?.position ?? fallback;
}

export function createZoneTension(deps: {
  sim: Sim;
  scene: THREE.Scene;
  controls: PostControls;
  rig: Pick<CameraRig, 'addShake'>;
  screenFlash: FlashLimiter;
  particles: Pick<QuarksFx, 'burst'> | null;
  musicDriver: MusicLoopDriver | null;
  audio?: Pick<AudioEngine, 'notifyTensionState'> | null;
  /** The calm settings and the Camera shake and Screen flash sliders, read when used. */
  settings(): { reducedMotion: boolean; reduceFlashing: boolean; shakeScale: number; flashScale: number };
  /** The Collapse Sequence controls the exposure itself. */
  collapsing(): boolean;
}): ZoneTension {
  const { sim, scene, controls, screenFlash } = deps;
  const input = createZoneTensionInput();
  const state = createZoneTensionState();
  const music = createTensionMusic(deps.musicDriver);
  let climaxTimer = 0;
  let climaxCount = 0;
  let audioInitialized = false;
  let prevBand: TensionBand = 'recon';
  let prevBossPhase: BossPhase = 1;
  let lastFog: THREE.FogExp2 | null = null;
  let baseFogDensity = 0;

  const triggerClimax = (x: number, z: number): void => {
    climaxTimer = CLIMAX_VFX_DURATION;
    climaxCount++;
    const { reducedMotion, reduceFlashing, shakeScale, flashScale } = deps.settings();
    const calm = reducedMotion || reduceFlashing;
    const opacity = (calm ? 0.14 : 0.24) * flashScale;
    if (!reduceFlashing) {
      if (opacity > 0) screenFlash.flash(opacity, 0x9e112b);
      screenFlash.addPulse(calm ? 0.15 : 0.45);
    }
    if (!reducedMotion && shakeScale > 0) deps.rig.addShake(0.16 * shakeScale);
    deps.particles?.burst(x, 1.25, z, 0xff2442, calm ? 10 : 18);
  };

  /** A boss announces itself, starts without announcement, or reaches its next phase. */
  const climaxBegins = (): boolean => {
    if (state.band === 'boss_telegraph') return prevBand !== 'boss_telegraph';
    if (state.band !== 'boss_climax') return false;
    if (prevBand === 'boss_climax') return input.bossPhase > prevBossPhase;
    return prevBand !== 'boss_telegraph';
  };

  const updateFog = (): void => {
    if (scene.fog instanceof THREE.FogExp2) {
      if (scene.fog !== lastFog) {
        lastFog = scene.fog;
        baseFogDensity = scene.fog.density;
      }
      scene.fog.density = baseFogDensity * state.visualHints.fogDensityMult;
    } else lastFog = null;
  };

  const exposureDip = (): number => {
    const { reducedMotion, reduceFlashing } = deps.settings();
    // A sudden darkening and recovery is a flash.
    if (reduceFlashing) return 0;
    if (climaxTimer > 0) {
      const u = 1 - climaxTimer / CLIMAX_VFX_DURATION;
      const amplitude = reducedMotion ? 0.2 : 0.36;
      return Math.sin(Math.min(1, u / 0.45) * Math.PI) * amplitude;
    }
    return state.visualHints.climaxPowerDip ? 0.14 : 0;
  };

  return {
    state,
    update(hero, dt) {
      const inCombatZone = sampleLiveZoneTension(sim, input, state);
      music.update(state, input, inCombatZone);
      if (!audioInitialized || prevBand !== state.band || prevBossPhase !== input.bossPhase) {
        deps.audio?.notifyTensionState?.(state.band, input.bossPhase, {
          x: hero.x,
          z: hero.z,
          azimuth: 0,
          tick: observeClock(sim)?.tick ?? 0,
        });
        audioInitialized = true;
      }
      if (climaxBegins()) {
        const at = bossPosition(sim, hero);
        triggerClimax(at.x, at.z);
      }
      prevBand = state.band;
      prevBossPhase = input.bossPhase;
      climaxTimer = Math.max(0, climaxTimer - dt);
      updateFog();
      if (!deps.collapsing()) controls.setClimaxExposureDip?.(exposureDip());
    },
    triggerClimax,
    levelChanged() {
      audioInitialized = false;
      prevBand = 'recon';
      prevBossPhase = 1;
      lastFog = null;
      climaxTimer = 0;
    },
    telemetry: () => ({
      tension: state.tension,
      band: state.band,
      musicState: music.state,
      floorIndex: input.floorIndex,
      totalFloors: input.totalFloors,
      clearanceRatio: input.clearanceRatio,
      remainingHostiles: input.remainingHostiles,
      awakeEnemies: input.awakeEnemies,
      bossState: input.bossState,
      bossPhase: input.bossPhase,
      climaxVfxActive: climaxTimer > 0 || state.visualHints.climaxPowerDip,
      climaxVfxTriggerCount: climaxCount,
      visualHints: { ...state.visualHints },
      audioHints: { ...state.audioHints },
      musicTransitions: [...music.transitions],
    }),
    musicDriver: music.driver,
    setMusicDriver: music.setDriver,
    dispose() {
      climaxTimer = 0;
      controls.setClimaxExposureDip?.(0);
      music.dispose();
    },
  };
}
