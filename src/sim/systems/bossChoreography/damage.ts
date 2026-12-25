import type { Entity } from 'koota';
import {
  ACT2_CAPSTONE_BOSS_SPEC,
  type BossPhase,
  resolveBossPhaseFromRatio,
  SECTOR2_ZONE_BOSS_PROFILES,
  type Sector2ZoneId,
} from '../../enemies';
import { TAU } from '../../math/angles';
import { Body, Clock, Enemy, Position } from '../../world/traits';
import { moveCircle } from '../collide';
import { emit, must, type SimInternal } from '../internal';
import { registerLiveBoss } from './register';
import { BOSS_PHASE_SHIFT_INVULN_TICKS, DEFAULT_SECTOR2_ZONE_ID } from './specs';
import { getWorldBossStore } from './state';
import type { LiveBossChoreographyState, PhaseShiftKnockbackImpulse } from './types';

/**
 * Evaluates a non-lethal boss hit against the `66%` (Phase 1 -> 2) and `33%` (Phase 2 -> 3)
 * HP thresholds. When crossed, grants `48` ticks (`0.8 s`) of invulnerability, emits a
 * `phaseShiftKnockback` shockwave impulse, pushes K-04 away if inside the shockwave radius,
 * and activates a `48`-tick floor shockwave ring telegraph.
 */
export function onBossDamaged(
  sim: SimInternal,
  entity: Entity,
  newHp: number,
  maxHp: number,
): PhaseShiftKnockbackImpulse | null {
  if (!sim.world.has(entity) || !entity.has(Enemy)) return null;
  if (newHp <= 0 || maxHp <= 0) return null;

  const state = registerLiveBoss(sim, entity);
  if (state.external || state.sector === 3 || state.sector === 4) return null;
  const hpRatio = Math.max(0, Math.min(1, newHp / maxHp));
  const targetPhase = resolveBossPhaseFromRatio(hpRatio);

  const crossedPhase2 = targetPhase >= 2 && !state.phase2Triggered;
  const crossedPhase3 = targetPhase >= 3 && !state.phase3Triggered;
  if (!crossedPhase2 && !crossedPhase3) {
    return null;
  }

  return applyBossShift(sim, state, targetPhase, hpRatio, BOSS_PHASE_SHIFT_INVULN_TICKS);
}

/** Apply the wave once, using the duration supplied by the fight that owns the transition. */
export function applyBossShift(
  sim: SimInternal,
  state: LiveBossChoreographyState,
  targetPhase: BossPhase,
  hpRatio: number,
  ticks: number,
): PhaseShiftKnockbackImpulse {
  const entity = state.entity;
  const fromPhase = state.phase;
  state.phase = targetPhase;
  if (targetPhase >= 2) state.phase2Triggered = true;
  if (targetPhase >= 3) state.phase3Triggered = true;
  state.invulnTicks = ticks;

  // Cancel any in-flight attack windup cleanly so the phase-shift pulse reads clearly.
  state.sequencer.phase = targetPhase;
  state.sequencer.currentAttack = null;
  state.sequencer.status = 'cooldown';
  state.sequencer.statusTick = 0;
  state.sequencer.cooldownRemaining = 12;
  state.activeAttackTelegraph = null;
  state.activeCapstonePattern = null;
  state.activeAct2Pattern = null;

  const bossPos = entity.get(Position);
  const bx = bossPos?.x ?? 0;
  const bz = bossPos?.z ?? 0;

  let dirX = 0;
  let dirZ = 1;
  if (sim.player && sim.world.has(sim.player)) {
    const pPos = must(sim.player.get(Position));
    const pRadius = sim.player.get(Body)?.radius ?? 0.4;
    const dx = pPos.x - bx;
    const dz = pPos.z - bz;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-6) {
      dirX = dx / dist;
      dirZ = dz / dist;
    }
    if (dist <= state.shockwaveRadiusMeters + pRadius) {
      moveCircle(
        sim.nav,
        pPos,
        dirX * state.shockwaveKnockbackMeters,
        dirZ * state.shockwaveKnockbackMeters,
        pRadius,
      );
      sim.player.set(Position, pPos);
    }
  }

  const tick = sim.world.get(Clock)?.tick ?? 0;
  const impulseZoneId = state.lateZoneId ?? state.sector2ZoneId ?? state.zoneId;
  const impulse: PhaseShiftKnockbackImpulse = {
    tick,
    entity: entity as number,
    zoneId: impulseZoneId,
    ...(state.sector !== 1 ? { bossArchetype: state.bossArchetype } : {}),
    bossName: state.bossName,
    fromPhase,
    toPhase: targetPhase,
    originX: bx,
    originZ: bz,
    radiusMeters: state.shockwaveRadiusMeters,
    knockbackMeters: state.shockwaveKnockbackMeters,
    dirX,
    dirZ,
    invulnTicks: ticks,
    hpRatio,
  };

  const store = getWorldBossStore(sim.world);
  state.lastPhaseShiftKnockback = impulse;
  state.phaseShiftHistory.push(impulse);

  state.activePhaseShiftRing = {
    kind: 'phase_shift_ring',
    entity: entity as number,
    zoneId: state.zoneId,
    ...(state.sector === 2 && state.sector2ZoneId
      ? {
          sector2ZoneId: state.sector2ZoneId,
          bossArchetype: state.bossArchetype,
          ringAccentHex: state.ringAccentHex,
        }
      : state.lateZoneId
        ? { bossArchetype: state.bossArchetype, ringAccentHex: state.ringAccentHex }
        : {}),
    phase: targetPhase,
    originX: bx,
    originZ: bz,
    radiusMeters: state.shockwaveRadiusMeters,
    remainingTicks: ticks,
    totalTicks: ticks,
    progress: 0,
    active: true,
  };

  emit(sim, {
    type: 'telegraph',
    entity: entity as number,
    kind: 'understudy',
    ...(state.sector === 2
      ? {
          archetype: state.bossArchetype,
          phase: targetPhase,
          invulnTicks: ticks,
        }
      : {}),
    x: bx,
    z: bz,
    angle: 0,
    arc: TAU,
    range: state.shockwaveRadiusMeters,
    steps: ticks,
  });

  if (state.sector === 2) {
    emit(sim, {
      type: 'boss',
      action: 'phase',
      kind: state.bossArchetype,
      archetype: state.bossArchetype,
      phase: targetPhase,
      invulnTicks: ticks,
      x: bx,
      z: bz,
    });
    const E = entity.get(Enemy);
    const bossLevel = E?.level ?? 10;
    const s2Zone = state.sector2ZoneId ?? DEFAULT_SECTOR2_ZONE_ID;
    const addSpec = state.isCapstone
      ? ACT2_CAPSTONE_BOSS_SPEC.phases[targetPhase]
      : SECTOR2_ZONE_BOSS_PROFILES[s2Zone].phases[targetPhase];
    const addKind = state.isCapstone
      ? (addSpec as (typeof ACT2_CAPSTONE_BOSS_SPEC.phases)[BossPhase]).addKind
      : (addSpec as (typeof SECTOR2_ZONE_BOSS_PROFILES)[Sector2ZoneId]['phases'][BossPhase]).addArchetype;
    if (addSpec.addSpawnCount > 0 && addKind) {
      store.pendingAddSpawns.push({
        bossEntity: entity as number,
        zoneId: s2Zone,
        addKind,
        count: addSpec.addSpawnCount,
        originX: bx,
        originZ: bz,
        level: Math.max(1, bossLevel - 2),
      });
    }
  }

  return impulse;
}
