/** One 1/60 s step of the Act IV encounter simulation. */

import { normalizeAngleRad, TAU } from '../geometry';
import { applyAct4BleachMitigation } from './affixes';
import { ACT4_AFFIX_DEFS } from './affixes.data';
import { evaluateAct4BossPhaseTransition, evaluateAct4ZoneBossTransition } from './bosses';
import { evaluateAct4CryoLockPulse, evaluateAct4CryoShieldBlock } from './cryoShield';
import { type Act4DraftingProjectile, evaluateAct4DraftingDroneVolley } from './draftingDrone';
import type {
  Act4EncounterSimInput,
  Act4EncounterSimState,
  Act4SimArenaHazard,
  Act4SimEnemyEntity,
} from './encounterState';
import { computeAct4EnemyStats } from './enemies';
import { ACT4_ENEMY_ROSTER } from './enemies.data';
import { evaluateAct4MonochromeAuditStep } from './monochromeAuditor';
import { createAct4OverexposureSweepState, stepAct4OverexposureSweepState } from './overexposureSweep';
import { ACT4_STEP_SECONDS } from './timing';
import { resolveAct4VellumPhantomAmbush } from './vellumPhantom';
import {
  type Act4VolatileBurstState,
  createAct4VolatileDeathBurst,
  stepAct4VolatileDeathBurst,
} from './volatileBurst';

/**
 * Advances the deterministic Act IV Bleached Space encounter by one fixed simulation step (1/60s).
 */
