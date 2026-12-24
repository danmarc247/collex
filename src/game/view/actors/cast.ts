/**
 * The hub's standing cast: vendors at their stations and a few extras between scenes, idling,
 * sitting or lying near tables, chairs and lockers at seeded spots. They are scenery: no entity,
 * no state; placement is a pure function of the level, so a seed always stages the same scene.
 */
import type { Level } from '../../../sim/level';
import { CosmeticRng } from '../fx/shared';
import { resolveTileset } from '../level/tilesets';
import { EXTRA_ANIM, VENDOR_ANIM } from './anim-table';
import type { CastMember } from './castMember';
import { finaleCastFor } from './finaleCast';
import { EXTRAS, VENDOR_SPOT, VENDOR_TURN } from './tuning';

export type { CastMember };

const VENDORS = ['merchant', 'gaffer', 'supervisor'] as const;

/** Quarter turns to a facing angle: rot 0 faces +z (south). */
function rotAngle(rot: number): number {
  return (rot * Math.PI) / 2;
}

export function castFor(level: Level): CastMember[] {
  const out: CastMember[] = [];
  const rng = new CosmeticRng((level.seed ^ 0x5eed) >>> 0);
  // Outpost I has operators of its own at these stations (level/stations/operatorFigure.ts).
  const staffed = resolveTileset(level).id === 'projection_sanctuary';
  let vendors = 0;
  for (const s of level.stations) {
    const kind = s.kind as (typeof VENDORS)[number];
    if (!VENDORS.includes(kind)) continue;
    const a = rotAngle(s.rot);
    const { loop, aside, repeat } = VENDOR_ANIM[kind];
    const { side, ahead } = VENDOR_SPOT[kind];
    const vendor: CastMember = {
      role: kind,
      x: s.x + Math.cos(a) * side + Math.sin(a) * ahead,
      z: s.z - Math.sin(a) * side + Math.cos(a) * ahead,
      angle: a + VENDOR_TURN.work,
      loop,
      aside,
      repeat,
      period: rng.range(12, 17),
      // Far enough apart that no two begin their work together.
      phase: rng.range(0, 2) + vendors++ * 4,
      station: kind,
    };
    if (!staffed) out.push(vendor);
  }
  if (level.theme !== 'hub') return [...out, ...finaleCastFor(level)];
  const spots = level.props.filter(
    (p) => p.kind === 'chair' || p.kind === 'office_chair' || p.kind === 'table' || p.kind === 'locker',
  );
  const n = Math.min(spots.length, EXTRAS.min + Math.floor(rng.next() * (EXTRAS.max - EXTRAS.min + 1)));
  // Seeded pick without replacement.
  const pool = spots.slice();
  for (let i = 0; i < n; i++) {
    const j = Math.floor(rng.next() * pool.length);
    const p = pool.splice(j, 1)[0];
    if (!p) break;
    const a = rotAngle(p.rot);
    let loop: string = EXTRA_ANIM.standing;
    let x = p.x;
    let z = p.z;
    let angle = a;
    if (p.kind === 'chair' || p.kind === 'office_chair') {
      loop = EXTRA_ANIM.chair;
    } else if (p.kind === 'locker') {
      // Lying on the floor in front of the lockers, off the clock.
      loop = EXTRA_ANIM.lying;
      x += Math.sin(a) * (EXTRAS.offset + 0.6);
      z += Math.cos(a) * (EXTRAS.offset + 0.6);
      angle = a + Math.PI / 2;
    } else {
      // Standing at the table edge, facing it.
      const side = rng.next() * Math.PI * 2;
      x += Math.sin(side) * (EXTRAS.offset + 0.45);
      z += Math.cos(side) * (EXTRAS.offset + 0.45);
      angle = side + Math.PI;
    }
    out.push({
      role: 'actor',
      x,
      z,
      angle,
      loop,
      aside: loop === EXTRA_ANIM.standing ? EXTRA_ANIM.cheer : '',
      repeat: 1,
      period: rng.range(EXTRAS.cheerPeriod[0], EXTRAS.cheerPeriod[1]),
      phase: rng.range(0, EXTRAS.cheerPeriod[0]),
      station: '',
    });
  }
  return out;
}
