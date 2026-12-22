import { sheetWeaponDamage } from '../sheetNumbers';
import { Player } from '../traits';
import { run, type SimInternal } from './internal';

/** Flat weapon damage for the current equipment, scaled by K-04's character level. */
export function weaponDamage(sim: SimInternal): number {
  const P = sim.player ? sim.player.get(Player) : undefined;
  return sheetWeaponDamage(sim.p.stats, run(sim.world).level, P?.weaponClass ?? 'baton', sim.p.hasWeapon);
}
