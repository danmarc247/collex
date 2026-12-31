/**
 * Says when a short circuit, a shower of sparks or a breath of steam near the hero can be heard. It reads the same
 * clocks as the shaders, so ear and eye agree. Nothing sounds where nothing is drawn.
 */
import { steamBreathTurn } from '../air/steam';
import type { AirSound } from './airSound';
import type { FaultPlace } from './faultPlaces';
import { turnsOf } from './faultPlaces';
import { dischargeAt, FAULTS, showerAt } from './faults';

export const FAULT_SOUND = {
  /** Metres from the hero. */
  reach: 6.5,
  /** Seconds between two starts, whatever makes them. */
  gap: 0.5,
  /** A longer step in time is a jump, not a picture. */
  jump: 0.3,
} as const;

export interface FaultSoundPlan {
  readonly kind: 'arcs' | 'sparks' | 'steam';
  readonly places: readonly FaultPlace[];
  /** One number for each place, see `sparkThrows`. */
  readonly owns: readonly number[];
  readonly vents: readonly { x: number; z: number; phase: number }[];
}

/** The clocks of the shaders: that of the lights is 0 in calm settings, that of steam stands still. */
export interface AirClocks {
  readonly lightTime: { readonly value: number };
  readonly airTime: { readonly value: number };
}

/** Adds what starts now to `out`. Without `out` nobody listens. */
export type FaultSounds = (clocks: AirClocks, hero: { x: number; z: number }, out?: AirSound[]) => void;

const NAMES = { arcs: 'fault_arc', sparks: 'fault_sparks', steam: 'fault_steam' } as const;

export function createFaultSounds({ kind, places, owns, vents }: FaultSoundPlan): FaultSounds {
  const spots: readonly { x: number; z: number }[] = kind === 'steam' ? vents : places;
  const turns = turnsOf(places);
  let before = Number.NaN;
  let last = Number.NEGATIVE_INFINITY;
  const starts = (i: number, t: number): boolean => {
    if (kind === 'arcs')
      return (
        Math.floor(t / FAULTS.slot) !== Math.floor(before / FAULTS.slot) &&
        dischargeAt(t, turns).turn === places[i]?.turn
      );
    if (kind === 'sparks') return showerAt(t, owns[i] ?? 0).shower !== showerAt(before, owns[i] ?? 0).shower;
    const phase = vents[i]?.phase ?? 0;
    return steamBreathTurn(t, phase) !== steamBreathTurn(before, phase);
  };
  return (clocks, hero, out) => {
    if (!out) return;
    const t = (kind === 'steam' ? clocks.airTime : clocks.lightTime).value;
    const step = t - before;
    if (step > 0 && step <= FAULT_SOUND.jump && !(t - last < FAULT_SOUND.gap)) {
      let nearest = -1;
      let distance: number = FAULT_SOUND.reach;
      for (let i = 0; i < spots.length; i++) {
        const s = spots[i];
        const d = s ? Math.hypot(s.x - hero.x, s.z - hero.z) : Infinity;
        if (d < distance && starts(i, t)) [nearest, distance] = [i, d];
      }
      const s = spots[nearest];
      if (s) {
        out.push({ name: NAMES[kind], x: s.x, z: s.z });
        last = t;
      }
    }
    // Time may start again with a new visit.
    if (step < 0) last = Number.NEGATIVE_INFINITY;
    before = t;
  };
}

/** One breath from the closest opening. No running loop or voice to carry across a change of floor. */
export function createShaftSounds(hot: boolean, mouths: readonly { x: number; z: number }[]): FaultSounds {
  let before = Number.NaN,
    wait = 0.24,
    turn = 0;
  return ({ airTime }, hero, out) => {
    const t = airTime.value,
      dt = t - before;
    before = t;
    if (!out || !(dt > 0 && dt <= FAULT_SOUND.jump)) return;
    wait -= dt;
    if (wait > 0) return;
    let nearest: (typeof mouths)[number] | undefined;
    let range = 6.9;
    for (const mouth of mouths) {
      const d = Math.hypot(mouth.x - hero.x, mouth.z - hero.z);
      if (d < range) {
        range = d;
        nearest = mouth;
      }
    }
    if (!nearest) {
      wait = 0.22;
      return;
    }
    out.push({ name: hot ? 'fault_fire' : 'fault_sump', x: nearest.x, z: nearest.z });
    wait = (hot ? 2.45 : 3.26) + ((++turn * 1.73) % 1.46);
  };
}
