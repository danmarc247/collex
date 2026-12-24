/** A swing keeps the weapon it began with, also when another one is equipped during the wind-up. */
import type { Entity } from 'koota';
import { Player } from '../world/traits';
import type { HeldSwing, SimInternal } from './internal';

type SwingSheet = HeldSwing['sheet'];
type PlayerState = NonNullable<ReturnType<typeof readPlayer>>;
const readPlayer = (e: Entity) => e.get(Player);

const sheetOf = ({ stats, cond, downsides, effects, hasWeapon }: SwingSheet): SwingSheet => ({
  stats,
  cond,
  downsides,
  effects,
  hasWeapon,
});

/** Before a new weapon changes the sheet: remembers the old one for a swing that has not struck yet. */
export function holdSwing(sim: SimInternal): void {
  const P = sim.player?.get(Player);
  if (!P || sim.p.swing || P.state !== 'attack' || P.stateSteps >= sim.p.windup) return;
  sim.p.swing = { weaponClass: P.weaponClass, sheet: sheetOf(sim.p) };
}

/** Runs the strike with the weapon the swing began with. `P` is the caller's record of the player. */
export function strikeWithSwingWeapon(
  sim: SimInternal,
  pe: Entity,
  P: PlayerState,
  strike: () => void,
): void {
  const held = sim.p.swing;
  if (!held) {
    strike();
    return;
  }
  sim.p.swing = null;
  const now = { weaponClass: P.weaponClass, sheet: sheetOf(sim.p) };
  Object.assign(sim.p, held.sheet);
  P.weaponClass = held.weaponClass;
  // Damage reads the class from the entity.
  pe.set(Player, P);
  strike();
  P.weaponClass = now.weaponClass;
  // A level gained by the strike can have built a new sheet already.
  if (sim.p.stats === held.sheet.stats) Object.assign(sim.p, now.sheet);
}
