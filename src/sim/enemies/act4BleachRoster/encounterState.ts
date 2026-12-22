/** State of the Act IV encounter simulation and its start values. */

import { createRng, deriveSeed } from '../../rng';
import { normalizeAngleRad, TAU } from '../geometry';
import { rollAct4EliteAffix } from './affixes';
import {
  ACT4_CAPSTONE_BOSS_SPEC,
  ACT4_ZONE_BOSS_SPECS,
  type Act4BossPhase,
  type Act4CapstoneArenaHazard,
  type Act4ZoneBossStage,
} from './bosses.data';
import type { Act4DraftingProjectile } from './draftingDrone';
import { computeAct4EnemyStats } from './enemies';
import { ACT4_ENEMY_ROSTER } from './enemies.data';
import {
  ACT4_ENEMY_KINDS,
  type Act4AffixId,
  type Act4CapstoneBossId,
  type Act4EnemyKind,
  type Act4ZoneBossId,
} from './ids';
import { type Act4OverexposureSweepState, createAct4OverexposureSweepState } from './overexposureSweep';
import { ACT4_OVEREXPOSURE_TELEGRAPH_STEPS } from './timing';
import type { Act4VolatileBurstState } from './volatileBurst';

export interface Act4SimEnemyEntity {
  readonly id: string;
  readonly kind: Act4EnemyKind;
  readonly x: number;
  readonly y: number;
  readonly facingRad: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly shield: number;
  readonly barrier: number;
  readonly speed: number;
  readonly damage: number;
  readonly armor: number;
  readonly radius: number;
  readonly affixId: Act4AffixId | null;
  readonly cloaked: boolean;
  readonly attackTimerSteps: number;
}

export interface Act4SimArenaHazard {
  readonly id: string;
  readonly kind: Act4CapstoneArenaHazard;
  readonly x: number;
  readonly y: number;
  readonly radiusMeters: number;
  readonly remainingSteps: number;
}

export interface Act4SimZoneBossState {
  readonly id: Act4ZoneBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly stage: Act4ZoneBossStage;
  readonly invulnerabilitySteps: number;
  readonly summonTotal: number;
}

export interface Act4SimCapstoneBossState {
  readonly id: Act4CapstoneBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly phase: Act4BossPhase;
  readonly invulnerabilitySteps: number;
  readonly sequenceIndex: number;
  readonly telegraphTimerSteps: number;
  readonly sweepState: Act4OverexposureSweepState;
}

export interface Act4EncounterSimState {
  readonly seed: number;
  readonly stepCount: number;
  readonly player: {
    readonly x: number;
    readonly y: number;
    readonly vx: number;
    readonly vy: number;
    readonly hp: number;
    readonly maxHp: number;
    readonly resource: number;
    readonly maxResource: number;
    readonly radius: number;
    readonly chillStacks: number;
    readonly vulnerabilitySteps: number;
  };
  readonly enemies: readonly Act4SimEnemyEntity[];
  readonly projectiles: readonly Act4DraftingProjectile[];
  readonly volatileBursts: readonly Act4VolatileBurstState[];
  readonly hazards: readonly Act4SimArenaHazard[];
  readonly zoneBoss: Act4SimZoneBossState;
  readonly capstoneBoss: Act4SimCapstoneBossState;
}

export interface Act4EncounterSimInput {
  readonly moveX: number;
  readonly moveY: number;
  readonly fire: boolean;
}

/** Creates a deterministic Act IV Bleached Space simulation state for a given seed. */
export function createAct4EncounterSim(seed: number): Act4EncounterSimState {
  const rng = createRng(deriveSeed(seed, 'act4_encounter_init'));
  const eliteAffix = rollAct4EliteAffix(seed, 'white_void');

  const enemies: Act4SimEnemyEntity[] = ACT4_ENEMY_KINDS.map((kind, idx) => {
    const isElite = idx === 1;
    const stats = computeAct4EnemyStats(kind, {
      elite: isElite,
      affix: isElite ? eliteAffix.id : null,
      level: 1,
    });
    const angle = (idx * TAU) / ACT4_ENEMY_KINDS.length + rng.range(-0.18, 0.18);
    const dist = 5.0 + idx * 1.2;
    const def = ACT4_ENEMY_ROSTER[kind];
    const initialBarrier =
      kind === 'monochrome_auditor' && def.mechanic.kind === 'monochrome_audit'
        ? Math.round(def.mechanic.barrierMax * 0.5)
        : 0;
    const initialShield =
      kind === 'cryo_lock_warden' && def.mechanic.kind === 'cryo_lock_denial'
        ? Math.max(stats.shield, def.mechanic.shieldHp)
        : stats.shield;
    return {
      id: `${kind}_${idx}`,
      kind,
      x: Number((Math.cos(angle) * dist).toFixed(4)),
      y: Number((Math.sin(angle) * dist).toFixed(4)),
      facingRad: normalizeAngleRad(angle + Math.PI),
      hp: stats.hp,
      maxHp: stats.hp,
      shield: initialShield,
      barrier: initialBarrier,
      speed: stats.speed,
      damage: stats.damage,
      armor: stats.armor,
      radius: stats.radius,
      affixId: isElite ? eliteAffix.id : null,
      cloaked: kind === 'vellum_phantom',
      attackTimerSteps: def.attackCooldown,
    };
  });

  const zoneBossSpec = ACT4_ZONE_BOSS_SPECS.alabaster_coral;
  const capstoneSpec = ACT4_CAPSTONE_BOSS_SPEC;

  return {
    seed,
    stepCount: 0,
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      hp: 500,
      maxHp: 500,
      resource: 100,
      maxResource: 100,
      radius: 0.45,
      chillStacks: 0,
      vulnerabilitySteps: 0,
    },
    enemies,
    projectiles: [],
    volatileBursts: [],
    hazards: [
      {
        id: 'initial_ink_line_0',
        kind: 'ink_draft_lines',
        x: 6,
        y: 2,
        radiusMeters: 2.2,
        remainingSteps: 600,
      },
    ],
    zoneBoss: {
      id: zoneBossSpec.id,
      x: 10,
      y: -4,
      hp: zoneBossSpec.maxHp,
      maxHp: zoneBossSpec.maxHp,
      stage: 0,
      invulnerabilitySteps: 0,
      summonTotal: 0,
    },
    capstoneBoss: {
      id: capstoneSpec.id,
      x: 14,
      y: 0,
      hp: capstoneSpec.maxHp,
      maxHp: capstoneSpec.maxHp,
      phase: 1,
      invulnerabilitySteps: 0,
      sequenceIndex: 0,
      telegraphTimerSteps: ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
      sweepState: createAct4OverexposureSweepState({
        phase: 1,
        originX: 14,
        originY: 0,
        baseAngleRad: 0,
      }),
    },
  };
}
