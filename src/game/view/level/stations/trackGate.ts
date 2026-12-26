import type { Object3D } from 'three/webgpu';

/** The station kit bakes world coordinates, while the vortex has its own origin. */
export function trackGate(exit: { x: number; z: number }) {
  const { x, z } = exit;
  let moved = false;
  return (station: Object3D | null | undefined, vortex: Object3D | null) => {
    if (moved || (exit.x === x && exit.z === z)) return;
    if (station) {
      station.position.set(exit.x - x, 0, exit.z - z);
      station.updateMatrix();
    }
    if (vortex) {
      vortex.position.set(exit.x, vortex.position.y, exit.z);
      vortex.updateMatrix();
    }
    moved = true;
  };
}
