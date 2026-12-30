/**
 * The floor marks of the relics of Sectors II to V and of Returning Shot Visor. Each relic has its own arrangement of rings, so it
 * reads without colour and without motion; the sparks are extra and stay off when motion is reduced.
 */
import type { SimEvent } from '../../../sim/world/events';
import type { Particles } from './particles';
import type { ShockKind, Trails } from './trails';

type RelicEvent = Extract<SimEvent, { type: 'relic' }>;

interface Ring {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

interface Cue {
  readonly ring: ShockKind;
  readonly rings: (e: RelicEvent) => Ring[];
  /** Glints per ring, 0 to 1 of a full burst. */
  readonly glints: number;
  /** Fades where it stands instead of running outward. */
  readonly stands?: boolean;
}

const end = (e: RelicEvent) => e.line ?? { x: e.x, z: e.z };

/** `count` rings from the start to the end of the line; `t` runs from 0 to 1. */
function along(e: RelicEvent, count: number, radius: (t: number) => number): Ring[] {
  const to = end(e);
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return { x: e.x + (to.x - e.x) * t, z: e.z + (to.z - e.z) * t, radius: radius(t) };
  });
}

const nested = ({ x, z }: RelicEvent, radii: readonly number[]): Ring[] =>
  radii.map((radius) => ({ x, z, radius }));

const CUES: Partial<Record<RelicEvent['effect'], Cue>> = {
  // Two rings around the player: the second dodge.
  clean_acquittal: {
    ring: 'slam',
    rings: (e) => [e, { x: e.x, z: e.z, radius: e.radius * 1.7 }],
    glints: 0.5,
  },
  // One equal ring at each end: two poles.
  opposite_poles: { ring: 'overload', rings: (e) => along(e, 2, () => e.radius), glints: 0.4 },
  // Rings that shrink toward the next enemy: a stream running out.
  overflow_valve: { ring: 'corrosiveMelt', rings: (e) => along(e, 4, (t) => 1.1 - 0.6 * t), glints: 0.3 },
  // A close row of small rings behind the target: a ray.
  uv_reserve: { ring: 'overload', rings: (e) => along(e, 9, () => 0.5), glints: 0.2 },
  // Three rings in a triangle around the player.
  three_party_accord: {
    ring: 'slam',
    rings: (e) =>
      [0, 1, 2].map((i) => {
        const a = (i * Math.PI * 2) / 3;
        return { x: e.x + Math.sin(a) * e.radius, z: e.z + Math.cos(a) * e.radius, radius: 0.7 };
      }),
    glints: 0.4,
  },
  // One small ring where the shot turned.
  return_angle: { ring: 'shatter', rings: (e) => [{ x: e.x, z: e.z, radius: 0.5 }], glints: 0.5 },
  // The full area in which shots vanish.
  blank_allowance: { ring: 'slam', rings: (e) => [e], glints: 0 },
  // Rings that grow along the way of the thrown enemy.
  plotted_course: { ring: 'thermalShock', rings: (e) => along(e, 4, (t) => 0.5 + 0.7 * t), glints: 0.3 },
  // The column: its own width and a rim. Sent again before it has faded.
  frost_escrow: {
    ring: 'shatter',
    rings: (e) => [e, { x: e.x, z: e.z, radius: e.radius * 1.4 }],
    glints: 0.6,
    stands: true,
  },
  // Two tight rings where the shot turned: it goes out and comes back.
  dead_channel: { ring: 'static', rings: (e) => nested(e, [0.5, 0.8]), glints: 0.2 },
  // The reach of the decoy, or three small steps from it to the enemy that catches something.
  borrowed_skin: {
    ring: 'corrosiveMelt',
    rings: (e) => (e.line ? along(e, 3, () => 0.5) : nested(e, [0.6, e.radius])),
    glints: 0.3,
  },
  // Three rings that close in on the player. They stand still: nothing here runs outward.
  negative_space: {
    ring: 'sonic',
    rings: (e) => nested(e, [e.radius, e.radius * 0.6, e.radius * 0.25]),
    glints: 0,
    stands: true,
  },
  // The area of the detonation with a second one of half its size inside.
  fault_memory: { ring: 'thermalShock', rings: (e) => nested(e, [e.radius, e.radius / 2]), glints: 0.5 },
};

/** Draws the mark of one of these relics. False: the effect belongs to somebody else. */
export function sectorRelicCue(
  e: RelicEvent,
  trails: Pick<Trails, 'shock'>,
  particles: Pick<Particles, 'burst'>,
  amount: number,
  time: number,
  calm: boolean,
): boolean {
  const cue = CUES[e.effect];
  if (!cue) return false;
  const still = calm || cue.stands === true;
  for (const r of cue.rings(e)) {
    trails.shock(cue.ring, r.x, r.z, r.radius, time, still);
    if (!calm && cue.glints > 0) particles.burst('glint', r.x, 0.3, r.z, 0, -1, amount * cue.glints);
  }
  return true;
}
