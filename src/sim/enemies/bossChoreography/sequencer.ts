import { createRng, deriveSeed } from '../../core';
import { BOSS_PHASE_CADENCE } from '../bossCadence';
import { createBossAttackInstance } from './geometry';
import {
  BOSS_PATTERN_IDS,
  type BossPatternId,
  resolveBossPhase,
  resolveBossPhaseFromRatio,
} from './patterns';
import type {
  BossChoreographyEvent,
  BossChoreographySnapshot,
  BossChoreographyState,
  BossChoreographyStepInput,
  BossChoreographyStepResult,
} from './types';

/** Creates an initialized End Boss choreography state for a run seed. */
export function createBossChoreography(
  seed: number,
  initialHpRatio = 1,
  initialCooldownTicks = 12,
): BossChoreographyState {
  const phase = resolveBossPhaseFromRatio(initialHpRatio);
  const cooldown = Math.max(0, Math.floor(initialCooldownTicks));
  return {
    seed: seed | 0,
    tick: 0,
    phase,
    status: cooldown > 0 ? 'cooldown' : 'idle',
    statusTick: 0,
    cooldownRemaining: cooldown,
    attackCount: 0,
    cycleCount: 0,
    lastPattern: null,
    bag: [],
    currentAttack: null,
    phaseTransitions: [],
  };
}

/** Returns a deterministic, serializable snapshot of the choreography sequencer state. */
export function snapshotBossChoreography(state: BossChoreographyState): BossChoreographySnapshot {
  return {
    seed: state.seed,
    tick: state.tick,
    phase: state.phase,
    status: state.status,
    statusTick: state.statusTick,
    cooldownRemaining: state.cooldownRemaining,
    attackCount: state.attackCount,
    cycleCount: state.cycleCount,
    lastPattern: state.lastPattern,
    bag: [...state.bag],
    currentAttack: state.currentAttack
      ? {
          ...state.currentAttack,
          segments: state.currentAttack.segments.map((s) => ({ ...s })),
        }
      : null,
    phaseTransitions: state.phaseTransitions.map((t) => ({ ...t })),
  };
}

function drawNextPattern(state: BossChoreographyState): BossPatternId {
  if (state.bag.length === 0) {
    const rng = createRng(deriveSeed(state.seed, `boss-cycle:${state.cycleCount}`));
    const fresh: BossPatternId[] = [...BOSS_PATTERN_IDS];
    rng.shuffle(fresh);
    // Avoid immediate repeat across 4-pattern cycle boundaries.
    if (state.lastPattern !== null && fresh[0] === state.lastPattern && fresh.length > 1) {
      const swapIdx = 1 + rng.int(0, fresh.length - 2);
      const first = fresh[0] as BossPatternId;
      fresh[0] = fresh[swapIdx] as BossPatternId;
      fresh[swapIdx] = first;
    }
    state.bag = fresh;
    state.cycleCount++;
  }
  const picked = state.bag.shift() as BossPatternId;
  state.lastPattern = picked;
  return picked;
}

/**
 * Advances the End Boss choreography sequencer by one fixed `1/60 s` step.
 * Mutates `state` deterministically in place and returns the step events and active/telegraphing attack.
 */
export function stepBossChoreography(
  state: BossChoreographyState,
  input: BossChoreographyStepInput,
): BossChoreographyStepResult {
  const events: BossChoreographyEvent[] = [];
  state.tick++;

  const hpRatio = input.maxHp > 0 ? Math.max(0, Math.min(1, input.hp / input.maxHp)) : 0;
  const nextPhase = input.phase ?? resolveBossPhase(input.hp, input.maxHp);

  if (nextPhase !== state.phase) {
    const from = state.phase;
    state.phase = nextPhase;
    state.phaseTransitions.push({ tick: state.tick, from, to: nextPhase });
    events.push({
      type: 'phase_transition',
      tick: state.tick,
      from,
      to: nextPhase,
      hpRatio,
    });
    // Escalate cadence immediately when waiting in cooldown.
    if (state.status === 'cooldown') {
      state.cooldownRemaining = Math.min(
        state.cooldownRemaining,
        BOSS_PHASE_CADENCE[nextPhase].cooldownTicks,
      );
    }
  }

  if (input.paused) {
    return {
      tick: state.tick,
      phase: state.phase,
      status: state.status,
      statusTick: state.statusTick,
      cooldownRemaining: state.cooldownRemaining,
      activeAttack: state.status === 'active' ? state.currentAttack : null,
      telegraphingAttack: state.status === 'windup' ? state.currentAttack : null,
      events,
    };
  }

  if (state.status === 'cooldown') {
    if (state.cooldownRemaining > 0) {
      state.cooldownRemaining--;
      state.statusTick++;
    }
    if (state.cooldownRemaining <= 0) {
      state.status = 'idle';
      state.statusTick = 0;
    }
  }

  if (state.status === 'idle') {
    const pattern = drawNextPattern(state);
    const attackIndex = state.attackCount++;
    const attack = createBossAttackInstance(
      pattern,
      state.phase,
      state.seed,
      attackIndex,
      input.bossX,
      input.bossZ,
      input.targetX,
      input.targetZ,
    );
    state.currentAttack = attack;
    state.status = 'windup';
    state.statusTick = 0;
    events.push({
      type: 'telegraph_start',
      tick: state.tick,
      attackIndex,
      pattern,
      phase: state.phase,
      attack,
    });
  } else if (state.status === 'windup' && state.currentAttack) {
    state.statusTick++;
    if (state.statusTick >= state.currentAttack.windupTicks) {
      state.status = 'active';
      state.statusTick = 0;
      events.push({
        type: 'attack_active',
        tick: state.tick,
        attackIndex: state.currentAttack.attackIndex,
        pattern: state.currentAttack.pattern,
        phase: state.phase,
        attack: state.currentAttack,
      });
    }
  } else if (state.status === 'active' && state.currentAttack) {
    state.statusTick++;
    if (state.statusTick >= state.currentAttack.activeTicks) {
      state.status = 'recovery';
      state.statusTick = 0;
      events.push({
        type: 'attack_recover',
        tick: state.tick,
        attackIndex: state.currentAttack.attackIndex,
        pattern: state.currentAttack.pattern,
        phase: state.phase,
      });
    }
  } else if (state.status === 'recovery' && state.currentAttack) {
    state.statusTick++;
    if (state.statusTick >= state.currentAttack.recoveryTicks) {
      const finished = state.currentAttack;
      const cooldown = BOSS_PHASE_CADENCE[state.phase].cooldownTicks;
      state.currentAttack = null;
      state.status = cooldown > 0 ? 'cooldown' : 'idle';
      state.statusTick = 0;
      state.cooldownRemaining = cooldown;
      events.push({
        type: 'attack_end',
        tick: state.tick,
        attackIndex: finished.attackIndex,
        pattern: finished.pattern,
        phase: state.phase,
      });
    }
  }

  return {
    tick: state.tick,
    phase: state.phase,
    status: state.status,
    statusTick: state.statusTick,
    cooldownRemaining: state.cooldownRemaining,
    activeAttack: state.status === 'active' ? state.currentAttack : null,
    telegraphingAttack: state.status === 'windup' ? state.currentAttack : null,
    events,
  };
}
