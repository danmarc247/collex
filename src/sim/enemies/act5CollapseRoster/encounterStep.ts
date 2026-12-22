/** One 1/60 s step of the Act V encounter simulation. */

import { normalizeAngleRad } from '../geometry';
import { evaluateAct5FinalePhaseTransition } from './bosses';
import type { Act5EncounterSimInput, Act5EncounterSimState, Act5SimEnemyEntity } from './encounterState';
import { ACT5_ENEMY_ROSTER } from './enemies.data';
import { evaluateAct5ArbiterShieldHit } from './orbitalArbiter';
import { createAct5ResonanceShockwave, stepAct5ResonanceShockwave } from './resonanceShockwave';
import { resolveAct5FinaleVictoryPayout } from './rewards';
import { round4 } from './rounding';
import { createAct5SingularityState, stepAct5SingularityState } from './singularity';
import { createAct5SweepingLaser, stepAct5SweepingLaser } from './sweepingLaser';
import { evaluateAct5WeaverBlinkAndTether } from './synapticWeaver';
import { ACT5_STEP_SECONDS } from './timing';
import {
  computeAct5PlayerSpeedWithDistortion,
  evaluateAct5HoundPounce,
  stepAct5TemporalDistortionFields,
} from './voidFractureHound';

/**
 * Advances the deterministic Act V Collapse & Wet Room Finale encounter by one fixed step (1/60s).
 */
