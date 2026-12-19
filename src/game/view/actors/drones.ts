/**
 * Crowd-control drones (EnemyKind 'drone'): not skinned. One InstancedMesh of a code-built
 * hovering drone (rotor ring with spinning blades, red eye, underslung emitter). Each drone bobs,
 * banks into its velocity, and its eye brightens through the wind-up. On death it tumbles to the
 * floor with sparks (from the fx layer), lies dark briefly and its instance is removed.
 *
 * Vertex flag 2 marks the eye (brightness per instance). Rotor blades are drawn as a faint disc:
 * a vertex-shader spin is not possible here because instancing is applied before positionNode.
 */
import { abs, attribute, float, instancedDynamicBufferAttribute, step } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { Sim } from '../../../sim/sim';
import { Corpse, Enemy, Facing, Position, PrevPosition, Velocity } from '../../../sim/traits';
import { ENEMY, ENEMY_STATS } from '../../../sim/tuning';
import { eid, hash01, lerpAngle, storeOf } from '../fx/shared';
import { GeoBuilder } from './prop-geo';

type F = Node<'float'>;

const DRONE = {
  hover: 1.65,
  bob: 0.12,
  bobRate: 2.6,
  /** Bank angle per m/s of speed, radians. */
  bank: 0.07,
  maxBank: 0.45,
  eyeIdle: 1.2,
  eyeWindup: 9,
  /** Steps a dead drone lies on the floor before its instance goes. */
  deadSteps: 40,
  fallSteps: 16,
  scale: 1.3,
} as const;

function droneGeometry(): THREE.BufferGeometry {
  // ref-26.jpg: Translucent bioluminescent ghost-white medusa anomaly + 1px red CV tracking box.
  const b = new GeoBuilder();
  const BELL = 0xd8ecff;
  const CORE = 0xffffff;
  const TRACK = 0xff1e3c;
  // Translucent outer medusa bell dome + flared ruffled rim.
  b.sphere(0.36, 10, BELL, 0.55, { s: [1.15, 0.48, 1.15], p: [0, 0.1, 0] });
  b.torus(0.38, 0.032, 16, CORE, 0.85, { r: [Math.PI / 2, 0, 0], p: [0, 0.04, 0] });
  // Milky-white hanging organic oral arms / undulating tendrils.
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    b.cyl(0.038, 0.012, 0.44, 6, BELL, 0.75, {
      p: [Math.cos(a) * 0.14, -0.18, Math.sin(a) * 0.14],
      r: [Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18],
    });
  }
  // Pinpoint star-flare core (flag 2 brightens during attack wind-up).
  b.sphere(0.095, 8, CORE, 2.2, { p: [0, 0.02, 0.08] }, 2);
  // Crisp 1px crimson computer-vision target-tracking bounding frame (ref-26.jpg).
  const s = 0.44;
  const t = 0.011;
  b.box(s * 2, t, t, TRACK, 2.4, { p: [0, s * 0.65, s * 0.4] });
  b.box(s * 2, t, t, TRACK, 2.4, { p: [0, -s * 0.65, s * 0.4] });
  b.box(t, s * 1.3, t, TRACK, 2.4, { p: [-s, 0, s * 0.4] });
  b.box(t, s * 1.3, t, TRACK, 2.4, { p: [s, 0, s * 0.4] });
  return b.build();
}

