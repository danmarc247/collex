/**
 * Shared combat modifiers, state trackers and event helpers:
 * audio emission, crit recoil, enemy/boss event naming, boss phase transitions,
 * player armor shred, chassis combat state and conditional hit/crit modifiers.
 */
import type { Entity, World } from 'koota';
import { RIFLE_STILL } from '../../tuning';
import { Enemy, Health, Player } from '../../world/traits';
import { getLiveBossState, onBossDamaged, zoneBossSoundId } from '../bossChoreography';
import { sectorIdentity } from '../combatHooks';
import { emit, type SimInternal } from '../internal';
import { sheetCritChance, sheetCritMult } from '../sheetNumbers';
import { getEnemyLiveState } from './enemyState';

// --- Audio & event naming ---

export function emitAudioEvent(sim: SimInternal, event: Record<string, unknown>): void {
  emit(sim, event as unknown as Parameters<typeof emit>[1]);
}

/**
 * The `archetype` field of an enemy's events, ready to spread: its name in the roster of Sector II or of the
 * late sectors. Empty for a plain body and for bosses, which go through `bossEventIds`. The sounds go by it.
 */
export function eventName(sim: SimInternal, e: Entity): { archetype?: string } {
  const archetype =
    getEnemyLiveState(sim.world, e)?.archetypeId ??
    sim.sector2EntityMeta?.[e as number]?.archetypeId ??
    sectorIdentity(sim, e)?.archetype;
  return archetype && archetype !== 'understudy' ? { archetype } : {};
}

/** Ids of a boss sound event: its model id as `kind`, and the id of its own sound set where it has one. */
export function bossEventIds(
  sim: SimInternal,
  e: Entity,
  archetype: string | undefined,
): { kind: string; archetype?: string } {
  if (archetype && archetype !== 'understudy') return { kind: archetype, archetype };
  const soundId = zoneBossSoundId(sim.world, e);
  return {
    kind: getLiveBossState(sim.world, e)?.bossArchetype ?? 'ochre_sovereign',
    ...(soundId ? { archetype: soundId } : {}),
  };
}

/** After any damage to an enemy: a boss whose health crossed a threshold changes its phase. */
export function checkBossPhase(sim: SimInternal, e: Entity): void {
  if (e.get(Enemy)?.kind !== 'understudy') return;
  const health = e.get(Health);
  if (!health) return;
  const shift = onBossDamaged(sim, e, health.hp, health.max);
  if (!shift) return;
  const archetype =
    sim.sector2EntityMeta?.[e as number]?.archetypeId ?? getEnemyLiveState(sim.world, e)?.archetypeId;
  emitAudioEvent(sim, {
    type: 'phase',
    ...bossEventIds(sim, e, archetype),
    phase: shift.toPhase,
    invulnTicks: shift.invulnTicks,
    x: shift.originX,
    z: shift.originZ,
  });
}

// --- Crit recoil ---

/** Redacted Velocity: a crit costs K-04 a share of its damage, but never the last point of health. */
export function critRecoil(sim: SimInternal, damage: number): void {
  const pct = sim.p.downsides.selfDamagePctOnCrit;
  const h = pct > 0 ? sim.player?.get(Health) : undefined;
  if (!h || h.hp <= 1) return;
  sim.player?.set(Health, { hp: Math.max(1, h.hp - (damage * pct) / 100), max: h.max });
}

// --- Player armor shred ---

/** What is left of the armor while it is lowered. */
export const ARMOR_SHRED_FACTOR = 0.65;

const armorShredStepsByWorld = new WeakMap<World, number>();

export function applyPlayerArmorShred(sim: SimInternal, steps: number): void {
  armorShredStepsByWorld.set(sim.world, Math.max(getPlayerArmorShredSteps(sim.world), Math.floor(steps)));
}

export function getPlayerArmorShredSteps(world: World): number {
  return armorShredStepsByWorld.get(world) ?? 0;
}

export function stepPlayerArmorShred(sim: SimInternal): void {
  const left = getPlayerArmorShredSteps(sim.world);
  if (left > 0) armorShredStepsByWorld.set(sim.world, left - 1);
}

/** The loss ends with the hero's death and in another place. */
export function clearPlayerArmorShred(sim: SimInternal): void {
  armorShredStepsByWorld.delete(sim.world);
}

// --- Chassis combat state ---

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

// --- Conditional hit & crit modifiers ---

/** Crit chance (0..1) of a player hit on this target; conditional affixes count at the moment of the hit. */
export function critChance(sim: SimInternal, E: { elite: boolean; state: string }, bonusCritPct = 0): number {
  const c = sim.p.cond;
  let pct = bonusCritPct;
  if (E.elite) pct += c.elite.critPct ?? 0;
  if (E.state === 'stagger') pct += c.staggered.critPct ?? 0;
  return sheetCritChance(sim.p.stats, pct);
}

/** Crit multiplier of a player hit on this target. */
export function critMult(sim: SimInternal, E: { elite: boolean; state: string }): number {
  const s = sim.p.stats;
  const c = sim.p.cond;
  const pl = sim.player ? sim.player.get(Player) : undefined;
  const still =
    pl && pl.weaponClass === 'rifle' && pl.stillSteps >= RIFLE_STILL.fullSteps
      ? (s.stillCritPct ?? 0) + (c.still.stillCritPct ?? 0)
      : 0;
  let pct = still;
  if (E.elite) pct += c.elite.critDamagePct ?? 0;
  if (E.state === 'stagger') pct += c.staggered.critDamagePct ?? 0;
  return sheetCritMult(s, pct);
}

/**
 * Damage percentage that conditional affixes add on this target. Percentages add before multiplying,
 * so the caller rescales a raw amount that already carries the sheet's damagePct.
 */
export function condDamagePct(sim: SimInternal, E: { elite: boolean; state: string }): number {
  const c = sim.p.cond;
  let pct = 0;
  if (E.elite) pct += c.elite.damagePct ?? 0;
  if (E.state === 'stagger') pct += c.staggered.damagePct ?? 0;
  return pct;
}
