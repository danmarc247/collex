import type { Entity } from 'koota';
import type { DropRoll } from '../items';
import { MAX_STIMS } from '../items/types';
import { walkable } from '../nav';
import { Drop, Health, Player, Position, PrevPosition } from '../traits';
import { PICKUP } from '../tuning';
import { emit, inventory, must, type SimInternal } from './internal';

/** Auto-vacuum radius in metres for currency drops (Scrip, Alloy & Bolts, Cipher Keys). */
export const CURRENCY_VACUUM_RADIUS = 2.5;

/** Spawns drop entities scattered around a point on walkable floor and emits drop events. */
export function spawnDrops(sim: SimInternal, x: number, z: number, rolls: readonly DropRoll[]): Entity[] {
  const out: Entity[] = [];
  const rng = sim.rng.loot;
  for (const roll of rolls) {
    let px = x;
    let pz = z;
    for (let t = 0; t < 4; t++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0.3, PICKUP.scatter);
      const cx = x + Math.sin(a) * d;
      const cz = z + Math.cos(a) * d;
      if (walkable(sim.nav, cx, cz)) {
        px = cx;
        pz = cz;
        break;
      }
    }
    const e = sim.world.spawn(
      Drop({ what: roll.what, amount: roll.amount, tier: roll.tier, item: roll.item, age: 0 }),
      Position({ x: px, z: pz }),
      PrevPosition({ x: px, z: pz }),
    );
    out.push(e);
    emit(sim, { type: 'drop', entity: e as number, x: px, z: pz, tier: roll.tier, what: roll.what });
  }
  return out;
}

/**
 * Ages drops and auto-collects currency drops within CURRENCY_VACUUM_RADIUS (plus detection)
 * and stims within magnet range. Gear/equipment (`item`) drops remain strictly manual pickup.
 */
export function pickupStep(sim: SimInternal): void {
  const pe = sim.player;
  const pp = pe ? pe.get(Position) : undefined;
  const alive = pe ? must(pe.get(Health)).hp > 0 && must(pe.get(Player)).state !== 'dead' : false;
  const detect = Math.max(0, sim.p.stats.detection ?? 0) * 0.1;
  const inv = inventory(sim.world);
  for (const e of sim.world.query(Drop, Position)) {
    const d = must(e.get(Drop));
    d.age++;
    e.set(Drop, d);
    if (!pp || !alive || d.age < PICKUP.minAge) continue;
    const pos = must(e.get(Position));
    const dist = Math.hypot(pos.x - pp.x, pos.z - pp.z);
    if (sim.noPickup.has(e)) {
      if (dist > PICKUP.magnet + 0.4) sim.noPickup.delete(e);
      continue;
    }
    if (d.what === 'item') continue;
    if (d.what === 'stim') {
      if (dist > PICKUP.magnet + detect) continue;
      if (inv.stims >= MAX_STIMS) continue;
      inv.stims = Math.min(MAX_STIMS, inv.stims + d.amount);
    } else {
      if (dist > CURRENCY_VACUUM_RADIUS + detect) continue;
      if (d.what === 'scrip') inv.currencies.scrip += d.amount;
      else if (d.what === 'tape') inv.currencies.tape += d.amount;
      else if (d.what === 'redaction') inv.currencies.redactions += d.amount;
      else continue;
    }
    emit(sim, { type: 'pickup', what: d.what, amount: d.amount, item: d.item, x: pos.x, z: pos.z });
    sim.noPickup.delete(e);
    e.destroy();
  }
}
