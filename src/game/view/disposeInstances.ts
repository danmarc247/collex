import * as THREE from 'three/webgpu';

/** Frees the matrix and colour buffers of every instanced mesh below `root`: geometry and material do not own them. */
export function disposeInstances(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}
