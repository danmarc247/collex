/** Anselm Tern in the finale's chair. He never fights and never stands up, so he is scenery. */
import type { Level } from '../../../sim/level';
import { EXTRA_ANIM } from './anim-table';
import type { CastMember } from './castMember';

export function finaleCastFor(level: Level): CastMember[] {
  if (level.tilesetId !== 'wet_room_finale') return [];
  return level.props
    .filter((p) => p.kind === 'office_chair')
    .map(({ x, z, rot }) => ({
      role: 'actor',
      costume: 'court_standin',
      x,
      z,
      angle: (rot * Math.PI) / 2,
      loop: EXTRA_ANIM.chair,
      aside: '',
      period: 1,
      phase: 0,
    }));
}
