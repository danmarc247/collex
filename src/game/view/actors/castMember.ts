import type { Role } from './roles';

/** One figure that is staged, not simulated. */
export interface CastMember {
  role: Role;
  x: number;
  z: number;
  angle: number;
  /** Looping clip. */
  loop: string;
  /** Played `repeat` times every `period` seconds (offset by `phase`), '' for none. */
  aside: string;
  repeat: number;
  period: number;
  phase: number;
  /** Station kind for vendors (they face the player when near), '' for extras. */
  station: string;
}
