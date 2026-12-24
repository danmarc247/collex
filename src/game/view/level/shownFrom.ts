import * as THREE from 'three/webgpu';
import { createCameraRig } from '../../camera';

type Spot = { readonly x: number; readonly z: number };
/** Part of the picture that no panel covers, in normalized device coordinates. */
const OPEN = { x: 0.68, top: 0.55, bottom: -0.6 } as const;

/**
 * Tells which places the play camera shows, clear of the panels, when the hero stands at `spot`.
 * The camera only moves with the hero, so one projection serves every spot.
 */
export function createShownFrom(height = 2): <T extends Spot>(spot: Spot, places: readonly T[]) => T[] {
  const rig = createCameraRig(16 / 9);
  rig.snap(0, 0);
  rig.update({ x: 0, z: 0 }, null, 1 / 60, 0);
  rig.camera.updateMatrixWorld(true);
  const camera = rig.camera.clone();
  rig.dispose();
  const at = new THREE.Vector3();
  return (spot, places) =>
    places.filter((p) => {
      at.set(p.x - spot.x, height, p.z - spot.z).project(camera);
      return Math.abs(at.x) < OPEN.x && at.y < OPEN.top && at.y > OPEN.bottom;
    });
}
