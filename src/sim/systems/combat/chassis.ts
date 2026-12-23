import type { Entity, World } from 'koota';

interface ChassisCombatRuntimeState {
  momentumStacks: number;
  lastMomentumTick: number;
  capacitorStacks: number;
  lockedTarget: Entity | null;
}

const chassisCombatByWorld = new WeakMap<World, ChassisCombatRuntimeState>();

export const VANGUARD_CLOSE_RANGE_METERS = 3.5;
export const VANGUARD_MOMENTUM_DECAY_STEPS = 240;
export const ARC_CHAIN_RADIUS_METERS = 6.5;
export const ARC_HARMONIC_STACK_THRESHOLD = 4;
export const ARC_HARMONIC_RADIUS_METERS = 4.5;
export const OPTIC_TELEMETRY_RANGE_METERS = 4.0;

export function getChassisCombatState(world: World): ChassisCombatRuntimeState {
  let state = chassisCombatByWorld.get(world);
  if (!state) {
    state = {
      momentumStacks: 0,
      lastMomentumTick: -VANGUARD_MOMENTUM_DECAY_STEPS - 1,
      capacitorStacks: 0,
      lockedTarget: null,
    };
    chassisCombatByWorld.set(world, state);
  }
  return state;
}

export function numericMechanic(mechanics: Readonly<Record<string, number | boolean>>, key: string): number {
  const val = mechanics[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}