export function stepAct4EncounterSim(
  state: Act4EncounterSimState,
  input: Act4EncounterSimInput,
  dt: number = ACT4_STEP_SECONDS,
): Act4EncounterSimState {
  const nextStep = state.stepCount + 1;
  const moveMag = Math.hypot(input.moveX, input.moveY);
  const moveNx = moveMag > 1e-6 ? input.moveX / moveMag : 0;
  const moveNy = moveMag > 1e-6 ? input.moveY / moveMag : 0;
  const playerSpeed = 5.2;
  const playerVx = Number((moveNx * playerSpeed).toFixed(4));
  const playerVy = Number((moveNy * playerSpeed).toFixed(4));
  const playerX = Number((state.player.x + playerVx * dt).toFixed(4));
  const playerY = Number((state.player.y + playerVy * dt).toFixed(4));

  let playerHp = state.player.hp;
  let playerResource = state.player.resource;
  let chillStacks = Math.max(0, Number((state.player.chillStacks - 0.05).toFixed(3)));
  let vulnerabilitySteps = Math.max(0, state.player.vulnerabilitySteps - 1);

  // Advance active projectiles
  const projectiles: Act4DraftingProjectile[] = [];
  for (const proj of state.projectiles) {
    const nextRem = proj.remainingSteps - 1;
    if (nextRem <= 0) continue;
    const nx = Number((proj.x + proj.vx * dt).toFixed(4));
    const ny = Number((proj.y + proj.vy * dt).toFixed(4));
    if (Math.hypot(nx - playerX, ny - playerY) <= proj.radius + state.player.radius) {
      playerHp = Math.max(0, playerHp - Math.round(proj.damage * 0.2));
      continue;
    }
    projectiles.push({ ...proj, x: nx, y: ny, remainingSteps: nextRem });
  }

  // Advance active volatile death bursts
  const volatileBursts: Act4VolatileBurstState[] = [];
  for (const burst of state.volatileBursts) {
    const res = stepAct4VolatileDeathBurst(burst, [
      { id: 'player', x: playerX, y: playerY, radius: state.player.radius },
    ]);
    for (const hit of res.hits) {
      if (hit.targetId === 'player') {
        playerHp = Math.max(0, playerHp - Math.round(hit.damage * 0.25));
      }
    }
    if (!res.state.detonated) {
      volatileBursts.push(res.state);
    }
  }

  // Advance existing hazards
  let hazards: Act4SimArenaHazard[] = state.hazards
    .map((h) => ({ ...h, remainingSteps: h.remainingSteps - 1 }))
    .filter((h) => h.remainingSteps > 0);

  const enemies: Act4SimEnemyEntity[] = [];
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = playerX - enemy.x;
    const dy = playerY - enemy.y;
    const dist = Math.hypot(dx, dy);
    const dirX = dist > 1e-6 ? dx / dist : 1;
    const dirY = dist > 1e-6 ? dy / dist : 0;
    const facingRad = normalizeAngleRad(Math.atan2(dirY, dirX));
    const def = ACT4_ENEMY_ROSTER[enemy.kind];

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
    let nextBarrier = enemy.barrier;
    let nextCloaked = enemy.cloaked;
    let nextTimer = enemy.attackTimerSteps - 1;

    if (input.fire) {
      const affix = enemy.affixId ? ACT4_AFFIX_DEFS[enemy.affixId] : null;
      const incomingAngle = normalizeAngleRad(facingRad + Math.PI);
      let rawDmg = 24;
      if (enemy.kind === 'cryo_lock_warden' && nextShield > 0) {
        const shieldBlock = evaluateAct4CryoShieldBlock({
          wardenFacingRad: facingRad,
          shieldActive: true,
          shieldHp: nextShield,
          incomingTravelAngleRad: incomingAngle,
          incomingDamage: rawDmg,
        });
        nextShield = shieldBlock.nextShieldHp;
        rawDmg = shieldBlock.hpDamage;
      }
      if (rawDmg > 0) {
        const hit = applyAct4BleachMitigation({
          hp: nextHp,
          shield: nextShield,
          rawDamage: rawDmg,
          armor: enemy.armor,
          affix,
          stepIndex: nextStep,
        });
        nextHp = hit.nextHp;
        nextShield = hit.nextShield;
      }
      if (nextHp <= 0 && affix && affix.deathExplosionRadius > 0) {
        const burst = createAct4VolatileDeathBurst({
          sourceId: enemy.id,
          x: nextX,
          y: nextY,
          baseDamage: enemy.damage,
          affix,
        });
        if (burst) volatileBursts.push(burst);
      }
    }

    if (enemy.kind === 'drafting_drone' && nextTimer <= 0) {
      const volley = evaluateAct4DraftingDroneVolley({
        droneX: nextX,
        droneY: nextY,
        playerX,
        playerY,
        playerVx,
        playerVy,
        baseDamage: enemy.damage,
      });
      projectiles.push(...volley.projectiles);
      nextTimer = def.attackCooldown;
    } else if (enemy.kind === 'cryo_lock_warden' && nextTimer <= 0) {
      const pulse = evaluateAct4CryoLockPulse({
        wardenX: nextX,
        wardenY: nextY,
        shieldActive: nextShield > 0,
        targets: [{ id: 'player', x: playerX, y: playerY, currentChill: chillStacks }],
      });
      if (pulse.triggered && pulse.hits[0]) {
        chillStacks = pulse.hits[0].nextChill;
      }
      nextTimer = def.attackCooldown;
    } else if (enemy.kind === 'vellum_phantom' && nextCloaked && dist <= def.attackRange) {
      const ambush = resolveAct4VellumPhantomAmbush({
        cloaked: nextCloaked,
        distanceToTarget: dist,
        baseDamage: enemy.damage,
      });
      if (ambush.ambushed) {
        nextCloaked = ambush.nextCloaked;
        vulnerabilitySteps = Math.max(vulnerabilitySteps, ambush.vulnerabilityDurationSteps);
        playerHp = Math.max(0, playerHp - Math.round(ambush.burstDamage * 0.2));
      }
    } else if (enemy.kind === 'monochrome_auditor') {
      const audit = evaluateAct4MonochromeAuditStep({
        auditorX: nextX,
        auditorY: nextY,
        auditorBarrier: nextBarrier,
        playerX,
        playerY,
        playerResource,
      });
      playerResource = audit.nextPlayerResource;
      nextBarrier = audit.nextAuditorBarrier;
    }

    if (nextTimer <= 0) {
      nextTimer = def.attackCooldown;
    }

    if (nextHp > 0) {
      enemies.push({
        ...enemy,
        x: nextX,
        y: nextY,
        facingRad,
        hp: nextHp,
        shield: nextShield,
        barrier: nextBarrier,
        cloaked: nextCloaked,
        attackTimerSteps: nextTimer,
      });
    }
  }

  // Advance Zone Boss HP and 75/50/25% threshold transitions
  let zoneBossInvuln = Math.max(0, state.zoneBoss.invulnerabilitySteps - 1);
  let zoneBossHp = state.zoneBoss.hp;
  if (input.fire && zoneBossInvuln <= 0 && zoneBossHp > 0) {
    zoneBossHp = Math.max(0, zoneBossHp - 18);
  }
  const zoneTrans = evaluateAct4ZoneBossTransition(
    state.zoneBoss.id,
    state.zoneBoss.hp,
    zoneBossHp,
    state.zoneBoss.maxHp,
  );
  if (zoneTrans.transitioned) {
    zoneBossInvuln = zoneTrans.invulnerabilitySteps;
  }

  // Advance Capstone Boss 3-phase transitions and multi-stage overexposure sweep
  let capInvuln = Math.max(0, state.capstoneBoss.invulnerabilitySteps - 1);
  let capHp = state.capstoneBoss.hp;
  if (input.fire && capInvuln <= 0 && capHp > 0) {
    capHp = Math.max(0, capHp - 24);
  }
  const capTrans = evaluateAct4BossPhaseTransition(state.capstoneBoss.hp, capHp, state.capstoneBoss.maxHp);
  if (capTrans.transitioned) {
    capInvuln = capTrans.invulnerabilitySteps;
    if (capTrans.clearsExistingHazards) {
      hazards = [
        {
          id: `phase_${capTrans.nextPhase}_${capTrans.arenaHazard}_${nextStep}`,
          kind: capTrans.arenaHazard,
          x: state.capstoneBoss.x,
          y: state.capstoneBoss.y,
          radiusMeters: 4.5,
          remainingSteps: 480,
        },
      ];
    }
    if (capTrans.addKind && capTrans.addSpawnCount > 0) {
      const addDef = ACT4_ENEMY_ROSTER[capTrans.addKind];
      const addStats = computeAct4EnemyStats(capTrans.addKind);
      for (let i = 0; i < capTrans.addSpawnCount; i++) {
        const angle = (i * TAU) / capTrans.addSpawnCount;
        enemies.push({
          id: `boss_add_p${capTrans.nextPhase}_${capTrans.addKind}_${nextStep}_${i}`,
          kind: capTrans.addKind,
          x: Number((state.capstoneBoss.x + Math.cos(angle) * 3.5).toFixed(4)),
          y: Number((state.capstoneBoss.y + Math.sin(angle) * 3.5).toFixed(4)),
          facingRad: normalizeAngleRad(angle + Math.PI),
          hp: addStats.hp,
          maxHp: addStats.hp,
          shield: addStats.shield,
          barrier: 0,
          speed: addStats.speed,
          damage: addStats.damage,
          armor: addStats.armor,
          radius: addStats.radius,
          affixId: null,
          cloaked: capTrans.addKind === 'vellum_phantom',
          attackTimerSteps: addDef.attackCooldown,
        });
      }
    }
  }

  const sweepStep = stepAct4OverexposureSweepState(state.capstoneBoss.sweepState, [
    { id: 'player', x: playerX, y: playerY, radius: state.player.radius },
  ]);
  for (const hit of sweepStep.hits) {
    if (hit.targetId === 'player' && sweepStep.firedThisStep) {
      playerHp = Math.max(0, playerHp - Math.round(hit.damage * 0.3));
    }
  }

  let nextSweepState = sweepStep.state;
  let nextSeq = state.capstoneBoss.sequenceIndex;
  if (nextSweepState.stage === 'complete') {
    nextSeq += 1;
    nextSweepState = createAct4OverexposureSweepState({
      phase: capTrans.nextPhase,
      originX: state.capstoneBoss.x,
      originY: state.capstoneBoss.y,
      baseAngleRad: nextSeq * 0.4,
    });
  }

  const telegraphTimerSteps =
    nextSweepState.stage === 'telegraph'
      ? Math.max(0, nextSweepState.telegraphSteps - nextSweepState.elapsedSteps)
      : 0;

  return {
    seed: state.seed,
    stepCount: nextStep,
    player: {
      x: playerX,
      y: playerY,
      vx: playerVx,
      vy: playerVy,
      hp: playerHp,
      maxHp: state.player.maxHp,
      resource: playerResource,
      maxResource: state.player.maxResource,
      radius: state.player.radius,
      chillStacks,
      vulnerabilitySteps,
    },
    enemies,
    projectiles,
    volatileBursts,
    hazards,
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
      sweepState: nextSweepState,
    },
  };
}
