import {
  advanceHazardZones,
  buildSector1Telegraph,
  createSector1BossRewardItem,
  pickNextSector1Pattern,
  spawnSector1AddWave,
  spawnSector1HazardZones,
} from './vulcArena';
import {
  resolveSector1BossPhase,
  SECTOR1_BOSS_ID,
  SECTOR1_BOSS_INTRO_STEPS,
  SECTOR1_BOSS_MAX_HP,
  SECTOR1_BOSS_NAME,
  SECTOR1_BOSS_OUTPOST_DEBRIEF,
  SECTOR1_BOSS_PAYOUT,
  SECTOR1_BOSS_STAGGER_DURATION_STEPS,
  SECTOR1_BOSS_STAGGER_GAIN,
  SECTOR1_BOSS_STAGGER_MAX,
  SECTOR1_BOSS_VULNERABILITY_MULT,
  type Sector1BossCombatPhase,
  type Sector1BossPhase,
} from './vulcPatterns';
import type {
  Sector1BossEncounterConfig,
  Sector1BossEncounterState,
  Sector1BossEvent,
  Sector1BossRewardPayload,
  Sector1BossSnapshot,
  Sector1BossStepInput,
} from './vulcTypes';

/** Creates an initialized Sector 01 Capstone Boss encounter state (`VULC-9 SLAG CONSTRUCT`). */
export function createSector1BossEncounter(
  config: Sector1BossEncounterConfig = {},
): Sector1BossEncounterState {
  const seed = (config.seed ?? 7) | 0;
  const maxHp = Math.max(1, config.maxHp ?? SECTOR1_BOSS_MAX_HP);
  const hp = Math.max(0, Math.min(maxHp, config.initialHp ?? maxHp));
  const active = config.initialActive ?? false;
  const phase: Sector1BossPhase = config.initialPhase ?? (active ? resolveSector1BossPhase(hp, maxHp) : 0);
  const staggerGauge = Math.max(0, Math.min(SECTOR1_BOSS_STAGGER_MAX, config.initialStaggerGauge ?? 0));

  const state: Sector1BossEncounterState = {
    seed,
    thresholdX: config.thresholdX ?? 20,
    bossX: config.bossX ?? 30,
    bossZ: config.bossZ ?? 0,
    arenaRadius: config.arenaRadius ?? 14,
    tick: 0,
    active,
    defeated: hp <= 0,
    gateLocked: active && hp > 0,
    hp,
    maxHp,
    phase,
    status: hp <= 0 ? 'defeated' : active ? (phase === 0 ? 'intro' : 'idle') : 'dormant',
    statusStep: 0,
    remainingIntroSteps: active && phase === 0 ? SECTOR1_BOSS_INTRO_STEPS : 0,
    cooldownRemaining: 0,
    staggerGauge,
    staggered: false,
    remainingStaggerSteps: 0,
    vulnerabilityMultiplier: 1,
    enraged: phase === 3,
    attackCount: 0,
    patternCursor: 0,
    nextHazardId: 1,
    nextAddId: 1,
    phase2Triggered: phase >= 2,
    phase3Triggered: phase >= 3,
    hazardZonesActive: phase >= 2 && hp > 0,
    hazardZones: [],
    adds: [],
    currentTelegraph: null,
    tier3GearDropped: false,
    droppedItems: [],
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    sector1Cleared: false,
    exitGateUnlocked: false,
    debriefTriggered: false,
    debriefOutpost: null,
    events: [],
  };

  if (active && phase >= 2 && hp > 0) {
    spawnSector1HazardZones(state, 3);
  }
  return state;
}

/** Returns a deterministic plain-JSON snapshot of the Sector 01 Boss encounter state. */
export function snapshotSector1BossEncounter(state: Sector1BossEncounterState): Sector1BossSnapshot {
  const aliveAdds = state.adds.filter((a) => a.alive);
  const enemyBossCount = state.active && !state.defeated ? 1 : 0;
  return {
    seed: state.seed,
    tick: state.tick,
    boss: {
      id: SECTOR1_BOSS_ID,
      name: SECTOR1_BOSS_NAME,
      active: state.active,
      defeated: state.defeated,
      gateLocked: state.gateLocked,
      hp: state.hp,
      maxHp: state.maxHp,
      phase: state.phase,
      status: state.status,
      remainingIntroSteps: state.remainingIntroSteps,
      staggerGauge: state.staggerGauge,
      staggered: state.staggered,
      remainingStaggerSteps: state.remainingStaggerSteps,
      vulnerabilityMultiplier: state.vulnerabilityMultiplier,
      enraged: state.enraged,
      hazardZonesActive: state.hazardZonesActive,
      hazardZones: state.hazardZones.map((z) => ({ ...z })),
      currentTelegraph: state.currentTelegraph ? { ...state.currentTelegraph } : null,
    },
    enemies: {
      count: enemyBossCount + aliveAdds.length,
      addsCount: aliveAdds.length,
      adds: state.adds.map((a) => ({ ...a })),
    },
    inventory: {
      tier3GearDropped: state.tier3GearDropped,
      scrip: state.currencies.scrip,
      tape: state.currencies.tape,
      redactions: state.currencies.redactions,
      items: state.droppedItems.map((it) => ({
        ...it,
        stats: { ...it.stats },
        affixes: it.affixes.map((af) => ({ ...af })),
        effects: [...it.effects],
      })),
    },
    sector1: {
      cleared: state.sector1Cleared,
      exitGateUnlocked: state.exitGateUnlocked,
      debriefTriggered: state.debriefTriggered,
      debriefOutpost: state.debriefOutpost,
    },
  };
}