export function stepAct5EncounterSim(
  state: Act5EncounterSimState,
  input: Act5EncounterSimInput,
  dt: number = ACT5_STEP_SECONDS,
): Act5EncounterSimState {
  const nextStep = state.stepCount + 1;
  const distortionFields = [...stepAct5TemporalDistortionFields(state.distortionFields)];

  let jumpRemainingSteps = Math.max(0, state.player.jumpRemainingSteps - 1);
  if (input.jump && jumpRemainingSteps === 0) {
    jumpRemainingSteps = 24;
  }
  const jumping = jumpRemainingSteps > 0;

  const speedStatus = computeAct5PlayerSpeedWithDistortion(
    state.player.baseSpeed,
    state.player.x,
    state.player.y,
    distortionFields,
  );
  const moveMag = Math.hypot(input.moveX, input.moveY);
  const moveNx = moveMag > 1e-6 ? input.moveX / moveMag : 0;
  const moveNy = moveMag > 1e-6 ? input.moveY / moveMag : 0;
  const playerX = round4(state.player.x + moveNx * speedStatus.effectiveSpeed * dt);
  const playerY = round4(state.player.y + moveNy * speedStatus.effectiveSpeed * dt);

  let playerHp = state.player.hp;
  let anomalyBuildup = state.player.anomalyBuildup;
  let anomalyStacks = state.player.anomalyStacks;

  const enemies: Act5SimEnemyEntity[] = [];
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    let nextX = enemy.x;
    let nextY = enemy.y;
    let nextHp = enemy.hp;
    let nextShield = enemy.shield;
    let nextMechCd = Math.max(0, enemy.mechanicCooldownSteps - 1);
    let nextTimer = enemy.attackTimerSteps - 1;
    const def = ACT5_ENEMY_ROSTER[enemy.kind];

    const dx = playerX - nextX;
    const dy = playerY - nextY;
    const dist = Math.hypot(dx, dy);
    const dirX = dist > 1e-6 ? dx / dist : 1;
    const dirY = dist > 1e-6 ? dy / dist : 0;
    const facingRad = normalizeAngleRad(Math.atan2(dirY, dirX));

    if (enemy.kind === 'synaptic_weaver') {
      const weaverRes = evaluateAct5WeaverBlinkAndTether({
        weaverX: nextX,
        weaverY: nextY,
        targetX: playerX,
        targetY: playerY,
        blinkCooldownRemainingSteps: nextMechCd,
        currentAnomalyBuildup: anomalyBuildup,
        currentAnomalyStacks: anomalyStacks,
      });
      if (weaverRes.blinked) {
        nextX = weaverRes.nextX;
        nextY = weaverRes.nextY;
        nextMechCd = weaverRes.nextBlinkCooldownSteps;
      }
      if (nextTimer <= 0 && weaverRes.tetherFired) {
        anomalyBuildup = weaverRes.anomalyBuildup;
        anomalyStacks = weaverRes.anomalyStacks;
      }
    } else if (enemy.kind === 'void_fracture_hound') {
      const houndRes = evaluateAct5HoundPounce({
        houndId: enemy.id,
        houndX: nextX,
        houndY: nextY,
        targetX: playerX,
        targetY: playerY,
        pounceCooldownRemainingSteps: nextMechCd,
        baseDamage: enemy.damage,
      });
      if (houndRes.pounced && houndRes.distortionField) {
        nextX = houndRes.nextX;
        nextY = houndRes.nextY;
        nextMechCd = houndRes.nextPounceCooldownSteps;
        distortionFields.push(houndRes.distortionField);
      } else if (dist > def.attackRange * 0.65) {
        nextX = round4(nextX + dirX * enemy.speed * dt);
        nextY = round4(nextY + dirY * enemy.speed * dt);
      }
    } else if (def.role === 'ranged') {
      if (dist < def.keepMin) {
        nextX = round4(nextX - dirX * enemy.speed * dt);
        nextY = round4(nextY - dirY * enemy.speed * dt);
      } else if (dist > def.keepMax) {
        nextX = round4(nextX + dirX * enemy.speed * dt);
        nextY = round4(nextY + dirY * enemy.speed * dt);
      }
    }

    if (input.fire) {
      if (enemy.kind === 'astrolabe_arbiter') {
        const hit = evaluateAct5ArbiterShieldHit({
          hp: nextHp,
          shieldHp: nextShield,
          rawDamage: 32,
          armor: enemy.armor,
          arbiterX: nextX,
          arbiterY: nextY,
          targetX: playerX,
          targetY: playerY,
          baseDamage: enemy.damage,
        });
        nextHp = hit.nextHp;
        nextShield = hit.nextShieldHp;
      } else {
        const dmg = Math.max(1, 32 - enemy.armor);
        const absorbed = Math.min(nextShield, dmg);
        nextShield -= absorbed;
        nextHp = Math.max(0, nextHp - (dmg - absorbed));
      }
    }

    if (nextTimer <= 0) {
      nextTimer = def.attackCooldown;
    }

    enemies.push({
      ...enemy,
      x: nextX,
      y: nextY,
      facingRad,
      hp: nextHp,
      shield: nextShield,
      mechanicCooldownSteps: nextMechCd,
      attackTimerSteps: nextTimer,
    });
  }

  // Advance Wet Room Finale Capstone Boss
  let bossInvuln = Math.max(0, state.finaleBoss.invulnerabilitySteps - 1);
  let bossHp = state.finaleBoss.hp;
  let singularity = state.finaleBoss.singularity;
  if (input.fire && bossInvuln <= 0 && bossHp > 0) {
    bossHp = Math.max(0, bossHp - 28);
  }

  const transition = evaluateAct5FinalePhaseTransition(state.finaleBoss.hp, bossHp, state.finaleBoss.maxHp);
  if (transition.transitioned) {
    bossInvuln = transition.invulnerabilitySteps;
    if (transition.nextPhase === 3 && singularity === null) {
      singularity = createAct5SingularityState();
    }
  }

  let activeShockwave = state.finaleBoss.activeShockwave;
  if (transition.resonanceShockwavesActive && !activeShockwave?.active) {
    activeShockwave = createAct5ResonanceShockwave(
      state.finaleBoss.x,
      state.finaleBoss.y,
      transition.nextPhase,
    );
  }
  if (activeShockwave?.active) {
    const swStep = stepAct5ResonanceShockwave(activeShockwave, {
      x: playerX,
      y: playerY,
      radius: state.player.radius,
      jumping,
    });
    activeShockwave = swStep.ring.active ? swStep.ring : null;
    if (swStep.hitPlayer) {
      playerHp = Math.max(0, playerHp - Math.round(swStep.damage * 0.25));
    }
  }

  let activeLaser = state.finaleBoss.activeLaser;
  if (transition.sweepingLasersActive && (!activeLaser || activeLaser.remainingSteps <= 0)) {
    activeLaser = createAct5SweepingLaser(
      state.finaleBoss.x,
      state.finaleBoss.y,
      Math.atan2(playerY - state.finaleBoss.y, playerX - state.finaleBoss.x),
      transition.nextPhase,
    );
  }
  if (activeLaser && activeLaser.remainingSteps > 0) {
    const laserStep = stepAct5SweepingLaser(activeLaser, {
      x: playerX,
      y: playerY,
      radius: state.player.radius,
    });
    activeLaser = laserStep.laser.remainingSteps > 0 ? laserStep.laser : null;
    if (laserStep.hitPlayer) {
      playerHp = Math.max(0, playerHp - Math.round(laserStep.damage * 0.1));
    }
  }

  let victoryPayout = state.victoryPayout;
  let endingTransitionTriggered = state.endingTransitionTriggered;
  if (singularity) {
    singularity = stepAct5SingularityState(singularity, input.fire ? 12 : 0);
    if (singularity.victoryTriggered && !victoryPayout) {
      victoryPayout = resolveAct5FinaleVictoryPayout(state.seed, state.friction);
      endingTransitionTriggered = victoryPayout.triggersEndingTransition;
    }
  }

  return {
    seed: state.seed,
    friction: state.friction,
    stepCount: nextStep,
    player: {
      x: playerX,
      y: playerY,
      hp: playerHp,
      maxHp: state.player.maxHp,
      baseSpeed: state.player.baseSpeed,
      effectiveSpeed: speedStatus.effectiveSpeed,
      radius: state.player.radius,
      jumping,
      jumpRemainingSteps,
      anomalyBuildup,
      anomalyStacks,
    },
    enemies,
    distortionFields,
    finaleBoss: {
      ...state.finaleBoss,
      hp: bossHp,
      phase: transition.nextPhase,
      invulnerabilitySteps: bossInvuln,
      sequenceIndex: state.finaleBoss.sequenceIndex + (transition.transitioned ? 1 : 0),
      activeShockwave,
      activeLaser,
      singularity,
      summonedAddTotal: state.finaleBoss.summonedAddTotal + transition.addSpawnCount,
    },
    victoryPayout,
    endingTransitionTriggered,
  };
}
