/** One 1/60 s step of the Act III encounter simulation. */

import { normalizeAngleRad } from '../geometry';
import { applyAct3OpticMitigation } from './affixes';
import { ACT3_AFFIX_DEFS } from './affixes.data';
import { createAct3BeamSplitState, stepAct3BeamSplitState } from './beamSplit';
import { evaluateAct3BossPhaseTransition, evaluateAct3ZoneBossRefractionTransition } from './bosses';
import type { Act3EncounterSimInput, Act3EncounterSimState, Act3SimEnemyEntity } from './encounterState';
import { ACT3_ENEMY_ROSTER } from './enemies.data';
import { type Act3MonolithBarrierField, evaluateAct3MonolithBarrier } from './monolithWarden';
import { resolveAct3OpticStalkerAmbush } from './opticStalker';
import { evaluateAct3SentinelDeflection } from './refractiveSentinel';
import { ACT3_STEP_SECONDS } from './timing';

/**
 * Advances the deterministic Act III Gallery & Optic encounter by one fixed simulation step (1/60s).
 */
export function stepAct3EncounterSim(
  state: Act3EncounterSimState,
  input: Act3EncounterSimInput,
  dt: number = ACT3_STEP_SECONDS,
): Act3EncounterSimState {
  const nextStep = state.stepCount + 1;
  const moveMag = Math.hypot(input.moveX, input.moveY);
  const moveNx = moveMag > 1e-6 ? input.moveX / moveMag : 0;
  const moveNy = moveMag > 1e-6 ? input.moveY / moveMag : 0;
  const playerSpeed = 5.0;

  const playerX = Number((state.player.x + moveNx * playerSpeed * dt).toFixed(4));
  const playerY = Number((state.player.y + moveNy * playerSpeed * dt).toFixed(4));
  let playerHp = state.player.hp;
  let vulnerabilitySteps = Math.max(0, state.player.vulnerabilitySteps - 1);

  const barriers: Act3MonolithBarrierField[] = state.barriers
    .map((b) => ({ ...b, remainingSteps: b.remainingSteps - 1 }))
    .filter((b) => b.remainingSteps > 0 && b.hp > 0);

  const enemies: Act3SimEnemyEntity[] = [];
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = playerX - enemy.x;
    const dy = playerY - enemy.y;
    const dist = Math.hypot(dx, dy);
    const dirX = dist > 1e-6 ? dx / dist : 1;
    const dirY = dist > 1e-6 ? dy / dist : 0;
    const facingRad = normalizeAngleRad(Math.atan2(dirY, dirX));
    const def = ACT3_ENEMY_ROSTER[enemy.kind];

    let nextX = enemy.x;
    let nextY = enemy.y;
    if (def.role === 'melee' && dist > def.attackRange * 0.85) {
      nextX = Number((enemy.x + dirX * enemy.speed * dt).toFixed(4));
      nextY = Number((enemy.y + dirY * enemy.speed * dt).toFixed(4));
    } else if (def.role === 'ranged' && dist < def.keepMin) {
      nextX = Number((enemy.x - dirX * enemy.speed * dt).toFixed(4));
      nextY = Number((enemy.y - dirY * enemy.speed * dt).toFixed(4));
    } else if (def.role === 'ranged' && dist > def.keepMax) {
      nextX = Number((enemy.x + dirX * enemy.speed * dt).toFixed(4));
      nextY = Number((enemy.y + dirY * enemy.speed * dt).toFixed(4));
    }

    let nextHp = enemy.hp;
    let nextShield = enemy.shield;
    let nextCloaked = enemy.cloaked;
    let nextBarrierDeployed = enemy.barrierDeployed;
    let nextTimer = enemy.attackTimerSteps - 1;

    if (input.fire) {
      const affix = enemy.affixId ? ACT3_AFFIX_DEFS[enemy.affixId] : null;
      const incomingTravelAngle = normalizeAngleRad(facingRad + Math.PI);
      const deflected =
        enemy.kind === 'refractive_sentinel'
          ? evaluateAct3SentinelDeflection({
              sentinelFacingRad: facingRad,
              projectileTravelAngleRad: incomingTravelAngle,
              projectileDamage: 18,
            }).deflected
          : false;

      if (!deflected) {
        const hit = applyAct3OpticMitigation({
          hp: nextHp,
          shield: nextShield,
          rawDamage: 18,
          armor: enemy.armor,
          affix,
          stepIndex: nextStep,
        });
        nextHp = hit.nextHp;
        nextShield = hit.nextShield;
      }
    }

    if (enemy.kind === 'optic_stalker' && nextCloaked && dist <= def.attackRange) {
      const ambush = resolveAct3OpticStalkerAmbush({
        cloaked: nextCloaked,
        distanceToTarget: dist,
        baseDamage: enemy.damage,
      });
      if (ambush.ambushed) {
        nextCloaked = ambush.nextCloaked;
        vulnerabilitySteps = Math.max(vulnerabilitySteps, ambush.vulnerabilityDurationSteps);
        playerHp = Math.max(0, playerHp - Math.round(ambush.burstDamage * 0.25));
      }
    }

    if (enemy.kind === 'monolith_warden' && !nextBarrierDeployed) {
      const decision = evaluateAct3MonolithBarrier({
        hp: nextHp,
        maxHp: enemy.maxHp,
        barrierActive: false,
        cooldownRemainingSteps: 0,
        wardenX: nextX,
        wardenY: nextY,
        facingRad,
      });
      if (decision.shouldDeploy && decision.barrier) {
        nextBarrierDeployed = true;
        barriers.push(decision.barrier);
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
      cloaked: nextCloaked,
      barrierDeployed: nextBarrierDeployed,
      attackTimerSteps: nextTimer,
    });
  }

  // Advance Zone Boss HP under player fire and handle 75/50/25% refraction transitions
  let zoneBossInvuln = Math.max(0, state.zoneBoss.invulnerabilitySteps - 1);
  let zoneBossHp = state.zoneBoss.hp;
  if (input.fire && zoneBossInvuln <= 0 && zoneBossHp > 0) {
    zoneBossHp = Math.max(0, zoneBossHp - 14);
  }
  const zoneTrans = evaluateAct3ZoneBossRefractionTransition(
    state.zoneBoss.id,
    state.zoneBoss.hp,
    zoneBossHp,
    state.zoneBoss.maxHp,
  );
  if (zoneTrans.transitioned) {
    zoneBossInvuln = zoneTrans.invulnerabilitySteps;
  }

  // Advance Capstone Boss 3-phase and multi-stage beam-split telegraph
  let capInvuln = Math.max(0, state.capstoneBoss.invulnerabilitySteps - 1);
  let capHp = state.capstoneBoss.hp;
  if (input.fire && capInvuln <= 0 && capHp > 0) {
    capHp = Math.max(0, capHp - 18);
  }
  const capTrans = evaluateAct3BossPhaseTransition(state.capstoneBoss.hp, capHp, state.capstoneBoss.maxHp);
  if (capTrans.transitioned) {
    capInvuln = capTrans.invulnerabilitySteps;
  }

  const beamStep = stepAct3BeamSplitState(state.capstoneBoss.beamSplit, [
    { id: 'player', x: playerX, y: playerY, radius: state.player.radius },
  ]);
  for (const hit of beamStep.hits) {
    if (hit.targetId === 'player' && beamStep.firedThisStep) {
      playerHp = Math.max(0, playerHp - Math.round(hit.damage * 0.35));
    }
  }

  let nextBeamSplit = beamStep.state;
  let nextSeq = state.capstoneBoss.sequenceIndex;
  if (nextBeamSplit.stage === 'complete') {
    nextSeq += 1;
    nextBeamSplit = createAct3BeamSplitState({
      phase: capTrans.nextPhase,
      originX: state.capstoneBoss.x,
      originY: state.capstoneBoss.y,
      focusX: playerX,
      focusY: playerY,
    });
  }

  const telegraphTimerSteps =
    nextBeamSplit.stage === 'telegraph'
      ? Math.max(0, nextBeamSplit.telegraphSteps - nextBeamSplit.elapsedSteps)
      : 0;

  return {
    seed: state.seed,
    stepCount: nextStep,
    player: {
      x: playerX,
      y: playerY,
      hp: playerHp,
      maxHp: state.player.maxHp,
      radius: state.player.radius,
      vulnerabilitySteps,
    },
    enemies,
    barriers,
    zoneBoss: {
      ...state.zoneBoss,
      hp: zoneBossHp,
      stage: zoneTrans.nextStage,
      invulnerabilitySteps: zoneBossInvuln,
      summonTotal: state.zoneBoss.summonTotal + zoneTrans.summonCount,
    },
    capstoneBoss: {
      ...state.capstoneBoss,
      hp: capHp,
      phase: capTrans.nextPhase,
      invulnerabilitySteps: capInvuln,
      sequenceIndex: nextSeq,
      telegraphTimerSteps,
      beamSplit: nextBeamSplit,
    },
  };
}
