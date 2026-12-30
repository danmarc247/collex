/** Models of the slag canister and the coolant standpipe, for InstancedMesh; pivot on the floor. */
import type * as THREE from 'three/webgpu';
import { castKit } from './props/propBuilders';

/** Height and radius of the glowing window ring of a canister. */
export const CANISTER_GLOW = { y: 0.5, radius: 0.268, height: 0.13 } as const;

export function buildSlagCanister(): THREE.BufferGeometry {
  return castKit('trap_SlagCanister', 0);
}

export function buildCoolantPipe(): THREE.BufferGeometry {
  return castKit('trap_CoolantPipe', 0);
}

export function buildBrokenPipe(): THREE.BufferGeometry {
  return castKit('trap_BrokenPipe', 0);
}
