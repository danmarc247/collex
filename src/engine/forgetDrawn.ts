/**
 * Lets the renderer forget meshes that leave the scene for good while their material lives on.
 *
 * three r188 keeps a render object for every mesh it has drawn, with its geometry and bones, until the
 * material or the mesh sends `dispose`. Disposing the geometry is not enough. A mesh that comes back
 * after this gets a new render object, so pooled meshes should not be passed here.
 */
import type * as THREE from 'three/webgpu';

const DISPOSE = { type: 'dispose' } as const;

export function forgetDrawn(root: THREE.Object3D): void {
  root.traverse((o) => {
    // three's event types name this event on materials and geometries only.
    (o as THREE.Object3D & THREE.EventDispatcher<{ dispose: object }>).dispatchEvent(DISPOSE);
  });
}

/** Takes `root` out of the scene for good. */
export function dropDrawn(root: THREE.Object3D): void {
  root.removeFromParent();
  forgetDrawn(root);
}
