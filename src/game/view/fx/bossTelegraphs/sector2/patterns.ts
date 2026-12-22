/** The six Sector II capstone patterns and which attack shows which one. */

import type { BossPatternId } from '../../../../../sim/ai/bossChoreography';

export const SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS = [
  'cobalt_arc_sweep',
  'ferrofluid_eruption',
  'sodium_crucible_beam',
  'magnetic_vortex',
  'slag_fissure',
  'rail_barrage',
] as const;

export type Sector2CapstoneTelegraphPatternId = (typeof SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS)[number];

const ACT2_PATTERN_TO_CAPSTONE_TELEGRAPH: Readonly<Record<string, Sector2CapstoneTelegraphPatternId>> = {
  cobalt_arc_sweep: 'cobalt_arc_sweep',
  slag_cleave: 'cobalt_arc_sweep',
  ferrofluid_eruption: 'ferrofluid_eruption',
  ferrofluid_spike_ring: 'ferrofluid_eruption',
  sodium_crucible_beam: 'sodium_crucible_beam',
  sodium_beam_sweep: 'sodium_crucible_beam',
  magnetic_vortex: 'magnetic_vortex',
  magnetic_vortex_pull: 'magnetic_vortex',
  slag_fissure: 'slag_fissure',
  crucible_eruption: 'slag_fissure',
  rail_barrage: 'rail_barrage',
  cobalt_orbital_barrage: 'rail_barrage',
};

export function resolveSector2CapstonePattern(
  patternHint: string | undefined,
  fallbackBossPattern?: BossPatternId,
): Sector2CapstoneTelegraphPatternId {
  const mapped = patternHint ? ACT2_PATTERN_TO_CAPSTONE_TELEGRAPH[patternHint] : undefined;
  if (mapped) return mapped;
  switch (fallbackBossPattern) {
    case 'cleave_sweep':
      return 'cobalt_arc_sweep';
    case 'halo_charge':
      return 'ferrofluid_eruption';
    case 'piercing_lance':
      return 'sodium_crucible_beam';
    case 'ground_fissure':
      return 'slag_fissure';
    default:
      return 'cobalt_arc_sweep';
  }
}