function triggerBossDefeat(state: Sector1BossEncounterState): void {
  if (state.defeated) return;
  state.hp = 0;
  state.defeated = true;
  state.active = false;
  state.gateLocked = false;
  state.status = 'defeated';
  state.statusStep = 0;
  state.staggered = false;
  state.remainingStaggerSteps = 0;
  state.vulnerabilityMultiplier = 1;
  state.hazardZonesActive = false;
  state.hazardZones = [];
  state.currentTelegraph = null;

  const rewardItem = createSector1BossRewardItem(state.seed, state.droppedItems.length + 1);
  state.droppedItems.push(rewardItem);
  state.tier3GearDropped = rewardItem.tier >= 3;
  state.currencies.scrip += SECTOR1_BOSS_PAYOUT.scrip;
  state.currencies.tape += SECTOR1_BOSS_PAYOUT.tape;
  state.currencies.redactions += SECTOR1_BOSS_PAYOUT.redactions;
  state.sector1Cleared = true;
  state.exitGateUnlocked = true;
  state.debriefTriggered = true;
  state.debriefOutpost = SECTOR1_BOSS_OUTPOST_DEBRIEF;

  const reward: Sector1BossRewardPayload = {
    item: rewardItem,
    tier3GearDropped: state.tier3GearDropped,
    scrip: SECTOR1_BOSS_PAYOUT.scrip,
    tape: SECTOR1_BOSS_PAYOUT.tape,
    redactions: SECTOR1_BOSS_PAYOUT.redactions,
    sector1Cleared: true,
    exitGateUnlocked: true,
    debriefTarget: SECTOR1_BOSS_OUTPOST_DEBRIEF,
  };

  state.events.push({
    type: 'bossDefeated',
    tick: state.tick,
    bossId: SECTOR1_BOSS_ID,
    reward,
  });
  state.events.push({
    type: 'triggerDebrief',
    tick: state.tick,
    outpostId: SECTOR1_BOSS_OUTPOST_DEBRIEF,
    sector: 1,
  });
}

function applyPhaseTransitions(state: Sector1BossEncounterState): void {
  if (state.phase === 0 || state.defeated || state.hp <= 0) return;
  const targetPhase = resolveSector1BossPhase(state.hp, state.maxHp);

  if (targetPhase >= 2 && !state.phase2Triggered) {
    const fromPhase = state.phase;
    state.phase2Triggered = true;
    state.phase = 2;
    state.events.push({
      type: 'bossPhaseChange',
      tick: state.tick,
      phase: 2,
      fromPhase,
      hp: state.hp,
      maxHp: state.maxHp,
    });
    const zones = spawnSector1HazardZones(state, 3);
    state.events.push({ type: 'bossHazardSpawn', tick: state.tick, zones });
  }

  if (targetPhase >= 3 && !state.phase3Triggered) {
    const fromPhase = state.phase;
    state.phase3Triggered = true;
    state.phase = 3;
    state.enraged = true;
    state.events.push({
      type: 'bossPhaseChange',
      tick: state.tick,
      phase: 3,
      fromPhase,
      hp: state.hp,
      maxHp: state.maxHp,
    });
    if (!state.hazardZonesActive) {
      const zones = spawnSector1HazardZones(state, 3);
      state.events.push({ type: 'bossHazardSpawn', tick: state.tick, zones });
    }
    const adds = spawnSector1AddWave(state);
    state.events.push({ type: 'bossAddWaveSpawn', tick: state.tick, adds });
  }
}

/**
 * Advances the Sector 01 Capstone Boss (`VULC-9 SLAG CONSTRUCT`) simulation by one `1/60 s` step.
 * Emits events into `state.events` (cleared at the start of each step) and returns them.
 */
