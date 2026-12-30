/** How a drone hangs in the air: tilted, dead still, then put right in one jerk. Pure, for drones.ts. */
import { ENEMY_STATS } from '../../../../sim/tuning';
import type { Times } from './attack';
import type { DroneTilt } from './droneTilt';
import type { Flier, Hung } from './fliers';
import { strikeInto, type Twitch, twitch } from './rhythm';
import { TEMPOS, type Tempo } from './tempo';

const TILTS: Twitch = { every: 1.15, takes: 0.07, still: 0.22 };
const DROPS: Twitch = { every: 1.7, takes: 0.06, still: 0.3 };
const TILT = { pitch: 0.2, roll: 0.44, lift: 0.1 } as const;
const HIT = { pitch: -0.4, roll: 0.62, lift: -0.06 } as const;
/** Drawn back, the blow, and where it runs out. It takes them in turn: nose first, or rolled over on its edge. */
const ATTACKS = [
  {
    coil: { pitch: -0.62, roll: 0.24, lift: 0.1 },
    blow: { pitch: 0.6, roll: -0.1, lift: -0.1 },
    after: { pitch: 0.82, roll: -0.2, lift: -0.12 },
  },
  {
    coil: { pitch: -0.45, roll: -0.95, lift: 0.12 },
    blow: { pitch: 0.4, roll: 0.62, lift: -0.06 },
    after: { pitch: 0.3, roll: 1.05, lift: -0.02 },
  },
] as const;

/** `steps`: since the state began. `calm`: reduced motion. `turn`: number of its attack. */
export function droneStance(
  out: DroneTilt,
  time: number,
  seed: number,
  state: string,
  steps: number,
  calm: boolean,
  tempo: Tempo = TEMPOS[0] as Tempo,
  turn = 0,
  times: Times = ENEMY_STATS.drone,
): DroneTilt {
  const { windup, active, recover } = times;
  // Left by a body with ways of its own.
  if (out.yaw !== undefined) out.yaw = out.open = out.left = out.ahead = 0;
  // Frozen, it is stuck in one tilt of its own.
  let t = state === 'frozen' ? 0 : time;
  if (tempo.ticks) t = Math.floor(t * tempo.ticks) / tempo.ticks;
  const at = (n: number, how: Twitch) =>
    calm ? 0 : twitch(t, (seed + n) % 1, how.every * tempo.every, how.takes * tempo.quick, how.still);
  out.pitch = TILT.pitch * at(0, TILTS);
  out.roll = TILT.roll * at(0.41, TILTS);
  out.lift = TILT.lift * at(0.77, DROPS);
  if (tempo.drift && !calm) {
    out.roll += tempo.drift * 5 * Math.sin(t * 1.3 + seed * 6);
    out.pitch += tempo.drift * 3 * Math.sin(t * 0.9 + seed * 9);
  }
  const to = (goal: Readonly<DroneTilt>, k: number) => {
    out.pitch += (goal.pitch - out.pitch) * k;
    out.roll += (goal.roll - out.roll) * k;
    out.lift += (goal.lift - out.lift) * k;
  };
  const { coil, blow, after } = ATTACKS[turn % ATTACKS.length] as (typeof ATTACKS)[number];
  if (state === 'windup')
    to(coil, tempo.coil(Math.min(1, steps / windup / Math.min(0.52, 0.35 * tempo.takes))));
  else if (state === 'strike') {
    to(coil, 1);
    to(blow, strikeInto((steps + 1) / Math.max(1, active), 0.6));
  } else if (state === 'recover') {
    const x = Math.min(1, steps / recover);
    const back = tempo.back(Math.max(0, (x - tempo.stays) / (1 - tempo.stays)));
    to(blow, 1 - back);
    to(after, strikeInto(x, 0.2) * (1 - back));
  } else if (state === 'stagger' && !calm) to(HIT, 1 - strikeInto((steps - 8) / 8, 0.5));
  return out;
}

