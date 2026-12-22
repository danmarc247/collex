/** State of the Act V encounter simulation and its start values. */

import { createRng, deriveSeed } from '../../rng';
import { normalizeAngleRad, TAU } from '../geometry';
import { rollAct5EliteAffix } from './affixes';
import { ACT5_FINALE_BOSS_SPEC, type Act5FinaleBossPhase } from './bosses.data';
import { computeAct5EnemyStats } from './enemies';
import { ACT5_ENEMY_ROSTER } from './enemies.data';
import { ACT5_ENEMY_KINDS, type Act5AffixId, type Act5EnemyKind, type Act5FinaleBossId } from './ids';
import type { Act5ResonanceShockwaveRing } from './resonanceShockwave';
import type { Act5RolledRewardMetadata } from './rewards';
import { round4 } from './rounding';
import type { Act5SingularityTerminalState } from './singularity';
import type { Act5SweepingLaserState } from './sweepingLaser';
import type { Act5TemporalDistortionField } from './voidFractureHound';

export interface Act5SimEnemyEntity {
  readonly id: string;
  readonly kind: Act5EnemyKind;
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
  readonly affixId: Act5AffixId | null;
  readonly mechanicCooldownSteps: number;
  readonly attackTimerSteps: number;
}

export interface Act5SimFinaleBossState {
  readonly id: Act5FinaleBossId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly phase: Act5FinaleBossPhase;
  readonly invulnerabilitySteps: number;
  readonly sequenceIndex: number;
  readonly activeShockwave: Act5ResonanceShockwaveRing | null;
  readonly activeLaser: Act5SweepingLaserState | null;
  readonly singularity: Act5SingularityTerminalState | null;
  readonly summonedAddTotal: number;
}

export interface Act5EncounterSimState {
  readonly seed: number;
  readonly friction: number;
  readonly stepCount: number;
  readonly player: {
    readonly x: number;
    readonly y: number;
    readonly hp: number;
    readonly maxHp: number;
    readonly baseSpeed: number;
    readonly effectiveSpeed: number;
    readonly radius: number;
    readonly jumping: boolean;
    readonly jumpRemainingSteps: number;
    readonly anomalyBuildup: number;
    readonly anomalyStacks: number;
  };
  readonly enemies: readonly Act5SimEnemyEntity[];
  readonly distortionFields: readonly Act5TemporalDistortionField[];
  readonly finaleBoss: Act5SimFinaleBossState;
  readonly victoryPayout: Act5RolledRewardMetadata | null;
  readonly endingTransitionTriggered: boolean;
}

export interface Act5EncounterSimInput {
  readonly moveX: number;
  readonly moveY: number;
  readonly fire: boolean;
  readonly jump?: boolean;
}

/** Creates a deterministic Act V Signal Collapse & Wet Room Finale simulation state for a seed. */
export function createAct5EncounterSim(
  seed: number,
  options: { friction?: number } = {},
): Act5EncounterSimState {
  const friction = Math.max(0, Math.min(100, Math.round(options.friction ?? 25)));
  const rng = createRng(deriveSeed(seed, 'act5_encounter_init'));
  const eliteAffix = rollAct5EliteAffix(seed, 'synaptic_cortex');

  const enemies: Act5SimEnemyEntity[] = ACT5_ENEMY_KINDS.map((kind, idx) => {
    const isElite = idx === 1;
    const stats = computeAct5EnemyStats(kind, {
      elite: isElite,
      affix: isElite ? eliteAffix.id : null,
      level: 1,
    });
    const angle = (idx * TAU) / ACT5_ENEMY_KINDS.length + rng.range(-0.18, 0.18);
    const dist = kind === 'synaptic_weaver' ? 12.5 : kind === 'void_fracture_hound' ? 4.4 : 8.5;
    const def = ACT5_ENEMY_ROSTER[kind];
    return {
      id: `${kind}_${idx}`,
      kind,
      x: round4(Math.cos(angle) * dist),
      y: round4(Math.sin(angle) * dist),
      facingRad: normalizeAngleRad(angle + Math.PI),
      hp: stats.hp,
      maxHp: stats.hp,
      shield: stats.shield,
      speed: stats.speed,
      damage: stats.damage,
      armor: stats.armor,
      radius: stats.radius,
      affixId: isElite ? eliteAffix.id : null,
      mechanicCooldownSteps: 0,
      attackTimerSteps: def.telegraphSteps,
    };
  });

  const finaleSpec = ACT5_FINALE_BOSS_SPEC;
  return {
    seed,
    friction,
    stepCount: 0,
    player: {
      x: 0,
      y: 0,
      hp: 650,
      maxHp: 650,
      baseSpeed: 5.5,
      effectiveSpeed: 5.5,
      radius: 0.45,
      jumping: false,
      jumpRemainingSteps: 0,
      anomalyBuildup: 0,
      anomalyStacks: 0,
    },
    enemies,
    distortionFields: [],
    finaleBoss: {
      id: finaleSpec.id,
      x: 11,
      y: 0,
      hp: finaleSpec.maxHp,
      maxHp: finaleSpec.maxHp,
      phase: 0,
      invulnerabilitySteps: 0,
      sequenceIndex: 0,
      activeShockwave: null,
      activeLaser: null,
      singularity: null,
      summonedAddTotal: 0,
    },
    victoryPayout: null,
    endingTransitionTriggered: false,
  };
}
