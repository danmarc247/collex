/** Device-independent input for one simulation step. Systems read actions, never raw keys. */
export interface Actions {
  /** Movement intent on the ground plane, each axis in -1..1. */
  moveX: number;
  moveZ: number;
}

export const NO_ACTIONS: Readonly<Actions> = Object.freeze({ moveX: 0, moveZ: 0 });
