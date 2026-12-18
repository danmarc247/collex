/**
 * The hub's standing cast: vendors at their stations and a few extras between scenes, idling,
 * sitting or lying near tables, chairs and lockers at seeded spots. They are scenery: no entity,
 * no state; placement is a pure function of the level, so a seed always stages the same scene.
 */
import type { Level } from '../../../sim/level/schema';
import { CosmeticRng } from '../fx/shared';
import { EXTRA_ANIM, VENDOR_ANIM } from './anim-table';
import type { Role } from './roles';
import { EXTRAS, VENDOR_BACK } from './tuning';

export interface CastMember {
  role: Role;
  x: number;
  z: number;
  angle: number;
  /** Looping clip. */
  loop: string;
  /** One-shot played every `period` seconds (offset by `phase`), '' for none. */
  aside: string;
  period: number;
  phase: number;
  /** Station kind for vendors (they face the player when near), '' for extras. */
  station: string;
}

const VENDORS = ['merchant', 'gaffer', 'supervisor'] as const;

/** Quarter turns to a facing angle: rot 0 faces +z (south). */
function rotAngle(rot: number): number {
  return (rot * Math.PI) / 2;
}

export function castFor(level: Level): CastMember[] {
  const out: CastMember[] = [];
  const rng = new CosmeticRng((level.seed ^ 0x5eed) >>> 0);
  for (const s of level.stations) {
    const kind = s.kind as (typeof VENDORS)[number];
    if (!VENDORS.includes(kind)) continue;
    const a = rotAngle(s.rot);
    const anim = VENDOR_ANIM[kind];
    out.push({
      role: kind,
      // Behind the counter: the station faces out along `a`, the vendor stands back from it.
      x: s.x - Math.sin(a) * VENDOR_BACK,
      z: s.z - Math.cos(a) * VENDOR_BACK,
      angle: a,
      loop: anim.loop,
      aside: anim.aside === anim.loop ? '' : anim.aside,
      period: rng.range(9, 15),
      phase: rng.range(0, 9),
      station: kind,
    });
  }
  if (level.theme === 'hangar') {
    // The Interlocutor: seated on the small office chair on the dais, facing the entrance.
    const chair = level.props.find((p) => p.kind === 'office_chair');
    if (chair) {
      out.push({
        role: 'supervisor',
        x: chair.x,
        z: chair.z,
        angle: rotAngle(chair.rot),
        loop: EXTRA_ANIM.chair,
        aside: '',
        period: 0,
        phase: 0,
        station: '',
      });
    }
    return out;
  }
  if (level.theme !== 'hub') return out;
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
      period: rng.range(EXTRAS.cheerPeriod[0], EXTRAS.cheerPeriod[1]),
      phase: rng.range(0, EXTRAS.cheerPeriod[0]),
      station: '',
    });
  }
  return out;
}