export function stepSector1BossEncounter(
  state: Sector1BossEncounterState,
  input: Sector1BossStepInput,
): readonly Sector1BossEvent[] {
  state.events.length = 0;
  state.tick++;

  if (state.defeated) {
    return state.events;
  }

  // 1. Threshold check: crossing into the boss chamber locks the gate and starts the 120-step intro.
  if (!state.active) {
    if (input.playerX >= state.thresholdX) {
      state.active = true;
      state.gateLocked = true;
      state.phase = 0;
      state.status = 'intro';
      state.statusStep = 0;
      state.remainingIntroSteps = SECTOR1_BOSS_INTRO_STEPS;
      state.events.push({
        type: 'bossIntro',
        tick: state.tick,
        bossId: SECTOR1_BOSS_ID,
        bossName: SECTOR1_BOSS_NAME,
        introSteps: SECTOR1_BOSS_INTRO_STEPS,
      });
    }
    return state.events;
  }

  // 2. Intro sequence windup (120 steps before Phase 1 combat begins).
  if (state.phase === 0) {
    if (state.remainingIntroSteps > 0) {
      state.remainingIntroSteps--;
      state.statusStep++;
    }
    if (state.remainingIntroSteps <= 0) {
      state.phase = 1;
      state.status = 'idle';
      state.statusStep = 0;
      state.events.push({
        type: 'bossPhaseChange',
        tick: state.tick,
        phase: 1,
        fromPhase: 0,
        hp: state.hp,
        maxHp: state.maxHp,
      });
    }
    return state.events;
  }

  // 3. Stagger duration countdown OR stagger gauge buildup from parries/dodges.
  let staggerTriggeredThisStep = false;
  if (state.staggered) {
    if (state.remainingStaggerSteps > 0) {
      state.remainingStaggerSteps--;
    }
    if (state.remainingStaggerSteps <= 0) {
      state.staggered = false;
      state.vulnerabilityMultiplier = 1;
      state.staggerGauge = 0;
      state.status = 'idle';
      state.statusStep = 0;
      state.events.push({ type: 'bossStaggerRecover', tick: state.tick });
    }
  } else {
    const gain =
      (input.parrySlam ? SECTOR1_BOSS_STAGGER_GAIN.parrySlam : 0) +
      (input.dodgeHeavySlam ? SECTOR1_BOSS_STAGGER_GAIN.dodgeSlam : 0) +
      Math.max(0, input.extraStagger ?? 0);
    if (gain > 0) {
      state.staggerGauge = Math.min(SECTOR1_BOSS_STAGGER_MAX, state.staggerGauge + gain);
      if (state.staggerGauge >= SECTOR1_BOSS_STAGGER_MAX) {
        state.staggered = true;
        state.vulnerabilityMultiplier = SECTOR1_BOSS_VULNERABILITY_MULT;
        state.remainingStaggerSteps = SECTOR1_BOSS_STAGGER_DURATION_STEPS;
        state.status = 'staggered';
        state.statusStep = 0;
        state.currentTelegraph = null;
        staggerTriggeredThisStep = true;
        state.events.push({
          type: 'bossStaggerBreak',
          tick: state.tick,
          durationSteps: SECTOR1_BOSS_STAGGER_DURATION_STEPS,
          vulnerabilityMultiplier: SECTOR1_BOSS_VULNERABILITY_MULT,
        });
      }
    }
  }

  // 4. Apply incoming player damage (multiplied by 1.5x when vulnerable/staggered).
  const rawDamage = Math.max(0, input.incomingDamage ?? 0);
  if (rawDamage > 0) {
    const effectiveDamage = rawDamage * state.vulnerabilityMultiplier;
    state.hp = Math.max(0, state.hp - effectiveDamage);
  }

  // 5. Check boss defeat before continuing phase/attack progression.
  if (state.hp <= 0) {
    triggerBossDefeat(state);
    return state.events;
  }

  // 6. Check Phase 2 (<= <65%) and Phase 3 (<30%) HP transitions.
  applyPhaseTransitions(state);

  // 7. Tick active molten floor hazard zones in Phase 2 & Phase 3.
  advanceHazardZones(state);

  // 8. If staggered (either already or newly broken), skip attack progression this step.
  if (state.staggered || staggerTriggeredThisStep) {
    return state.events;
  }

  const combatPhase = state.phase as Sector1BossCombatPhase;

  if (state.status === 'cooldown') {
    if (state.cooldownRemaining > 0) {
      state.cooldownRemaining--;
      state.statusStep++;
    }
    if (state.cooldownRemaining <= 0) {
      state.status = 'idle';
      state.statusStep = 0;
    }
  }

  if (state.status === 'idle') {
    const pattern = pickNextSector1Pattern(state, combatPhase);
    const telegraph = buildSector1Telegraph(state, pattern, combatPhase, input.playerX, input.playerZ);
    state.currentTelegraph = telegraph;
    state.status = 'windup';
    state.statusStep = 0;
    state.events.push({ type: 'bossTelegraphStart', tick: state.tick, telegraph });
  } else if (state.status === 'windup' && state.currentTelegraph) {
    state.statusStep++;
    if (state.statusStep >= state.currentTelegraph.windupSteps) {
      state.status = 'active';
      state.statusStep = 0;
      state.events.push({
        type: 'bossAttackActive',
        tick: state.tick,
        telegraph: state.currentTelegraph,
      });
    }
  } else if (state.status === 'active' && state.currentTelegraph) {
    state.statusStep++;
    if (state.statusStep >= state.currentTelegraph.activeSteps) {
      state.status = 'recovery';
      state.statusStep = 0;
    }
  } else if (state.status === 'recovery' && state.currentTelegraph) {
    state.statusStep++;
    if (state.statusStep >= state.currentTelegraph.recoverySteps) {
      const cd = state.currentTelegraph.cooldownSteps;
      state.currentTelegraph = null;
      state.status = cd > 0 ? 'cooldown' : 'idle';
      state.statusStep = 0;
      state.cooldownRemaining = cd;
    }
  }

  return state.events;
}
