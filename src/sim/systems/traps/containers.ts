import { round4 } from '../../math/rounding';
import { igniteSlagCanister } from '../slagFuse';
import { damageCover } from './cover';
import { addCoolantPool } from './create';
import { applyUnitBurnBuildup, applyUnitDamage } from './damage';
import { HAZARD_TUNING } from './tuning.data';
import type { CoolantPool, SlagCanister, TrapSimState } from './types';

/** Detonates a slag canister now, damaging units & cover and lighting the fuse of canisters in reach. */
export function detonateSlagCanister(state: TrapSimState, canister: SlagCanister): void {
  if (canister.detonated) return;
  canister.detonated = true;
  canister.hp = 0;
  canister.fuseSteps = -1;

  const affectedUnitIds: string[] = [];
  const chainedCanisterIds: string[] = [];

  for (const unit of state.units) {
    if (!unit.alive) continue;
    const dist = Math.hypot(unit.x - canister.x, unit.z - canister.z);
    if (dist > canister.blastRadius + unit.radius) continue;
    affectedUnitIds.push(unit.id);
    applyUnitDamage(state, unit, canister.damage, 'slag', canister.id);
    applyUnitBurnBuildup(state, unit, canister.burnBuildup, canister.id);
  }

  for (const cover of state.covers) {
    if (cover.integrity === 'destroyed') continue;
    const dist = Math.hypot(cover.x - canister.x, cover.z - canister.z);
    if (dist <= canister.blastRadius + cover.radius) {
      damageCover(state, cover.id, canister.damage);
    }
  }

  for (const conduit of state.coolantConduits) {
    if (conduit.ruptured) continue;
    const dist = Math.hypot(conduit.x - canister.x, conduit.z - canister.z);
    if (dist <= canister.blastRadius + conduit.radius) {
      damageCoolantConduit(state, conduit.id, canister.damage);
    }
  }

  for (const other of state.slagCanisters) {
    if (other.id === canister.id || other.detonated) continue;
    const dist = Math.hypot(other.x - canister.x, other.z - canister.z);
    if (dist > canister.blastRadius + other.radius) continue;

    other.ignitionBuildup = round4(other.ignitionBuildup + HAZARD_TUNING.slag.chainIgnitionBuildup);
    if (
      other.ignitionBuildup >= other.ignitionThreshold &&
      igniteSlagCanister(state, other, HAZARD_TUNING.slag.chainFuseSteps)
    ) {
      chainedCanisterIds.push(other.id);
    }
  }

  state.events.push({
    type: 'slagDetonated',
    canisterId: canister.id,
    x: canister.x,
    z: canister.z,
    radius: canister.blastRadius,
    damage: canister.damage,
    affectedUnitIds,
    chainedCanisterIds,
  });

  state.events.push({
    type: 'paintDrop',
    sourceId: canister.id,
    x: canister.x,
    z: canister.z,
    radius: canister.blastRadius,
    paint: HAZARD_TUNING.slag.paint,
  });
}

/** Applies weapon/hazard damage to an explosive slag canister; at zero HP its fuse burns. True when this lit it. */
export function damageSlagCanister(state: TrapSimState, canisterId: string, amount: number): boolean {
  const canister = state.slagCanisters.find((c) => c.id === canisterId);
  if (!canister || canister.detonated || amount <= 0) return false;
  canister.hp = Math.max(0, round4(canister.hp - amount));
  return canister.hp <= 0 && igniteSlagCanister(state, canister, HAZARD_TUNING.slag.fuseSteps);
}

/** Applies weapon/hazard damage to a coolant conduit; ruptures into a freezing coolant pool when breached. */
export function damageCoolantConduit(
  state: TrapSimState,
  conduitId: string,
  amount: number,
): CoolantPool | null {
  const conduit = state.coolantConduits.find((c) => c.id === conduitId);
  if (!conduit || conduit.ruptured || amount <= 0) return null;
  conduit.hp = Math.max(0, round4(conduit.hp - amount));
  if (conduit.hp > 0) return null;

  conduit.ruptured = true;
  const pool = addCoolantPool(state, {
    sourceId: conduit.id,
    x: conduit.x,
    z: conduit.z,
    radius: conduit.poolRadius,
    durationSteps: conduit.poolDurationSteps,
    speedMult: conduit.speedMult,
    coldBuildupPerStep: conduit.coldBuildupPerStep,
  });

  state.events.push({
    type: 'coolantRuptured',
    conduitId: conduit.id,
    poolId: pool.id,
    x: conduit.x,
    z: conduit.z,
    radius: pool.radius,
    durationSteps: pool.totalSteps,
  });

  state.events.push({
    type: 'paintDrop',
    sourceId: conduit.id,
    x: conduit.x,
    z: conduit.z,
    radius: pool.radius,
    paint: HAZARD_TUNING.coolant.paint,
  });

  return pool;
}
