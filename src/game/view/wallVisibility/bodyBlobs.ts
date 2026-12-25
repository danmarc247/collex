/**
 * All covered enemies in one draw call: every part of a figure becomes a rounded shape of the part's
 * size at the part's place. The pose stays true; detail is not needed for a flat tint.
 */
import * as THREE from 'three/webgpu';
import { DRAW_ORDER } from './behindMaterials';

/** 50 enemies with up to 14 parts each. Past that, the rest is left out. */
export const BLOBS = 700;
const _m = new THREE.Matrix4();

export class BodyBlobs {
  readonly mesh: THREE.InstancedMesh;
  private readonly fits = new WeakMap<THREE.BufferGeometry, THREE.Matrix4>();

  constructor(material: THREE.Material, compact = false) {
    // A cube with cut corners fits both plates and limbs better than a ball.
    const shape = compact ? new THREE.BoxGeometry(2, 2, 2) : new THREE.SphereGeometry(1, 8, 6);
    const p = shape.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.6;
      p.setXYZ(i, soft(p.getX(i)), soft(p.getY(i)), soft(p.getZ(i)));
    }
    this.mesh = new THREE.InstancedMesh(shape, material, BLOBS);
    this.mesh.name = 'enemies_behind_wall';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = DRAW_ORDER.behind;
    this.begin();
    this.end();
  }

  begin(): void {
    this.mesh.count = 0;
  }

  /** Adds a shape as large as `part`, at `world` × `local`. */
  push(part: THREE.BufferGeometry, world: THREE.Matrix4, local: THREE.Matrix4 | null): void {
    if (this.mesh.count >= BLOBS) return;
    _m.copy(world);
    if (local) _m.multiply(local);
    this.mesh.setMatrixAt(this.mesh.count++, _m.multiply(this.fit(part)));
  }

  end(): void {
    const n = this.mesh.count;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.mesh.instanceMatrix.clearUpdateRanges();
      this.mesh.instanceMatrix.addUpdateRange(0, n * 16);
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private fit(part: THREE.BufferGeometry): THREE.Matrix4 {
    let m = this.fits.get(part);
    if (!m) {
      if (!part.boundingBox) part.computeBoundingBox();
      const box = part.boundingBox as THREE.Box3;
      const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      m = new THREE.Matrix4()
        .makeScale(half.x, half.y, half.z)
        .setPosition(box.getCenter(new THREE.Vector3()));
      this.fits.set(part, m);
    }
    return m;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
