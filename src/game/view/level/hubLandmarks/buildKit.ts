/** What every part of a rig shares while it is built: one clock, scratch objects and the dispose list. */

import * as THREE from 'three/webgpu';
import { createDisposalBag, type Disposable } from '../../../../engine/disposalBag';

const { uniform } = THREE.TSL;

export function createBuildKit() {
  const bag = createDisposalBag();

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => bag.geometry(geo);
  const trackMat = <T extends THREE.Material>(mat: T): T => bag.material(mat);
  const trackInstanced = <T extends THREE.InstancedMesh>(mesh: T): T => bag.instanced(mesh);
  const trackTexture = <T extends THREE.Texture>(tex: T): T => bag.texture(tex);
  const trackRenderTarget = <T extends THREE.RenderTarget>(rt: T): T => bag.renderTarget(rt);
  const track = <T extends Disposable>(resource: T): T => bag.track(resource);
  const instancesUnder = (root: THREE.Object3D): void => bag.instancesUnder(root);

  /** Shader clock in seconds, moved on by `syncDiorama`. */
  const uTime = uniform(0);
  /** The same clock for light that swings: `syncDiorama` holds it at 0 with *Reduce flashing*. */
  const uGlowTime = uniform(0);

  // Reusable scratch objects for build-time matrix composition only.
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const scratchColor = new THREE.Color();

  const disposeTracked = (): void => {
    bag.dispose();
  };

  return {
    bag,
    trackGeo,
    trackMat,
    trackInstanced,
    trackTexture,
    trackRenderTarget,
    track,
    instancesUnder,
    uTime,
    uGlowTime,
    mat4,
    quat,
    pos,
    scl,
    up,
    scratchColor,
    disposeTracked,
    dispose: disposeTracked,
  };
}

export type BuildKit = ReturnType<typeof createBuildKit>;
