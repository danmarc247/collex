import type { Entity } from 'koota';
import {
  ACT5_ENEMY_ROSTER,
  ACT5_ZONE_BOSS_IDS,
  ACT5_ZONE_BOSS_SPECS,
  type Act5AffixDef,
  type Act5EnemyKind,
  type Act5TemporalDistortionField,
  type Act5ZoneBossSpec,
  resolveAct5Affix,
} from '../enemies';
import type { EnemyKind } from '../level';
import type { Sim } from '../world/sim';
import { Health } from '../world/traits';
import type { BarrageState } from './arbiterBarrage';
import type { BossPhase } from './bossChoreography';
import { DEATH_BLAST_WARN_STEPS } from './deathBlasts';
import { type AbilityBudget, type Blast, SECTOR_PLAYER_AILMENT } from './sectorBehaviourKit';

const mechanic = <K extends Act5EnemyKind, M extends string>(kind: K, id: M) => {
  const m = ACT5_ENEMY_ROSTER[kind].mechanic;
  if (m.kind !== id) throw new Error(`${kind} has no ${id} mechanic`);
  return m as Extract<typeof m, { kind: M }>;
};
export const TETHER = mechanic('synaptic_weaver', 'synaptic_tether');
export const AEGIS = mechanic('astrolabe_arbiter', 'astrolabe_aegis');
export const POUNCE = mechanic('void_fracture_hound', 'void_pounce_distortion');

export const SECTOR5_ZONES = ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex'] as const;
export type Sector5Zone = (typeof SECTOR5_ZONES)[number];

export const SECTOR5_BEHAVIOUR = {
  /** Blinks and tethers a whole zone may start within `tetherWindowSteps`. */
  tetherMax: 2,
  tetherWindowSteps: 60,
  /** Pounces a whole zone may start within `pounceWindowSteps`: a swarm holds up to 24 hounds. */
  pounceMax: 3,
  pounceWindowSteps: 60,
  /** Half width of the tether line; it is aimed when the warning starts. */
  tetherHalfWidth: 0.6,
  /** More damage taken per anomaly stack, and steps without a tether hit until the stacks are gone. */
  anomalyDamagePct: 0.05,
  anomalyFadeSteps: 300,
  /** Distance to the player (m) at which a weaver or a hound circles until it is its turn. */
  tetherWaitRange: 8,
  pounceWaitRange: 4.6,
  /** Steps of the leap itself, after its warning. */
  leapSteps: 8,
  /** Reach of the landing. */
  pounceRadius: 1.1,
  /** A shield has to be at least this full once before breaking it causes another barrage. */
  barrageRearmRatio: 0.5,
  /** Warning before a dead elite explodes. */
  deathBlastSteps: DEATH_BLAST_WARN_STEPS,
  /** A summoned helper is this many levels below its boss. */
  summonLevelDelta: 3,
} as const;

/** Stand-ins have no ability: they are the plain bulk of a floor. */
export const ARCHETYPE: Partial<Record<EnemyKind, Act5EnemyKind>> = {
  drone: 'synaptic_weaver',
  heretic: 'astrolabe_arbiter',
  enforcer: 'astrolabe_arbiter',
  runner: 'void_fracture_hound',
};
export const BODY: Record<Act5EnemyKind, EnemyKind> = {
  synaptic_weaver: 'drone',
  astrolabe_arbiter: 'heretic',
  void_fracture_hound: 'runner',
};
export const ZONE_BOSS = Object.fromEntries(
  ACT5_ZONE_BOSS_IDS.map((id) => [ACT5_ZONE_BOSS_SPECS[id].tilesetId, ACT5_ZONE_BOSS_SPECS[id]]),
) as Record<Sector5Zone, Act5ZoneBossSpec>;
export const PLAYER_AILMENT = SECTOR_PLAYER_AILMENT;

/** A warned ability: it hits the spot it was aimed at, not where the player is later. */
export interface Aim {
  steps: number;
  readonly warnSteps: number;
  readonly x: number;
  readonly z: number;
}

export interface Sector5EnemyState extends BarrageState {
  /** Null for zone bosses and stand-ins. */
  readonly archetype: Act5EnemyKind | null;
  readonly kind: EnemyKind;
  readonly floorDamage: number;
  affix: Act5AffixDef | null;
  /** Steps until the next tether or pounce. */
  cooldown: number;
  blinkCooldown: number;
  readonly flank: 1 | -1;
  tether: Aim | null;
  /** Warning and leap of a pounce; it is in the air for the last `leapSteps`. */
  pounce: Aim | null;
  shield: number;
  shieldMax: number;
  sinceHit: number;
  /** The next break of the shield causes a barrage. */
  barrageArmed: boolean;
  bossPhase: BossPhase;
  x: number;
  z: number;
  level: number;
}

export interface Sector5Behaviours {
  readonly level: Sim['level'];
  readonly zoneId: Sector5Zone;
  readonly enemies: Map<Entity, Sector5EnemyState>;
  blasts: Blast[];
  fields: readonly Act5TemporalDistortionField[];
  /** 0..100; a full meter becomes a stack. */
  anomalyBuildup: number;
  anomalyStacks: number;
  anomalyFade: number;
  /** Enemies seen so far; seeds each elite's affix. */
  seen: number;
  readonly tethers: AbilityBudget;
  readonly pounces: AbilityBudget;
}

export const byWorld = new WeakMap<object, Sector5Behaviours>();
export const isSector5Zone = (id: string | undefined): id is Sector5Zone =>
  (SECTOR5_ZONES as readonly (string | undefined)[]).includes(id);

/** State of the current Sector V zone, or undefined elsewhere. For the view, the HUD and tests. */
export const readSector5Behaviours = (sim: Sim): Sector5Behaviours | undefined => {
  const s = byWorld.get(sim.world);
  return s?.level === sim.level ? s : undefined;
};

/** Test and debug seam: replaces an enemy's affix. */
export function forceSector5Affix(sim: Sim, e: Entity, affix: string): void {
  const st = readSector5Behaviours(sim)?.enemies.get(e);
  if (st) setAffix(st, resolveAct5Affix(affix) ?? null, e.get(Health)?.max ?? 0);
}

export function setAffix(st: Sector5EnemyState, affix: Act5AffixDef | null, maxHp: number): void {
  st.affix = affix;
  // The roster gives the shield in its own health scale; live health has level and species factors.
  const own =
    st.archetype === 'astrolabe_arbiter'
      ? AEGIS.kineticShieldMax / ACT5_ENEMY_ROSTER.astrolabe_arbiter.hp
      : 0;
  st.shieldMax = Math.round(maxHp * (own + (affix?.shieldRatio ?? 0)));
  st.shield = st.shieldMax;
}

export const hasBarrage = (st: Sector5EnemyState) =>
  st.archetype === 'astrolabe_arbiter' || st.affix?.id === 'astrolabe_bastion';
