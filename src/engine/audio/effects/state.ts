/**
 * What the shared effects do, as pure functions of the game: reverb follows the place, the filter follows health
 * and halts, the phaser follows Friction and big moments. The nodes are in `chain.ts`.
 */
import type { TierName } from '../../quality';
import type { ZoneCharacter } from '../layers';
import { clamp01 } from '../spatial';
import { PLACE_AIR, PLAIN_AIR, type PlaceAir } from './placeAir.data';

/** `simple` leaves out the phaser. */
export type EffectLevel = 'off' | 'simple' | 'full';

export const effectLevelFor = (tier: TierName): EffectLevel =>
  tier === 'minimal' ? 'off' : tier === 'low' ? 'simple' : 'full';

/** Hz, shares and seconds. */
export const EFFECTS = {
  /** An open filter. */
  open: 20000,
  /** Share of health below which the world begins to close, and the lowest cutoff at none. */
  weak: 0.35,
  weakest: 1900,
  menu: 1500,
  halt: 850,
  /** Friction at which the phaser is first heard, and its share at full Friction. */
  frictionFrom: 0.25,
  frictionWet: 0.45,
  sweepWet: 0.8,
  /** Range of the lowest notch during a sweep. */
  phaseLow: 280,
  phaseHigh: 3400,
  /** Return of the short broken echo. */
  echo: 0.55,
  /** Seconds of the sweep when a boss appears and falls, and how long the filter stays open then. */
  bossSweep: 1.4,
  release: 2.2,
} as const;

export interface EffectInput {
  /** Blended from the room types around the player. */
  character: Readonly<ZoneCharacter>;
  place: string | undefined;
  /** 0 a passage, 1 a large hall; unknown: as the room type says. */
  openness: number | undefined;
  /** 0..1 */
  health: number;
  menu: boolean;
  halt: boolean;
  friction: number;
  /** *Reduce flashing* or *Reduced motion*. */
  calm: boolean;
  /** 0..1, depth of a running sweep, and the way it has come. */
  sweep: number;
  glide: number;
  /** 0..1 after the last blow on a boss. */
  release: number;
}

export interface EffectTargets {
  hall: number;
  room: number;
  preDelay: number;
  metal: number;
  delay: number;
  damp: number;
  cutoff: number;
  phase: number;
  phaseHz: number;
  phaseRate: number;
  /** Share of every sound of the world that enters the broken echo, and the level of its return. */
  stutter: number;
  echo: number;
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t;
/** Between two frequencies as the ear counts. */
const mixHz = (from: number, to: number, t: number) => from * (to / from) ** t;
const smooth = (t: number) => t * t * (3 - 2 * t);

export function effectTargets(s: Readonly<EffectInput>, out = {} as EffectTargets): EffectTargets {
  const place: PlaceAir = PLACE_AIR[s.place as keyof typeof PLACE_AIR] ?? PLAIN_AIR;
  const c = s.character;
  const known = s.openness !== undefined;
  const wide = clamp01(s.openness ?? 0);
  out.hall = c.hall * place.wet * (known ? mix(0.45, 1.1, wide) : 1);
  out.room = c.room * place.wet * (known ? mix(1.6, 0.75, wide) : 1);
  out.preDelay = Math.min(
    0.2,
    c.preDelay * (known ? mix(0.35, 1.3, wide) : 1) + place.late * (known ? wide : 1),
  );
  out.metal = c.metal;
  out.delay = c.delay;
  out.damp = place.damp;

  const hurt = 1 - clamp01(s.health / EFFECTS.weak);
  let cutoff = mixHz(EFFECTS.open, EFFECTS.weakest, hurt * (1 - clamp01(s.release)));
  if (s.menu) cutoff = Math.min(cutoff, EFFECTS.menu);
  if (s.halt) cutoff = Math.min(cutoff, EFFECTS.halt);
  out.cutoff = cutoff;

  const wrong = smooth(clamp01((s.friction - EFFECTS.frictionFrom) / (1 - EFFECTS.frictionFrom)));
  const sweep = s.calm ? 0 : clamp01(s.sweep);
  out.phase = Math.max(wrong * EFFECTS.frictionWet, sweep * EFFECTS.sweepWet);
  out.phaseHz = mixHz(EFFECTS.phaseLow, EFFECTS.phaseHigh, sweep > 0 ? clamp01(s.glide) : 0.35);
  out.phaseRate = mix(0.06, 0.17, wrong);
  out.stutter = place.signal;
  out.echo = EFFECTS.echo * (s.calm ? 0.5 : 1);
  return out;
}

const REST = { depth: 0, glide: 0 };
/** A sweep of `length` seconds: how deep it is at `age`, and how far the notches have travelled. */
export function sweepAt(age: number, length: number): { depth: number; glide: number } {
  if (!(age >= 0 && age < length)) return REST;
  const u = age / length;
  return { depth: Math.sin(Math.PI * u ** 0.75) ** 2, glide: 1 - (1 - u) ** 2 };
}

/** Level of the reverb send against the dry sound: far away more room than sound arrives. */
export const wetFor = (attenuation: number): number => 1 + (1 - clamp01(attenuation)) * 1.2;

export interface BossWatch {
  distance: number;
  /** Tick of the last death of an elite enemy. */
  deathTick: number;
  cue?: 'enter' | 'fall';
}

/** Tells the moment a boss is there and the moment it falls, from its distance (`Infinity`: none). */
export function watchBoss(was: BossWatch, distance: number, died: boolean, tick: number): BossWatch {
  const deathTick = died ? tick : was.deathTick;
  const there = Number.isFinite(distance);
  const before = Number.isFinite(was.distance);
  const fell = before && !there && tick - deathTick >= 0 && tick - deathTick <= 30;
  const cue = there && !before ? 'enter' : fell ? 'fall' : undefined;
  return { distance, deathTick, ...(cue && { cue }) };
}

/** `clean` passes no effect. `behind` is one shared darker way for sounds behind a wall. */
export type Bus = 'clean' | 'world' | 'behind' | 'broken';

const CLEAN =
  /telegraph|klaxon|_warn(ing)?$|_alarm$|^power_sag$|^entrance_|^bark|^hit_player$|^playerDeath$|^precise_dodge$|^dodge$/i;

/**
 * Sends nothing to the reverb and the delay: their returns run through the effects. Warnings, boss entrances
 * and, with `interfaceSound`, everything played without a listener.
 */
export const staysDry = (name: string, interfaceSound = false): boolean => interfaceSound || CLEAN.test(name);

export function busFor(name: string, positional: boolean, blocked: boolean, level: EffectLevel): Bus {
  if (level === 'off' || CLEAN.test(name)) return 'clean';
  if (name.startsWith('break_')) return 'broken';
  // Interface, story and everything else without a place.
  if (!positional) return 'clean';
  if (blocked) return 'behind';
  return name.startsWith('fault_') ? 'broken' : 'world';
}
