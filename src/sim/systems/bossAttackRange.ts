/** A ranged boss can aim into the crowd even when it stands outside it. */
import { BOSS_PATTERN_SPECS, BOSS_PHASE_CADENCE, isPointInBossAttack } from '../ai/bossChoreography';
import { ACT2_CAPSTONE_ATTACK_SPECS, ACT2_CAPSTONE_BOSS_SPEC } from '../enemies/act2FoundryRoster';
import { ACT5_FINALE_ATTACK_SPECS } from '../enemies/act5CollapseRoster';
import { pointToSegmentDistance } from '../enemies/geometry';
import { LATE_ZONE_BOSS_PROFILES } from '../enemies/lateZoneBosses';
import { SECTOR2_ZONE_BOSS_PROFILES } from '../enemies/sector2Roster';
import {
  ACT2_TO_BASE_BOSS_PATTERN,
  getSector1ZoneBossSpec,
  type LiveBossAttackTelegraph,
  type LiveBossChoreographyState,
} from './bossChoreography';
import { MARKED_ATTACK_RANGE } from './markedAttacks';

/** Only the painted attack counts during a windup or strike. The finale beam has no segments. */
export function bossMarkNear({ attack }: LiveBossAttackTelegraph, x: number, z: number): boolean {
  const d = Math.hypot(x - attack.originX, z - attack.originZ);
  if (d <= MARKED_ATTACK_RANGE) return true;
  if (attack.pattern === 'piercing_lance' && !attack.segments.length) {
    const endX = attack.originX + Math.sin(attack.angle) * attack.rangeMeters;
    const endZ = attack.originZ + Math.cos(attack.angle) * attack.rangeMeters;
    return (
      pointToSegmentDistance(x, z, attack.originX, attack.originZ, endX, endZ) <=
      MARKED_ATTACK_RANGE + attack.widthMeters / 2
    );
  }
  return isPointInBossAttack(attack, x, z, MARKED_ATTACK_RANGE);
}

// Beams and fissures hit up to half their width past the last segment endpoint.
function endPadding(pattern: string, width: number): number {
  return pattern === 'piercing_lance' || pattern === 'ground_fissure' ? width / 2 : 0;
}

/** Between attacks reserve only while a pattern in the current phase can reach the player. */
export function bossCanReach(state: LiveBossChoreographyState | undefined, distance: number): boolean {
  if (!state) return false;
  const phase = state.phase;
  if (state.external)
    return (
      distance <=
      Math.max(
        ACT5_FINALE_ATTACK_SPECS.resonance_shockwave_ring.rangeMeters,
        ACT5_FINALE_ATTACK_SPECS.dimensional_fold_laser_sweep.rangeMeters +
          ACT5_FINALE_ATTACK_SPECS.dimensional_fold_laser_sweep.beamWidthMeters / 2,
      )
    );
  if (state.sector === 2) {
    const patterns = state.isCapstone
      ? ACT2_CAPSTONE_BOSS_SPEC.phases[phase].attackSequence
      : SECTOR2_ZONE_BOSS_PROFILES[state.sector2ZoneId ?? 'sodium_lightbox'].phases[phase].foundrySignatures;
    for (const pattern of patterns) {
      const spec = ACT2_CAPSTONE_ATTACK_SPECS[pattern];
      if (spec.rangeMeters + endPadding(ACT2_TO_BASE_BOSS_PATTERN[pattern], spec.widthMeters) >= distance)
        return true;
    }
    return false;
  }
  const patterns = (
    state.lateZoneId ? LATE_ZONE_BOSS_PROFILES[state.lateZoneId] : getSector1ZoneBossSpec(state.zoneId)
  ).phasePatterns[phase];
  for (const pattern of patterns) {
    const spec = BOSS_PATTERN_SPECS[pattern];
    if (
      spec.rangeMeters * BOSS_PHASE_CADENCE[phase].rangeScale + endPadding(pattern, spec.widthMeters) >=
      distance
    )
      return true;
  }
  return false;
}
