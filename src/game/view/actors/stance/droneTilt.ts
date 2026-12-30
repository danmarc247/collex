/** Pose of a body without legs. Shared by droneStance.ts and fliers.ts. */
export interface DroneTilt {
  /** Radians: nose down, and tipped to its right. */
  pitch: number;
  roll: number;
  /** Metres off its height. */
  lift: number;
  /** Only for bodies with ways of their own (fliers.ts). Radians turned to its left against where it looks. */
  yaw?: number;
  /** How far its loose parts stand open, 0 to 1. */
  open?: number;
  /** Metres that its middle swings to its left and ahead. */
  left?: number;
  ahead?: number;
}
