/**
 * Energy back for a dodge in the last moment before a strike. An attack takes part by naming itself with a
 * threat id; hazards, barrels and death blasts have none and pay nothing. Spec: tactical-combat.
 */
import type { Entity } from 'koota';
import type { Level } from '../level';
import { DODGE } from '../tuning';
import { Clock, Player } from '../world/traits';
import { inGrace } from './hitLimits';
import { emit, must, type SimInternal } from './internal';

export interface Spot {
  readonly x: number;
  readonly z: number;
}

interface DodgeCredit {
  readonly level: Level;
  /** Where the latest dodge began, and whether it has paid. */
  from: Spot | null;
  paid: boolean;
  /** Attacks that have paid, oldest first. */
  readonly threats: Set<string>;
}

/** Far more than the attacks that can reach the player within two dodges. */
const REMEMBERED = 64;

const credits = new WeakMap<object, DodgeCredit>();

function creditOf(sim: SimInternal): DodgeCredit {
  let credit = credits.get(sim.world);
  if (credit?.level !== sim.level) {
    credit = { level: sim.level, from: null, paid: false, threats: new Set() };
    credits.set(sim.world, credit);
  }
  return credit;
}

/** Names the strike of `attacker` that began `age` steps ago, so all its parts share one id. */
export const strikeThreat = (sim: SimInternal, attacker: Entity | null, age = 0): string =>
  `strike:${attacker as number | null}:${must(sim.world.get(Clock)).tick - age}`;

export const shotThreat = (shot: Entity): string => `shot:${shot as number}`;

export function noteDodgeStart(sim: SimInternal, at: Spot): void {
  const credit = creditOf(sim);
  credit.from = { x: at.x, z: at.z };
  credit.paid = false;
}

/** Where the running dodge began, while an evaded strike still pays; otherwise null. */
export function preciseDodgeFrom(sim: SimInternal): Spot | null {
  const { sinceDodge } = sim.p;
  if (sinceDodge < 0 || sinceDodge >= DODGE.preciseSteps) return null;
  if (sim.player?.get(Player)?.state !== 'dodge') return null;
  const credit = creditOf(sim);
  return credit.paid ? null : credit.from;
}

/** The running dodge evaded this attack. */
export function creditDodge(sim: SimInternal, threat: string): void {
  if (!preciseDodgeFrom(sim) || inGrace(sim)) return;
  const credit = creditOf(sim);
  if (credit.threats.has(threat)) return;
  credit.threats.add(threat);
  if (credit.threats.size > REMEMBERED) {
    const [oldest] = credit.threats;
    if (oldest) credit.threats.delete(oldest);
  }
  credit.paid = true;
  const pe = must(sim.player);
  const P = must(pe.get(Player));
  const energy = Math.min(P.energyMax - P.energy, P.energyMax * DODGE.preciseRefund);
  if (energy <= 0) return;
  P.energy += energy;
  pe.set(Player, P);
  emit(sim, { type: 'preciseDodge', ...must(credit.from), energy });
}

/**
 * Whether an attack that lands now reaches the player at `at`. When the player has just rolled out of it,
 * the dodge is credited.
 */
export function strikeReaches(
  sim: SimInternal,
  threat: string,
  at: Spot,
  covers: (spot: Spot) => boolean,
): boolean {
  if (covers(at)) return true;
  const from = preciseDodgeFrom(sim);
  if (from && covers(from)) creditDodge(sim, threat);
  return false;
}