export class Drones {
  readonly mesh: THREE.InstancedMesh;
  private eye: THREE.InstancedBufferAttribute;
  private mtx = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private v = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);
  count = 0;

  constructor(capacity: number) {
    const geo = droneGeometry();
    this.eye = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    const m = new THREE.MeshStandardNodeMaterial();
    m.name = 'drone';
    const c = attribute('color', 'vec3') as unknown as Node<'vec3'>;
    const glow = attribute('glow', 'float') as unknown as F;
    const flag = attribute('flag', 'float') as unknown as F;
    const isEye = float(1).sub(step(0.5, abs(flag.sub(2)))) as F;
    const eye = instancedDynamicBufferAttribute(this.eye, 'float') as unknown as F;
    m.colorNode = c.mul(float(1).sub(glow.min(1).mul(0.6)));
    m.emissiveNode = c.mul(glow.mul(float(1).sub(isEye)).add(eye.mul(isEye)));
    m.roughnessNode = float(0.35);
    m.metalnessNode = float(0.6);
    this.mesh = new THREE.InstancedMesh(geo, m, capacity);
    this.mesh.name = 'drones';
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  /** Writes all live and freshly dead drones. Returns how many are drawn. */
  update(sim: Sim, alpha: number, time: number, focusX: number, focusZ: number, hideDist: number): number {
    const w = sim.world;
    const pos = storeOf(w, Position);
    const prev = storeOf(w, PrevPosition);
    const fac = storeOf(w, Facing);
    const vel = storeOf(w, Velocity);
    const en = storeOf(w, Enemy);
    const co = storeOf(w, Corpse);
    const eyes = this.eye.array as Float32Array;
    const cap = this.eye.count;
    let n = 0;
    const hide2 = hideDist * hideDist;
    const alive = w.query(Enemy, Position);
    for (let k = 0; k < alive.length && n < cap; k++) {
      const ent = alive[k] as unknown as number;
      const id = eid(ent);
      if (en.kind[id] !== 'drone') continue;
      const x1 = pos.x[id] ?? 0;
      const z1 = pos.z[id] ?? 0;
      const x = (prev.x[id] ?? x1) + (x1 - (prev.x[id] ?? x1)) * alpha;
      const z = (prev.z[id] ?? z1) + (z1 - (prev.z[id] ?? z1)) * alpha;
      if ((x - focusX) ** 2 + (z - focusZ) ** 2 > hide2) continue;
      const seed = hash01(ent);
      const yaw = lerpAngle(fac.prev[id] ?? 0, fac.angle[id] ?? 0, alpha);
      const vx = vel.x[id] ?? 0;
      const vz = vel.z[id] ?? 0;
      // Bank: pitch into forward speed, roll into sideways speed (in the drone's frame).
      const fwd = vx * Math.sin(yaw) + vz * Math.cos(yaw);
      const side = vx * Math.cos(yaw) - vz * Math.sin(yaw);
      const pitch = Math.max(-DRONE.maxBank, Math.min(DRONE.maxBank, fwd * DRONE.bank));
      const roll = Math.max(-DRONE.maxBank, Math.min(DRONE.maxBank, -side * DRONE.bank));
      const y = DRONE.hover + Math.sin(time * DRONE.bobRate + seed * 6.28) * DRONE.bob;
      this.e.set(pitch, yaw, roll);
      this.q.setFromEuler(this.e);
      const elite = en.elite[id] ? 1.12 : 1;
      this.mtx.compose(this.v.set(x, y, z), this.q, this.s.setScalar(DRONE.scale * elite));
      this.mesh.setMatrixAt(n, this.mtx);
      const state = en.state[id];
      const steps = en.stateSteps[id] ?? 0;
      const wind = ENEMY_STATS.drone.windup;
      eyes[n] =
        state === 'windup'
          ? DRONE.eyeIdle + (DRONE.eyeWindup - DRONE.eyeIdle) * Math.min(1, (steps + alpha) / wind)
          : state === 'strike'
            ? DRONE.eyeWindup
            : DRONE.eyeIdle * (0.85 + 0.15 * Math.sin(time * 5 + seed * 9));
      n++;
    }
    const dead = w.query(Corpse, Position);
    for (let k = 0; k < dead.length && n < cap; k++) {
      const ent = dead[k] as unknown as number;
      const id = eid(ent);
      if (co.kind[id] !== 'drone') continue;
      const elapsed = ENEMY.corpseSteps - (co.steps[id] ?? 0) + alpha;
      if (elapsed > DRONE.deadSteps) continue;
      const seed = hash01(ent);
      const x = pos.x[id] ?? 0;
      const z = pos.z[id] ?? 0;
      const f = Math.min(1, elapsed / DRONE.fallSteps);
      const y = DRONE.hover * (1 - f * f) + 0.12 * f * f;
      this.e.set(f * (1.2 + seed), (fac.angle[id] ?? 0) + f * 3 * seed, f * 0.9);
      this.q.setFromEuler(this.e);
      this.mtx.compose(this.v.set(x, y, z), this.q, this.s.setScalar(DRONE.scale));
      this.mesh.setMatrixAt(n, this.mtx);
      eyes[n] = f < 1 ? 6 * (1 - f) * ((elapsed * 7) % 2 < 1 ? 1 : 0.2) : 0;
      n++;
    }
    this.count = n;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.eye.needsUpdate = true;
    }
    return n;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
