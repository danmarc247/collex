import type * as THREE from 'three/webgpu';
import type { Sim } from '../../../sim/world/sim';
import type { FrameInfo } from '../types';

/** The signs of the point of interest of a floor, whichever kind it is. */
export interface PointOfInterestView {
  readonly group: THREE.Group;
  update(sim: Sim, frame: FrameInfo, reducedMotion: boolean): void;
  dispose(): void;
}
