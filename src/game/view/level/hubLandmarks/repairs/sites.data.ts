/**
 * The two states of each repair site as kit pieces around the landmark that already stands there.
 * Offsets are metres from the middle of its cell. The play camera sees the +x and +z sides.
 */
import type { RepairSiteId } from '../../../../../sim/systems';

export interface SitePiece {
  /** Name of a casting in the kit. */
  readonly cast: string;
  readonly at: readonly [x: number, y: number, z: number];
  /** Turn round x, y and z in radians. */
  readonly turn?: readonly [x: number, y: number, z: number];
  readonly scale?: number;
  /** Its lamps glow. Without it they are out. */
  readonly lit?: boolean;
}

export interface SiteLook {
  readonly broken: readonly SitePiece[];
  readonly repaired: readonly SitePiece[];
}

export const SITE_LOOKS: Readonly<Record<RepairSiteId, SiteLook>> = {
  // Relay post: the aerial leans off its side, then stands beside it with its lamp on.
  projection_sanctuary: {
    broken: [
      { cast: 'pole_base', at: [0.42, 0, 0.12], turn: [0.35, 0, -0.95], scale: 1.6 },
      { cast: 'detail_lamp', at: [1.05, 0.08, 0.5], turn: [1.2, 0.4, 0], scale: 3 },
      { cast: 'detail_debris', at: [0.75, 0.01, 0.45], turn: [0, 0.6, 0] },
    ],
    repaired: [
      { cast: 'pole_base', at: [0.46, 0, 0.05], scale: 2.3 },
      { cast: 'detail_lamp', at: [0.46, 2.3, 0.12], scale: 3.2, lit: true },
    ],
  },
  // Coolant pipe: the joint in front of it is split, then a new riser with a lit gauge.
  hub_foundry: {
    broken: [
      { cast: 'trap_BrokenPipe', at: [0.35, 0, 0.44], scale: 1.25 },
      { cast: 'detail_debris', at: [0.9, 0.01, 0.8], turn: [0, 1.1, 0], scale: 1.4 },
    ],
    repaired: [
      { cast: 'trap_CoolantPipe', at: [0.35, 0, 0.44], scale: 1.25, lit: true },
      { cast: 'detail_beacon', at: [0.35, 1.98, 0.44], scale: 3, lit: true },
    ],
  },
  // Terminal: the head of its reading lamp lies on the floor, then sits on the pole again.
  hub_gallery: {
    broken: [
      { cast: 'pole_base', at: [-0.42, 0, 0.1], scale: 2.1 },
      { cast: 'fixture_gallery_sodium', at: [0.15, 0.2, 0.6], turn: [0.7, 0.35, 0.22] },
      { cast: 'detail_debris', at: [0.6, 0.01, 0.6], turn: [0, 2, 0], scale: 1.2 },
    ],
    repaired: [
      { cast: 'pole_base', at: [-0.42, 0, 0.1], scale: 2.1 },
      { cast: 'fixture_gallery_sodium', at: [-0.1, 2.2, 0.15], lit: true },
    ],
  },
  // Colonnade column: the service panel hangs by one corner, then sits straight.
  hub_bleach: {
    broken: [
      { cast: 'service_drop0', at: [0.7, -0.05, 0.05], turn: [0, Math.PI / 2, 0.35], scale: 1.2 },
      { cast: 'detail_debris', at: [1, 0.01, 0.3], turn: [0, 0.4, 0] },
    ],
    repaired: [
      { cast: 'service_drop0', at: [0.62, 0.2, 0], turn: [0, Math.PI / 2, 0], scale: 1.2, lit: true },
      { cast: 'detail_lamp', at: [0.72, 2, 0], turn: [0, Math.PI / 2, 0], scale: 4, lit: true },
    ],
  },
  // Cable spool: one post is down and the cable loose, then the line hangs between both posts.
  hub_collapse: {
    broken: [
      { cast: 'trap_WirePost', at: [-0.75, 0, 0], scale: 1.8 },
      { cast: 'trap_WirePost', at: [0.85, 0.16, 0.45], turn: [0, 0.5, -1.45], scale: 1.8 },
      { cast: 'd9_conduit', at: [0.1, 0.02, 0.62], turn: [0, 0.35, 0], scale: 1.3 },
    ],
    repaired: [
      { cast: 'trap_WirePost', at: [-0.75, 0, 0], scale: 1.8 },
      { cast: 'trap_WirePost', at: [0.98, 0, 0], scale: 1.8 },
      { cast: 'd9_conduit', at: [0.12, 1.15, 0], turn: [Math.PI / 2, 0, 0], scale: 1.7 },
      { cast: 'detail_beacon', at: [0.98, 1.12, 0], scale: 3, lit: true },
    ],
  },
};
