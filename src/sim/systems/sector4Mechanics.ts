import type { Entity } from 'koota';
import {
  ACT4_CAPSTONE_ATTACK_SPECS,
  ACT4_ENEMY_ROSTER,
  ACT4_ZONE_BOSS_IDS,
  ACT4_ZONE_BOSS_SPECS,
  type Act4AffixDef,
  type Act4CapstoneArenaHazard,
  type Act4EnemyKind,
  type Act4OverexposureSweepState,
  resolveAct4Affix,
} from '../enemies';
import type { EnemyKind } from '../level';
import type { Sim } from '../world/sim';
import { Health } from '../world/traits';
import type { Volley } from './draftingVolley';
import type { AbilityBudget, Blast } from './sectorBehaviourKit';

const mechanic = <K extends Act4EnemyKind, M extends string>(kind: K, id: M) => {
  const m = ACT4_ENEMY_ROSTER[kind].mechanic;
  if (m.kind !== id) throw new Error(`${kind} has no ${id} mechanic`);
  return m as Extract<typeof m, { kind: M }>;
};
export const VOLLEY = mechanic('drafting_drone', 'drafting_suppression');
export const CRYO = mechanic('cryo_lock_warden', 'cryo_lock_denial');
export const CLOAK = mechanic('vellum_phantom', 'vellum_ambush');
export const AUDIT = mechanic('monochrome_auditor', 'monochrome_audit');
export const SWEEP = ACT4_CAPSTONE_ATTACK_SPECS.overexposure_sweep;

export const SECTOR4_ZONES = ['white_void', 'schematic_vellum', 'frost_monolith'] as const;
export type Sector4Zone = (typeof SECTOR4_ZONES)[number];

export const SECTOR4_BEHAVIOUR = {
  /** Volleys a whole zone may start within `volleyWindowSteps`: a swarm holds up to 20 drones. */
  volleyMax: 3,
  volleyWindowSteps: 60,
  /** Freezing pulses a whole zone may start within `pulseWindowSteps`. */
  pulseMax: 2,
  pulseWindowSteps: 90,
  /** Warning before a freezing pulse. */
  pulseTelegraphSteps: 45,
  /** Chill lost per step; a full meter is gone after 5 s. */
  chillDecayPerStep: 1 / 3,
  /** Walking speed lost just below a full chill meter. */
  chillMaxSlow: 0.5,
  /** At a full meter: this many steps with `frozenSlow`, then the meter is empty. */
  frozenSteps: 60,
  frozenSlow: 0.75,
  /** Share of its barrier an auditor starts with. */
  auditorStartBarrier: 0.5,
  /** Steps between two waves of a boss's floor hazard, and the warning of each. */
  hazardEverySteps: 300,
  hazardTelegraphSteps: 75,
  hazardRadius: 2.2,
  /** Damage of a floor hazard and of the sweep against the boss's own. */
  hazardDamageMult: 0.8,
  /** A summoned helper is this many levels below its boss. */
  summonLevelDelta: 3,
} as const;

export const BODY: Record<Act4EnemyKind, EnemyKind> = {
  drafting_drone: 'drone',
  cryo_lock_warden: 'enforcer',
  vellum_phantom: 'runner',
  monochrome_auditor: 'heretic',
};
/** Stand-ins have no ability: they are the plain bulk of a floor. */
export const ARCHETYPE: Partial<Record<EnemyKind, Act4EnemyKind>> = Object.fromEntries(
  Object.entries(BODY).map(([archetype, kind]) => [kind, archetype]),
);

export const ZONE_BOSS = Object.fromEntries(
  ACT4_ZONE_BOSS_IDS.map((id) => [ACT4_ZONE_BOSS_SPECS[id].tilesetId, ACT4_ZONE_BOSS_SPECS[id]]),
) as Record<Sector4Zone, (typeof ACT4_ZONE_BOSS_SPECS)[keyof typeof ACT4_ZONE_BOSS_SPECS]>;
/** The boss of the sector's last zone is its capstone, the Ink Colossus. */
export const CAPSTONE_ZONE: Sector4Zone = 'frost_monolith';

export interface Sector4EnemyState {
  /** Null for the zone boss and for stand-ins. */
  readonly archetype: Act4EnemyKind | null;
  readonly kind: EnemyKind;
  /** Damage factor of the floor it spawned on, as for its normal attacks. */
  readonly floorDamage: number;
  affix: Act4AffixDef | null;
  cloaked: boolean;
  /** Steps until the cloak switches. */
  cloakSteps: number;
  /** Steps until the next volley or freezing pulse. */
  cooldown: number;
  /** Steps left until a warned pulse goes off; 0 when none is running. */
  pulseIn: number;
  /** Drone: the warned volley; it flies where it was aimed when the warning started. */
  volley: Volley | null;
  /** Warden: frontal shield. Auditor: barrier. */
  shield: number;
  shieldMax: number;
  /** Shield of the affix; covers every side and does not come back. */
  affixShield: number;
  affixShieldMax: number;
  immuneSteps: number;
  /** Boss: health at the end of the previous step. */
  lowestHpRatio: number;
  hazard: Act4CapstoneArenaHazard | null;
  hazardIn: number;
  sweep: Act4OverexposureSweepState | null;
  sweepIn: number;
  sweepHit: boolean;
  x: number;
  z: number;
  level: number;
}

export interface Sector4Behaviours {
  readonly level: Sim['level'];
  readonly zoneId: Sector4Zone;
  readonly enemies: Map<Entity, Sector4EnemyState>;
  blasts: Blast[];
  /** Floor hazards of the boss, apart from the blasts of dead elites: a new stage clears them. */
  hazards: Blast[];
  /** 0..100. */
  chill: number;
  frozenSteps: number;
  /** Steps left in which the player takes more damage after an ambush. */
  vulnerabilitySteps: number;
  /** An auditor or a Silencing elite drains the player in this step. */
  draining: boolean;
  /** Enemies seen so far; seeds each elite's affix. */
  seen: number;
  readonly bolts: Set<Entity>;
  readonly volleys: AbilityBudget;
  readonly pulses: AbilityBudget;
}

export const byWorld = new WeakMap<object, Sector4Behaviours>();
export const isSector4Zone = (id: string | undefined): id is Sector4Zone =>
  (SECTOR4_ZONES as readonly (string | undefined)[]).includes(id);

/** State of the current Sector IV zone, or undefined elsewhere. For the view, the HUD and tests. */
export function readSector4Behaviours(sim: Sim): Sector4Behaviours | undefined {
  const s = byWorld.get(sim.world);
  return s?.level === sim.level ? s : undefined;
}

/** Test and debug seam: replaces an enemy's affix. */
export function forceSector4Affix(sim: Sim, e: Entity, affix: string): void {
  const st = readSector4Behaviours(sim)?.enemies.get(e);
  if (st) setAffix(st, resolveAct4Affix(affix) ?? null, e.get(Health)?.max ?? 0);
}

export function setAffix(st: Sector4EnemyState, affix: Act4AffixDef | null, maxHp: number): void {
  st.affix = affix;
  st.affixShieldMax = Math.round(maxHp * (affix?.shieldRatio ?? 0));
  st.affixShield = st.affixShieldMax;
}