/** The same for a body of its own build. `goes`: 0 to 1, how fast it is on its way. */
export function flierStance(
  out: DroneTilt,
  flier: Flier,
  time: number,
  seed: number,
  state: string,
  steps: number,
  calm: boolean,
  tempo: Tempo = TEMPOS[0] as Tempo,
  turn = 0,
  goes = 0,
  times: Times = ENEMY_STATS.drone,
): DroneTilt {
  const p = _hung;
  if (calm || state === 'dead') p.pitch = p.roll = p.lift = p.yaw = p.open = 0;
  else flier.hang(p, state === 'frozen' ? 0 : time, seed, goes);
  const { coil, blow, after } = flier.attacks[turn % flier.attacks.length] as Flier['attacks'][number];
  const { windup, active, recover } = times;
  if (state === 'windup')
    toward(p, coil, tempo.coil(Math.min(1, steps / windup / Math.min(0.52, 0.35 * tempo.takes))));
  else if (state === 'strike') {
    toward(p, coil, 1);
    toward(p, blow, strikeInto((steps + 1) / Math.max(1, active), 0.6));
  } else if (state === 'recover') {
    const x = Math.min(1, steps / recover);
    const back = tempo.back(Math.max(0, (x - tempo.stays) / (1 - tempo.stays)));
    toward(p, blow, 1 - back);
    toward(p, after, strikeInto(x, 0.2) * (1 - back));
  } else if (state === 'stagger' && !calm) toward(p, flier.hurt, 1 - strikeInto((steps - 8) / 8, 0.5));
  out.pitch = p.pitch;
  out.roll = p.roll;
  out.yaw = p.yaw;
  out.open = p.open;
  // The point it hangs from stays; what is below swings.
  out.left = flier.pivot * Math.sin(p.roll);
  out.ahead = -flier.pivot * Math.sin(p.pitch);
  out.lift = p.lift + flier.pivot * (1 - Math.cos(p.roll) * Math.cos(p.pitch));
  return out;
}

const _hung: Hung = { pitch: 0, roll: 0, lift: 0, yaw: 0, open: 0 };
function toward(p: Hung, goal: Hung, k: number): void {
  p.pitch += (goal.pitch - p.pitch) * k;
  p.roll += (goal.roll - p.roll) * k;
  p.lift += (goal.lift - p.lift) * k;
  p.yaw += (goal.yaw - p.yaw) * k;
  p.open += (goal.open - p.open) * k;
}

/** Share of a drone's tilt for a caster that floats: it leans from the floor, so the same angle carries it farther. */
const CASTER = 0.5;

/** A heretic without legs: too still to twitch, it rears back for the cast and drops into it. */
export function casterStance(
  out: DroneTilt,
  state: string,
  steps: number,
  tempo?: Tempo,
  turn?: number,
  flier?: Flier | null,
  time = 0,
  seed = 0,
  calm = true,
  goes = 0,
): DroneTilt {
  if (flier)
    return flierStance(out, flier, time, seed, state, steps, calm, tempo, turn, goes, ENEMY_STATS.heretic);
  droneStance(out, 0, 0, state, steps, true, tempo, turn, ENEMY_STATS.heretic);
  out.pitch *= CASTER;
  out.roll *= CASTER;
  return out;
}

/** Enemies remembered before it starts again. */
const MOST = 1024;

/** Counts the attacks of figures that have no memory of their own. */
export class Turns {
  private readonly of = new Map<number, number>();
  private readonly was = new Set<number>();

  /** Number of the attack `ent` is in, or was in last. */
  turn(ent: number, state: string): number {
    const n = this.of.get(ent) ?? 0;
    const winds = state === 'windup';
    if (winds === this.was.has(ent)) return n;
    if (winds) this.was.add(ent);
    else this.was.delete(ent);
    if (!winds) return n;
    // Only whose turn it is gets lost.
    if (this.of.size >= MOST) this.of.clear();
    this.of.set(ent, n + 1);
    return n + 1;
  }
}
