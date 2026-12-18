/**
 * Crowd overflow: figures that are on screen but beyond the per-tier skinned caps are drawn as
 * instanced impostors, one draw call per costume role present. An impostor is the role's
 * decimated mesh frozen in its idle pose (rig.ts), in the same material, with a small breathing
 * bob and sway so a packed room does not look like a still photograph.
 */
import * as THREE from 'three/webgpu';
import { initActorUserData } from './rematerial';
import type { Role } from './roles';

interface Batch {
  mesh: THREE.InstancedMesh;
  n: number;
}

export class Impostors {
  readonly group = new THREE.Group();
  private batches = new Map<Role, Batch>();
  private readonly mtx = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(private readonly capacity = 48) {
    this.group.name = 'actor_impostors';
  }

  /** Registers a role's posed geometry and material (once, after load). */
  register(role: Role, geometry: THREE.BufferGeometry, material: THREE.Material): void {
    const mesh = new THREE.InstancedMesh(geometry, material, this.capacity);
    mesh.name = `impostor_${role}`;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    initActorUserData(mesh, 0.5);
    this.group.add(mesh);
    this.batches.set(role, { mesh, n: 0 });
  }

  begin(): void {
    for (const b of this.batches.values()) b.n = 0;
  }

  /** Adds one figure. Returns false when the role has no batch or the batch is full. */
  push(role: Role, x: number, z: number, yaw: number, scale: number, time: number, seed: number): boolean {
    const b = this.batches.get(role);
    if (!b || b.n >= this.capacity) return false;
    const breathe = Math.sin(time * 2.1 + seed * 6.28);
    this.e.set(0.03 * breathe, yaw + 0.05 * Math.sin(time * 0.7 + seed * 9), 0);
    this.q.setFromEuler(this.e);
    this.s.set(scale, scale * (1 + 0.012 * breathe), scale);
    this.mtx.compose(this.v.set(x, 0, z), this.q, this.s);
    b.mesh.setMatrixAt(b.n++, this.mtx);
    return true;
  }

  end(): void {
    for (const b of this.batches.values()) {
      b.mesh.count = b.n;
      b.mesh.visible = b.n > 0;
      if (b.n > 0) b.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  get count(): number {
    let n = 0;
    for (const b of this.batches.values()) n += b.n;
    return n;
  }

  dispose(): void {
    for (const b of this.batches.values()) b.mesh.dispose();
    this.batches.clear();
    this.group.removeFromParent();
  }
}
