/** The Sector III zone bosses: refraction phases with their sentinels, and the split beam. */

import type { Entity } from 'koota';
import {
  ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
  ACT3_CAPSTONE_ATTACK_SPECS,
  ACT3_CAPSTONE_BOSS_SPEC,
  ACT3_ZONE_BOSS_IDS,
  ACT3_ZONE_BOSS_SPECS,
  type Act3ZoneBossId,
  createAct3BeamSplitState,
  evaluateAct3ZoneBossRefractionTransition,
  resolveAct3BossPhase,
  stepAct3BeamSplitState,
} from '../enemies';
import { Body, Position } from '../world/traits';
import { startMarkedAbility, stopMarkedAbilities } from './abilityTurns';
import { applyBossShift, registerLiveBoss } from './bossChoreography';
import { enemyDamage, hurtPlayer } from './combat';
import { DEATH_BLAST_WARN_STEPS } from './deathBlasts';
import { emit, run, type SimInternal } from './internal';
import { strikeThreat } from './preciseDodge';
import type { Sector3Behaviours, Sector3EnemyState } from './sector3State';
import { summonAround } from './sectorBehaviourKit';
import type { GalleryZoneId } from './zones/galleryArena';

export const BEAM = ACT3_CAPSTONE_ATTACK_SPECS.chrome_beam_split;

export const SECTOR3_BEHAVIOUR = {
  beamTelegraphSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
  /** Warning before an Ultraviolet Flare elite's body detonates. */
  flareFuseSteps: DEATH_BLAST_WARN_STEPS,
  /** A summoned sentinel is this many levels below its boss. */
  summonLevelDelta: 3,
} as const;

const ZONE_BOSS: Record<GalleryZoneId, Act3ZoneBossId> = Object.fromEntries(
  ACT3_ZONE_BOSS_IDS.map((id) => [ACT3_ZONE_BOSS_SPECS[id].tilesetId, id]),
) as Record<GalleryZoneId, Act3ZoneBossId>;

export function stepBoss(
  sim: SimInternal,
  s: Sector3Behaviours,
  e: Entity,
  st: Sector3EnemyState,
  h: { hp: number; max: number },
): void {
  const bossId = ZONE_BOSS[s.zoneId];
  const t = evaluateAct3ZoneBossRefractionTransition(bossId, st.lowestHpRatio, h.hp / h.max, 1);
  const phase = resolveAct3BossPhase(h.hp, h.max);
  const live = registerLiveBoss(sim, e);
  live.invulnTicks = st.immuneSteps;
  if (t.transitioned) {
    // A rescale or heal must never replay a threshold.
    st.lowestHpRatio = h.hp / h.max;
    applyBossShift(sim, live, phase, st.lowestHpRatio, t.invulnerabilitySteps);
    st.immuneSteps = t.invulnerabilitySteps;
    st.beam = null;
    stopMarkedAbilities(sim, e);
    st.beamCooldown = BEAM.cooldownSteps;
    summonAround(sim, e, st, 'heretic', t.summonCount, SECTOR3_BEHAVIOUR.summonLevelDelta);
    emit(sim, {
      type: 'boss',
      action: 'phase',
      kind: bossId,
      invulnTicks: t.invulnerabilitySteps,
      x: st.x,
      z: st.z,
    });
  }
  if (ACT3_ZONE_BOSS_SPECS[bossId].patterns.includes('chrome_beam_split')) stepBeam(sim, e, st, h, bossId);
}

function stepBeam(
  sim: SimInternal,
  e: Entity,
  st: Sector3EnemyState,
  h: { hp: number; max: number },
  bossId: Act3ZoneBossId,
): void {
  const pp = sim.player?.get(Position);
  if (!pp || run(sim.world).flow === 'dead') {
    st.beam = null;
    return;
  }
  if (!st.beam) {
    if (st.beamCooldown > 0) st.beamCooldown--;
    if (st.beamCooldown > 0 || st.immuneSteps > 0) return;
    if (Math.hypot(pp.x - st.x, pp.z - st.z) > BEAM.rangeMeters) return;
    const phase = resolveAct3BossPhase(h.hp, h.max);
    st.beam = createAct3BeamSplitState({
      phase,
      originX: st.x,
      originY: st.z,
      focusX: pp.x,
      focusY: pp.z,
    });
    startMarkedAbility(sim, e, st.beam.telegraphSteps + st.beam.activeSteps);
    const angle = Math.atan2(pp.x - st.x, pp.z - st.z);
    const reach = Math.hypot(pp.x - st.x, pp.z - st.z);
    // One warning strip per beam, from its emitter through the point where the three meet.
    for (const slot of [-1, 0, 1]) {
      const x = st.x + Math.cos(angle) * slot * st.beam.emitterSpanMeters;
      const z = st.z - Math.sin(angle) * slot * st.beam.emitterSpanMeters;
      emit(sim, {
        type: 'telegraph',
        entity: e as number,
        kind: 'understudy',
        archetype: bossId,
        x,
        z,
        angle: reach > 1e-6 ? Math.atan2(pp.x - x, pp.z - z) : angle,
        arc: BEAM.widthMeters / BEAM.rangeMeters,
        range: BEAM.rangeMeters,
        steps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
      });
    }
    return;
  }
  const radius = sim.player?.get(Body)?.radius ?? 0.4;
  const res = stepAct3BeamSplitState(st.beam, [{ id: 'player', x: pp.x, y: pp.z, radius }]);
  if (res.firedThisStep) emit(sim, { type: 'boss', action: 'attack', kind: bossId, x: st.x, z: st.z });
  if (res.firedThisStep && res.hits.length > 0) {
    // The roster's absolute numbers are for its own sandbox; here the boss's live damage counts.
    const mult = BEAM.damageMult * ACT3_CAPSTONE_BOSS_SPEC.phases[st.beam.phase].damageMultiplier;
    hurtPlayer(
      sim,
      enemyDamage(st.kind, st.level, false) * st.floorDamage * mult,
      st.x,
      st.z,
      BEAM.knockbackMeters,
      e,
      { warnSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS, threat: strikeThreat(sim, e) },
    );
  }
  st.beam = res.state;
  if (st.beam.stage === 'complete') {
    st.beam = null;
    st.beamCooldown = BEAM.cooldownSteps;
  }
}
