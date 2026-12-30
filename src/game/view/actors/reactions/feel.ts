/** What a blow and death do to the named bodies that fly, by their build. The rest use the usual springs and wreck. */
import { Spring } from './spring';

export interface Fall {
  /** Step at which it meets the floor. */
  readonly lands: number;
  /** Steps from and to which it topples; `over` is where it lies, in radians. */
  readonly topples: readonly [number, number];
  readonly over: number;
  /** Radians it turns about itself on the way. */
  readonly spin: number;
  /** Falls this way whatever hit it: to its left, ahead. */
  readonly to?: readonly [number, number];
}
export interface Feel {
  readonly tip: Spring;
  /** Against the usual tip and shove, and radians a blow from the side turns it about itself. */
  readonly gives: readonly [number, number];
  readonly spin: number;
  readonly fall: Fall;
}

const FEELS: Readonly<Record<string, Feel>> = {
  // A load on a hook: pushed, it swings for long. Cut off, it drops on its foot, stands there, and goes over.
  sodium_arc_drone: {
    tip: new Spring(1.15, 0.13),
    gives: [0.8, 0.6],
    spin: 0.35,
    fall: { lands: 9, topples: [12, 25], over: 1.3, spin: 0.5 },
  },
  // Stone: it hardly tips, but the blow sets it spinning. It drops spinning, and falls flat like a post.
  prism_caster: {
    tip: new Spring(3.6, 0.22),
    gives: [0.45, 0.8],
    spin: 1.5,
    fall: { lands: 8, topples: [9, 23], over: 1.35, spin: 2.6 },
  },
  // Light and loose. It crumples over the side that has the ribs.
  synaptic_weaver: {
    tip: new Spring(2.5, 0.2),
    gives: [1.1, 1.1],
    spin: 0.7,
    fall: { lands: 15, topples: [2, 19], over: 1.42, spin: 0.4, to: [-0.75, 0.65] },
  },
  // The girder wins: its far end goes down first and takes the body with it.
  astrolabe_arbiter: {
    tip: new Spring(1.5, 0.24),
    gives: [0.5, 0.5],
    spin: 0,
    fall: { lands: 16, topples: [0, 20], over: 1.38, spin: 0.25, to: [-1, 0.25] },
  },
};
export const feelOf = (kit: string | null | undefined): Feel | null => (kit && FEELS[kit]) || null;
