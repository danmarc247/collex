import { round4 } from '../../math/rounding';
import { pointToSegmentDistSq } from '../../math/segments';
import { stepSlagFuses } from '../slagFuse';
import { circleCollidesWithCoverOrWall, computeRayDistance } from './collision';
import { detonateSlagCanister } from './containers';
import { applyUnitColdBuildup, applyUnitDamage, applyUnitShockBuildup } from './damage';
import { compareIds, segmentsIntersect } from './geometry';
import { HAZARD_TUNING } from './tuning.data';
import type { ArcChainTarget, ArcPylon, TrapSimEvent, TrapSimState, TrapUnit } from './types';

function stepCoolantPools(state: TrapSimState): void {
  for (const pool of state.coolantPools) {
    if (pool.expired) continue;

    for (const unit of state.units) {
      if (!unit.alive) continue;
      const dist = Math.hypot(unit.x - pool.x, unit.z - pool.z);
      if (dist <= pool.radius) {
        if (!unit.frozen) {
          unit.speedMult = Math.min(unit.speedMult, pool.speedMult);
          applyUnitColdBuildup(state, unit, pool.coldBuildupPerStep, pool.id);
        }
        state.events.push({
          type: 'coolantSlowApplied',
          poolId: pool.id,
          unitId: unit.id,
          speedMult: unit.speedMult,
          coldBuildup: unit.coldBuildup,
        });
      }
    }

    pool.remainingSteps -= 1;
    if (pool.remainingSteps <= 0) {
      pool.remainingSteps = 0;
      pool.expired = true;
      state.events.push({
        type: 'coolantPoolExpired',
        poolId: pool.id,
        x: pool.x,
        z: pool.z,
      });
    }
  }
}

function applyKnockback(state: TrapSimState, unit: TrapUnit, kx: number, kz: number): void {
  const steps = 4;
  const sx = kx / steps;
  const sz = kz / steps;
  for (let i = 0; i < steps; i++) {
    const nx = unit.x + sx;
    const nz = unit.z + sz;
    if (!circleCollidesWithCoverOrWall(state, nx, nz, unit.radius)) {
      unit.x = nx;
      unit.z = nz;
    } else {
      break;
    }
  }
}

function stepPressureVents(state: TrapSimState): void {
  for (const vent of state.pressureVents) {
    if (!vent.enabled) continue;
    vent.elapsedSteps += 1;
    const cyclePos = (vent.elapsedSteps + vent.phaseSteps) % vent.intervalSteps;
    const needsRay = cyclePos === 0 || (vent.active && vent.activeRemainingSteps > 0);
    const effectiveRange = needsRay
      ? computeRayDistance(state, vent.x, vent.z, vent.dirX, vent.dirZ, vent.range)
      : 0;

    if (cyclePos === 0) {
      const wasActive = vent.active;
      vent.active = true;
      vent.activeRemainingSteps = vent.activeSteps;
      vent.hitUnitIdsThisBurst.length = 0;
      if (!wasActive) {
        state.events.push({
          type: 'pressureVentStart',
          ventId: vent.id,
          x: vent.x,
          z: vent.z,
          dirX: vent.dirX,
          dirZ: vent.dirZ,
          range: vent.range,
          effectiveRange: round4(effectiveRange),
        });
      }
    } else if (vent.active && vent.activeRemainingSteps <= 0) {
      vent.active = false;
      vent.hitUnitIdsThisBurst.length = 0;
      state.events.push({
        type: 'pressureVentEnd',
        ventId: vent.id,
        x: vent.x,
        z: vent.z,
      });
    }

    if (!vent.active) continue;
    vent.activeRemainingSteps = Math.max(0, vent.activeRemainingSteps - 1);

    for (const unit of state.units) {
      if (!unit.alive) continue;
      const vx = unit.x - vent.x;
      const vz = unit.z - vent.z;
      const along = vx * vent.dirX + vz * vent.dirZ;
      if (along < -unit.radius || along > effectiveRange + unit.radius) continue;
      const perp = Math.abs(vx * -vent.dirZ + vz * vent.dirX);
      if (perp > vent.halfWidth + unit.radius) continue;

      unit.obscured = true;
      if (vent.hitUnitIdsThisBurst.includes(unit.id)) continue;
      vent.hitUnitIdsThisBurst.push(unit.id);

      unit.stagger = round4(unit.stagger + vent.stagger);
      if (unit.stagger >= HAZARD_TUNING.ailments.threshold) {
        unit.stagger = round4(unit.stagger - HAZARD_TUNING.ailments.threshold);
        unit.staggered = true;
        unit.staggerSteps = HAZARD_TUNING.ailments.staggerDurationSteps;
      }

      const kx = round4(vent.dirX * vent.knockback);
      const kz = round4(vent.dirZ * vent.knockback);
      applyKnockback(state, unit, kx, kz);
      if (vent.damage > 0) {
        applyUnitDamage(state, unit, vent.damage, 'vent', vent.id);
      }

      state.events.push({
        type: 'pressureVentHit',
        ventId: vent.id,
        unitId: unit.id,
        stagger: vent.stagger,
        knockbackX: kx,
        knockbackZ: kz,
        damage: vent.damage,
      });
    }
  }
}

