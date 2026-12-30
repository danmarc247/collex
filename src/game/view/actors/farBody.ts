/**
 * The far version of a body, drawn by a mesh of its own. Both versions lie in one geometry (jointedShape.ts); in one
 * drawing every figure paid for the corners of both. The figures arrive nearest first, so the full version goes to the
 * first ones alone. Corners, table and material are shared: nothing is uploaded or compiled twice.
 */
import * as THREE from 'three/webgpu';

type Body = THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>;

export class FarBody {
  readonly mesh: Body;

  private constructor(
    private readonly near: Body,
    index: number[],
  ) {
    const geometry = new THREE.InstancedBufferGeometry();
    for (const [name, attribute] of Object.entries(near.geometry.attributes))
      geometry.setAttribute(name, attribute);
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, near.material);
    this.mesh.name = `${near.name}_far`;
    this.mesh.frustumCulled = near.frustumCulled;
    near.add(this.mesh);
  }

  /** Takes the faces of the far version out of `near`. Null for a body that has only one version. */
  static of(near: Body): FarBody | null {
    const { geometry } = near;
    const detail = geometry.getAttribute('aDetail');
    const full: number[] = [];
    const far: number[] = [];
    const { index } = geometry;
    if (!index) return null;
    for (let i = 0; i < index.count; i++) {
      const corner = index.getX(i);
      (detail.getX(corner) > 0.5 ? far : full).push(corner);
    }
    if (far.length === 0) return null;
    geometry.setIndex(full);
    return new FarBody(near, far);
  }

  /** `full`: figures from the first to the last one that shows any of its full version. `far`: whether one shows the other. */
  show(full: number, all: number, far: boolean): void {
    // Never 0: the loading warm-up must find something to compile.
    this.near.geometry.instanceCount = Math.max(1, full);
    this.mesh.geometry.instanceCount = Math.max(1, all);
    this.mesh.visible = far;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
