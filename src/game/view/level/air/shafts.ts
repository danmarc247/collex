/** What every air effect of a level offers, and the empty one. */
import type * as THREE from 'three/webgpu';

export interface AirPart {
  readonly mesh: THREE.Mesh | null;
  update(levels: Float32Array): void;
  dispose(): void;
}

export const NO_AIR: AirPart = { mesh: null, update() {}, dispose() {} };
