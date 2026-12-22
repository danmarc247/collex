/** State of the Act III encounter simulation and its start values. */

import { createRng, deriveSeed } from '../../rng';
import { normalizeAngleRad, TAU } from '../geometry';
import { rollAct3EliteAffix } from './affixes';
import { type Act3BeamSplitState, createAct3BeamSplitState } from './beamSplit';
import {
  ACT3_CAPSTONE_BOSS_SPEC,
  ACT3_ZONE_BOSS_SPECS,
  type Act3BossPhase,
  type Act3ZoneBossRefractionStage,
} from './bosses.data';
import { computeAct3EnemyStats } from './enemies';
import { ACT3_ENEMY_ROSTER } from './enemies.data';
import {
  ACT3_ENEMY_KINDS,
  type Act3AffixId,
  type Act3CapstoneBossId,
  type Act3EnemyKind,
  type Act3ZoneBossId,
} from './ids';
import type { Act3MonolithBarrierField } from './monolithWarden';
import { ACT3_BEAM_SPLIT_TELEGRAPH_STEPS } from './timing';

export interface Act3SimEnemyEntity {
  readonly id: string;
  readonly kind: Act3EnemyKind;
  readonly x: number;
  readonly y: number;
  readonly facingRad: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly shield: number;
  readonly speed: number;
  readonly damage: number;
  readonly armor: number;
  readonly radius: number;
  readonly affixId: Act3AffixId | null;
  readonly cloaked: boolean;
  readonly barrierDeployed: boolean;
  readonly attackTimerSteps: number;
}

export interface Act3SimZoneBossState {
  readonly id: Act3ZoneBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly stage: Act3ZoneBossRefractionStage;
  readonly invulnerabilitySteps: number;
  readonly summonTotal: number;
}

export interface Act3SimCapstoneBossState {
  readonly id: Act3CapstoneBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly phase: Act3BossPhase;
  readonly invulnerabilitySteps: number;
  readonly sequenceIndex: number;
  readonly telegraphTimerSteps: number;
  readonly beamSplit: Act3BeamSplitState;
}

export interface Act3EncounterSimState {
  readonly seed: number;
  readonly stepCount: number;
  readonly player: {
    readonly x: number;
    readonly y: number;
    readonly hp: number;
    readonly maxHp: number;
    readonly radius: number;
    readonly vulnerabilitySteps: number;
  };
  readonly enemies: readonly Act3SimEnemyEntity[];
  readonly barriers: readonly Act3MonolithBarrierField[];
  readonly zoneBoss: Act3SimZoneBossState;
  readonly capstoneBoss: Act3SimCapstoneBossState;
}

export interface Act3EncounterSimInput {
  readonly moveX: number;
  readonly moveY: number;
  readonly fire: boolean;
}

/** Creates a deterministic Act III Gallery & Optic simulation state for a given seed. */
export function createAct3EncounterSim(seed: number): Act3EncounterSimState {
  const rng = createRng(deriveSeed(seed, 'act3_encounter_init'));
  const eliteAffix = rollAct3EliteAffix(seed, 'bloom_gallery');

  const enemies: Act3SimEnemyEntity[] = ACT3_ENEMY_KINDS.map((kind, idx) => {
    const isElite = idx === 0;
    const stats = computeAct3EnemyStats(kind, {
      elite: isElite,
      affix: isElite ? eliteAffix.id : null,
      level: 1,
    });
    const angle = (idx * TAU) / ACT3_ENEMY_KINDS.length + rng.range(-0.2, 0.2);
    const dist = 5.5 + idx * 1.1;
    const def = ACT3_ENEMY_ROSTER[kind];
    return {
      id: `${kind}_${idx}`,
      kind,
      x: Number((Math.cos(angle) * dist).toFixed(4)),
      y: Number((Math.sin(angle) * dist).toFixed(4)),
      facingRad: normalizeAngleRad(angle + Math.PI),
      hp: stats.hp,
      maxHp: stats.hp,
      shield: stats.shield,
      speed: stats.speed,
      damage: stats.damage,
      armor: stats.armor,
      radius: stats.radius,
      affixId: isElite ? eliteAffix.id : null,
      cloaked: kind === 'optic_stalker',
      barrierDeployed: false,
      attackTimerSteps: def.telegraphSteps,
    };
  });

  const zoneBossSpec = ACT3_ZONE_BOSS_SPECS.ultraviolet_choreographer;
  const capstoneSpec = ACT3_CAPSTONE_BOSS_SPEC;

  return {
    seed,
    stepCount: 0,
    player: {
      x: 0,
      y: 0,
      hp: 400,
      maxHp: 400,
      radius: 0.45,
      vulnerabilitySteps: 0,
    },
    enemies,
    barriers: [],
    zoneBoss: {
      id: zoneBossSpec.id,
      x: 9,
      y: -3,
      hp: zoneBossSpec.maxHp,
      maxHp: zoneBossSpec.maxHp,
      stage: 0,
      invulnerabilitySteps: 0,
      summonTotal: 0,
    },
    capstoneBoss: {
      id: capstoneSpec.id,
      x: 12,
      y: 0,
      hp: capstoneSpec.maxHp,
      maxHp: capstoneSpec.maxHp,
      phase: 1,
      invulnerabilitySteps: 0,
      sequenceIndex: 0,
      telegraphTimerSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
      beamSplit: createAct3BeamSplitState({
        phase: 1,
        originX: 12,
        originY: 0,
        focusX: 0,
        focusY: 0,
      }),
    },
  };
}
