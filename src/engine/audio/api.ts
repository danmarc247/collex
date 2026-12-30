import type { SimEvent } from '../../shared/protocol';
import type { BossPhase, LevelLight, TensionBand, Theme, Zone } from '../../shared/worldVocab';
import type { TierName } from '../quality';
export type StoryMood = 'hush' | 'hold' | 'void';
export type UiSoundName =
  | 'typing'
  | 'word'
  | 'hover'
  | 'click'
  | 'open'
  | 'close'
  | 'deny'
  | 'equip'
  | 'tab'
  | 'lowHealth'
  | 'partner';

export interface AudioVolumes {
  /** 0..1 each. The owner's music loops use a separate bus upstream of master. */
  master: number;
  effects: number;
  ambience: number;
}

export interface ListenerState {
  /** Player position on the ground plane. */
  x: number;
  z: number;
  /** Camera azimuth in radians, so left and right match the screen. */
  azimuth: number;
  /** Simulation tick, drives flicker-synced sounds. */
  tick: number;
  /** *Reduce flashing* is on: the tubes dim slowly, so their sound does too. */
  reduceFlashing?: boolean;
  reducedMotion?: boolean;
  /** True when a wall stands between the player and this place. */
  blocked?(x: number, z: number): boolean;
}

export interface AudioMix {
  /** Metres to the nearest awake, living boss; Infinity without one. */
  bossDistance?: number;
  /** That boss is the Sector II capstone, which has its own music loop. */
  capstoneBoss?: boolean;
  /** Ambience zone weights, summing to about 1. */
  zones: Partial<Record<Zone, number>>;
  /** 0..1: how much fighting is going on (awake enemies near the player). */
  combat: number;
  /** 0..1 from Run.compliance: louder, brighter world. */
  compliance: number;
  /** 0..1 from Run.friction: wrong, detuned, glitching world. */
  friction: number;
  /** 0..1 of the player's health; unknown: full. */
  health?: number;
  /** 0 in a passage, 1 in a large hall. */
  openness?: number;
  /** True while a menu or vendor panel is open (duck the world slightly). */
  menu: boolean;
  /** A boss makes its entrance: the world and the sounds of the fight step back. */
  entrance?: boolean;
  /** Optional explicit hub context flag; defaults to `theme === 'hub'` from `setScene`. */
  hub?: boolean;
  /** Finale Silence beat gating: emitter whine, electrical shutoff and still water. */
  finaleSilence?: {
    readonly emitterOn: boolean;
    readonly emitterOff: boolean;
    readonly waterStill: boolean;
  };
  /** Story `#mood:` ambience ducking (`hush`, `hold`, `void`), or null/absent for normal. */
  storyMood?: StoryMood | null;
}

/** The one audio system. Created once in the root module; survives scene changes. */
export interface AudioEngine {
  notifyTensionState?(band: TensionBand, phase: BossPhase, listener: ListenerState): boolean;
  /** Resumes the shared AudioContext. Call from the first click or key press. */
  unlock(): Promise<void>;
  /** Where the owner's music loops connect: before the master volume and limiter. */
  readonly musicInput?: AudioNode;
  readonly context?: BaseAudioContext;
  readonly unlocked: boolean;
  setVolumes(v: AudioVolumes): void;
  /**
   * New level: theme, depth and the lights that may emit positional hum, buzz and ballast ticks.
   * `place` is the tileset id of the level (`white_void`); a hub without one is found by its depth.
   */
  setScene(theme: Theme, depth: number, lights: readonly LevelLight[], place?: string): void;
  /** Makes and loads every sound of the scene set last, behind the loading screen. */
  ready?(): Promise<void>;
  /** Once per rendered frame. */
  update(listener: ListenerState, mix: AudioMix, dt: number): void;
  /** Optional hook to drive the Outpost-04 spatial hub soundscape directly. */
  updateHubSoundscape?(listenerX: number, listenerZ: number, ducked: boolean): void;
  /** Maps simulation events of the last steps to sounds. */
  handle(events: readonly SimEvent[], listener: ListenerState): void;
  /** UI sounds outside the simulation. */
  dialogueVoice?(name: string | null, glyph?: string): void;
  storySfx?(name: string): void;
  /** The sound of a boss at its entrance. It fades when `mix.entrance` ends. */
  entrance?(name: string): void;
  ui(name: UiSoundName): void;
  /** The tier decides how many shared effects run; none until it is called. */
  setTier?(tier: TierName): void;
  /** A sound of the level itself, at its place: steam, sparks, a short circuit. */
  spot?(name: string, x: number, z: number, listener: ListenerState): void;
  /** Review place: plays the generated sound (`null`) or one variant of its recording. */
  audition?(name: string, variant: number | null): boolean;
  setPaused(paused: boolean): void;
  /** For tests and the debug overlay: names of ambience layers currently audible. */
  debug(): { layers: number; audible: string[]; context: string };
  dispose(): void;
}