function unitCrossedBeam(unit: TrapUnit, pylon: ArcPylon): boolean {
  if (segmentsIntersect(unit.prevX, unit.prevZ, unit.x, unit.z, pylon.ax, pylon.az, pylon.bx, pylon.bz)) {
    return true;
  }
  const threshold = pylon.beamWidth + unit.radius;
  return (
    pointToSegmentDistSq(unit.x, unit.z, pylon.ax, pylon.az, pylon.bx, pylon.bz) <= threshold * threshold
  );
}

function stepArcPylons(state: TrapSimState): void {
  for (const pylon of state.arcPylons) {
    if (!pylon.enabled) continue;

    if (!pylon.armed) {
      if (pylon.cooldownSteps > 0) {
        pylon.cooldownSteps -= 1;
      }
      if (pylon.cooldownSteps <= 0) {
        pylon.cooldownSteps = 0;
        pylon.armed = true;
        state.events.push({ type: 'arcPylonRearmed', pylonId: pylon.id });
      }
      continue;
    }

    const triggerUnit = state.units.find((u) => u.alive && unitCrossedBeam(u, pylon));
    if (!triggerUnit) continue;

    pylon.armed = false;
    pylon.cooldownSteps = pylon.rearmSteps;

    applyUnitShockBuildup(state, triggerUnit, pylon.shockBuildup, pylon.id);
    applyUnitDamage(state, triggerUnit, pylon.damage, 'arc', pylon.id);

    const chainedSet = new Set<string>([triggerUnit.id]);
    const chainTargets: ArcChainTarget[] = [];
    let currentSource = triggerUnit;
    let chainDmg = pylon.damage;
    let chainShock = pylon.shockBuildup;

    for (let hop = 0; hop < pylon.maxChains; hop++) {
      chainDmg = round4(chainDmg * pylon.chainDamageFalloff);
      chainShock = round4(chainShock * pylon.chainShockFalloff);

      let nearest: TrapUnit | null = null;
      let nearestDist = pylon.chainRange + 1e-9;

      for (const candidate of state.units) {
        if (!candidate.alive || chainedSet.has(candidate.id)) continue;
        const d = Math.hypot(candidate.x - currentSource.x, candidate.z - currentSource.z);
        if (d > nearestDist) continue;
        // The first unit in range always counts, also one that stands exactly at the end of the range.
        if (!nearest || d < nearestDist - 1e-9 || compareIds(candidate.id, nearest.id) < 0) {
          nearest = candidate;
          nearestDist = d;
        }
      }

      if (!nearest) break;

      chainedSet.add(nearest.id);
      applyUnitShockBuildup(state, nearest, chainShock, pylon.id);
      applyUnitDamage(state, nearest, chainDmg, 'arc', pylon.id);
      chainTargets.push({
        fromUnitId: currentSource.id,
        toUnitId: nearest.id,
        damage: chainDmg,
        shockBuildup: chainShock,
      });
      currentSource = nearest;
    }

    state.events.push({
      type: 'arcPylonTriggered',
      pylonId: pylon.id,
      triggerUnitId: triggerUnit.id,
      shockBuildup: pylon.shockBuildup,
      damage: pylon.damage,
      chainTargets,
    });
  }
}

function stepUnitStatusTimers(state: TrapSimState): void {
  for (const unit of state.units) {
    if (!unit.alive) {
      unit.prevX = unit.x;
      unit.prevZ = unit.z;
      continue;
    }

    if (unit.burnActive) {
      unit.burnSteps -= 1;
      unit.burnTickTimer -= 1;
      if (unit.burnTickTimer <= 0) {
        unit.burnTickTimer = HAZARD_TUNING.ailments.burnTickInterval;
        applyUnitDamage(state, unit, HAZARD_TUNING.ailments.burnDotPerTick, 'slag', 'burn_dot');
      }
      if (unit.burnSteps <= 0) {
        unit.burnActive = false;
        unit.burnSteps = 0;
      }
    }

    if (unit.frozen) {
      unit.frozenSteps -= 1;
      unit.speedMult = 0;
      if (unit.frozenSteps <= 0) {
        unit.frozen = false;
        unit.frozenSteps = 0;
      }
    }

    if (unit.shockActive) {
      unit.shockSteps -= 1;
      if (unit.shockSteps <= 0) {
        unit.shockActive = false;
        unit.shockSteps = 0;
      }
    }

    if (unit.staggered) {
      unit.staggerSteps -= 1;
      if (unit.staggerSteps <= 0) {
        unit.staggered = false;
        unit.staggerSteps = 0;
      }
    }

    unit.prevX = unit.x;
    unit.prevZ = unit.z;
  }
}

/**
 * Advances the environmental traps and destructible cover simulation by one fixed `1/60 s` step.
 * Clears `state.events` at the start of the step.
 */
export function stepTrapsAndDestructibles(state: TrapSimState): TrapSimEvent[] {
  state.events.length = 0;
  state.tick += 1;

  for (const unit of state.units) {
    unit.speedMult = unit.frozen ? 0 : 1;
    unit.obscured = false;
  }

  stepSlagFuses(state, detonateSlagCanister);
  stepCoolantPools(state);
  stepPressureVents(state);
  stepArcPylons(state);
  stepUnitStatusTimers(state);

  return state.events;
}

/** Advances the simulation by `count` fixed steps and returns all emitted events in order. */
export function stepManyTraps(state: TrapSimState, count: number): TrapSimEvent[] {
  const all: TrapSimEvent[] = [];
  for (let i = 0; i < count; i++) {
    const evs = stepTrapsAndDestructibles(state);
    all.push(...evs);
  }
  return all;
}
