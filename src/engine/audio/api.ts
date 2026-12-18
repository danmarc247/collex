import type { SimEvent } from '../../sim/events';
import type { LevelLight, Theme, Zone } from '../../sim/level/schema';

export interface AudioVolumes {
  /** 0..1 each. There is no music channel: the owner supplies music later. */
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
}

export interface AudioMix {
  /** Ambience zone weights, summing to about 1. */
  zones: Partial<Record<Zone, number>>;
  /** 0..1: how much fighting is going on (awake enemies near the player). */
  combat: number;
  /** 0..1 from Run.compliance: louder, brighter world. */
  compliance: number;
  /** 0..1 from Run.friction: wrong, detuned, glitching world. */
  friction: number;
  /** True while a menu or vendor panel is open (duck the world slightly). */
  menu: boolean;
}

/**
 * The Collapse (design bible, section 9, audio architecture), driven once per rendered frame by
 * the game's Collapse timeline. `t` is seconds since the sequence began.
 */
export interface CollapseAudio {
  t: number;
  /** True from the snap on: every channel hard-muted, no tail. */
  cut: boolean;
  /** Reduced motion: a plain fade of the world, no sweeps. */
  reduced: boolean;
}

/** The one audio system. Created once in the root module; survives scene changes. */
export interface AudioEngine {
  /** Resumes the shared AudioContext. Call from the first click or key press. */
  unlock(): Promise<void>;
  readonly unlocked: boolean;
  setVolumes(v: AudioVolumes): void;
  /** New level: theme, depth and the lights that may emit positional hum, buzz and ballast ticks. */
  setScene(theme: Theme, depth: number, lights: readonly LevelLight[]): void;
  /** Once per rendered frame. */
  update(listener: ListenerState, mix: AudioMix, dt: number): void;
  /** Maps simulation events of the last steps to sounds. */
  handle(events: readonly SimEvent[], listener: ListenerState): void;
  /** UI sounds outside the simulation. */
  ui(name: 'hover' | 'click' | 'open' | 'close' | 'deny' | 'equip' | 'tab'): void;
  setPaused(paused: boolean): void;
  /**
   * The Collapse: low-pass the world down to a 28 Hz rumble, sweep a clean sine from 180 Hz to
   * 14,200 Hz, hard-mute on the cut. `null` ends it and restores the normal mix. Optional so test
   * doubles need not implement it.
   */
  collapse?(state: CollapseAudio | null): void;
  /** For tests and the debug overlay: names of ambience layers currently audible. */
  debug(): { layers: number; audible: string[]; context: string };
  dispose(): void;
}
