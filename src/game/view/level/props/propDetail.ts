/**
 * The second, plainer body of every kit prop, for props far from the camera. Both bodies are instances of
 * the one batch of props, so a prop that crosses the band costs no draw call of its own material: the
 * near instance gives its pixels to the far one, in the picture and in its shadow.
 */
import * as THREE from 'three/webgpu';
import { BatchFade } from '../../detail/batchFade';
import { arriving, bandProgress, leaving } from '../../detail/crossfade';

/** Metres from the camera. Narrow, because there are many props and both bodies are drawn in between. */
export const PROP_BAND = { start: 30, end: 33 } as const;

export class PropDetail {
  readonly material: THREE.Material;
  private readonly fade: BatchFade;
  private readonly near: Int32Array;
  private readonly far: Int32Array;
  private mesh: THREE.BatchedMesh | null = null;

  /** `props`: number of props in the batch. It must have room for twice as many instances. */
  constructor(props: number, material: THREE.Material) {
    this.fade = new BatchFade(props * 2);
    this.material = this.fade.material(material as THREE.NodeMaterial);
    this.near = new Int32Array(props);
    this.far = new Int32Array(props);
  }

  /** Adds the plain bodies behind all full ones. `shapes`: id of the plain shape per slot. */
  mount(mesh: THREE.BatchedMesh, near: Int32Array, shapes: Int32Array): void {
    this.mesh = mesh;
    const place = new THREE.Matrix4();
    this.near.set(near);
    for (let slot = 0; slot < near.length; slot++) {
      const id = mesh.addInstance(shapes[slot] as number);
      mesh.setMatrixAt(id, mesh.getMatrixAt(near[slot] as number, place));
      mesh.setVisibleAt(id, false);
      this.far[slot] = id;
    }
  }

  /** Draws the prop in `slot` as it looks from `distance` metres, or hides it. */
  show(slot: number, visible: boolean, distance: number): void {
    const { mesh, fade } = this;
    if (!mesh) return;
    const near = this.near[slot] as number;
    const far = this.far[slot] as number;
    const p = bandProgress(distance, PROP_BAND.start, PROP_BAND.end);
    // Both setters leave the batch alone when nothing changes.
    mesh.setVisibleAt(near, visible && p < 1);
    mesh.setVisibleAt(far, visible && p > 0);
    if (!visible) return;
    fade.set(near, leaving(p));
    fade.set(far, arriving(p));
  }

  dispose(): void {
    this.material.dispose();
    this.fade.dispose();
  }
}
