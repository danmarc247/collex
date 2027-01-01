import type { Role } from './roles';

/** One figure that is staged, not simulated. */
export interface CastMember {
  crew?: number;
  /** An already prepared body, with no combat role or AI. */
  costume?: string;
  visitor?: boolean;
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
}
