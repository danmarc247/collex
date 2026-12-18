/**
 * Crowd-control drones (EnemyKind 'drone'): not skinned. One InstancedMesh of a code-built
 * quadrotor: armoured housing with panel lines, four arms out to caged rotors whose blur discs
 * spin in the shader, a camera eye, an underslung searchlight, an antenna and blinking status
 * lights. On mid and high a second instanced mesh draws each searchlight's additive cone onto the
 * floor ahead of the drone. Each drone bobs, banks into its velocity, and its eye brightens
 * through the wind-up. On death it tumbles to the floor with sparks (from the fx layer), lies dark
 * briefly and its instance is removed.
 *
 * Vertex flags (prop-geo SURF) shade the parts; flag 2 marks the eye (brightness per instance),
 * flag 9 the rotor discs.
 */
import {
  abs,
  atan,
  attribute,
  color,
  float,
  fract,
  instancedDynamicBufferAttribute,
  mix,
  normalView,
  positionGeometry,
  pow,
  sign,
  sin,
  smoothstep,
  step,
  vec2,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { Sim } from '../../../sim/sim';
import { Corpse, Enemy, Facing, Position, PrevPosition, Velocity } from '../../../sim/traits';
import { ENEMY, ENEMY_STATS } from '../../../sim/tuning';
import { eid, hash01, lerpAngle, storeOf, viewTime } from '../fx/shared';
import { flagIs, GeoBuilder, propSurface, SURF } from './prop-geo';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

const DRONE = {
  hover: 1.65,
  bob: 0.12,
  bobRate: 2.6,
  /** Bank angle per m/s of speed, radians. */
  bank: 0.07,
  maxBank: 0.45,
  eyeIdle: 1.6,
  eyeWindup: 9,
  /** Steps a dead drone lies on the floor before its instance goes. */
  deadSteps: 40,
  fallSteps: 16,
  scale: 1.25,
  /** Rotor centres sit on the diagonals at this offset (m, before scale). */
  rotor: 0.26,
  /** Searchlight cone: length along its axis, end radius, pitch down from forward, brightness. */
  coneLength: 2.6,
  coneRadius: 0.75,
  conePitch: 0.95,
  coneGain: 0.4,
  /** Floor pool under each drone: colour, brightness, diameter (m) at hover height. */
  poolColor: 0x18e0d0,
  poolGain: 0.5,
  poolSize: 1.9,
} as const;

const ROTOR_FLAG = 9;

function droneGeometry(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  const SHELL = 0x1b1f26;
  const PLATE = 0x2c323c;
  const DARK = 0x0c0e11;
  const r = DRONE.rotor;
  // Housing: squashed body, top plate with a seam, belly pod.
  b.sphere(0.17, 8, SHELL, 0, { s: [1, 0.55, 1.25] });
  b.cbox(0.24, 0.05, 0.3, 0.012, PLATE, 0, { p: [0, 0.075, -0.02] }, SURF.metal);
  b.box(0.005, 0.012, 0.26, DARK, 0, { p: [0, 0.103, -0.02] });
  b.cbox(0.12, 0.08, 0.16, 0.015, DARK, 0, { p: [0, -0.09, 0.0] });
  // Arms, motors, rotor guards and spinning discs.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const x = Math.sin(a) * r * Math.SQRT2 * 0.71;
    const z = Math.cos(a) * r * Math.SQRT2 * 0.71;
    b.cbox(0.3, 0.025, 0.045, 0.008, SHELL, 0, { p: [x * 0.5, 0.03, z * 0.5], r: [0, a + Math.PI / 2, 0] });
    b.cyl(0.03, 0.035, 0.06, 8, PLATE, 0, { p: [x, 0.04, z] }, SURF.metal);
    b.torus(0.15, 0.012, 10, PLATE, 0, { p: [x, 0.055, z], r: [Math.PI / 2, 0, 0] }, SURF.metal);
    b.cyl(0.145, 0.145, 0.004, 10, 0x262b33, 0, { p: [x, 0.07, z] }, ROTOR_FLAG);
    // Guard cage: a second ring under the rotor and three spokes to the hub, so the guard reads from above.
    b.torus(
      0.15,
      0.008,
      10,
      PLATE,
      0,
      { p: [x, 0.0, z], r: [Math.PI / 2, 0, 0] },
      SURF.metal,
      Math.PI * 2,
      3,
    );
    for (let k = 0; k < 3; k++) {
      const sa = (k * Math.PI * 2) / 3 + a;
      b.box(
        0.15,
        0.008,
        0.01,
        PLATE,
        0,
        { p: [x + Math.sin(sa) * 0.075, 0.075, z + Math.cos(sa) * 0.075], r: [0, sa + Math.PI / 2, 0] },
        SURF.metal,
      );
    }
    for (const q of [0, 2]) {
      const pa = (q * Math.PI) / 2 + 0.4;
      b.cyl(
        0.006,
        0.006,
        0.07,
        3,
        PLATE,
        0,
        { p: [x + Math.sin(pa) * 0.15, 0.03, z + Math.cos(pa) * 0.15] },
        SURF.metal,
      );
    }
    b.box(
      0.03,
      0.012,
      0.012,
      i < 2 ? 0x18e0d0 : 0xff2a1a,
      3,
      { p: [x * 1.55, 0.055, z * 1.55], r: [0, a, 0] },
      SURF.blink,
    );
  }
  // Status strip along the back, antenna with a blinking tip.
  b.box(0.16, 0.015, 0.015, 0x18e0d0, 2.5, { p: [0, 0.09, -0.21] }, SURF.flicker);
  b.cyl(0.004, 0.005, 0.24, 4, 0x3a4048, 0, { p: [0.06, 0.2, -0.12], r: [-0.3, 0, 0] }, SURF.metal);
  b.sphere(0.014, 6, 0xff2a1a, 4, { p: [0.06, 0.32, -0.16] }, SURF.blink);
  b.cyl(0.003, 0.004, 0.34, 3, 0x3a4048, 0, { p: [-0.07, 0.25, -0.13], r: [-0.2, 0, 0.25] }, SURF.metal);
  b.cyl(0.02, 0.02, 0.012, 6, 0x18e0d0, 3, { p: [-0.095, 0.4, -0.15] }, SURF.blink);
  // Camera eye forward (+z) in a hood; searchlight under the nose.
  b.cyl(0.075, 0.085, 0.06, 10, DARK, 0, { p: [0, 0.0, 0.19], r: [Math.PI / 2, 0, 0] });
  b.sphere(0.06, 8, 0x3a0808, 0.4, { p: [0, 0.0, 0.205] }, SURF.eye);
  b.torus(0.062, 0.008, 12, PLATE, 0, { p: [0, 0.0, 0.222] }, SURF.metal, Math.PI * 2, 3);
  // Iris: a bright emissive ring round a hot pupil (brightness per instance, flag 2).
  b.torus(0.04, 0.007, 12, 0xff3a1a, 1, { p: [0, 0.0, 0.232] }, SURF.eye, Math.PI * 2, 3);
  b.cyl(0.02, 0.02, 0.006, 8, 0xffd0a0, 1, { p: [0, 0.0, 0.236], r: [Math.PI / 2, 0, 0] }, SURF.eye);
  b.cyl(
    0.045,
    0.035,
    0.07,
    8,
    PLATE,
    0,
    { p: [0, -0.1, 0.12], r: [Math.PI / 2 + DRONE.conePitch, 0, 0] },
    SURF.metal,
  );
  b.cyl(
    0.04,
    0.04,
    0.006,
    8,
    0xfff2dc,
    4,
    { p: [0, -0.125, 0.145], r: [Math.PI / 2 + DRONE.conePitch, 0, 0] },
    SURF.flicker,
  );
  // Underslung emitter.
  b.cyl(0.02, 0.05, 0.12, 6, PLATE, 0, { p: [0, -0.16, -0.04] }, SURF.metal);
  b.cyl(0.035, 0.035, 0.01, 6, 0xff2e88, 2, { p: [0, -0.225, -0.04] }, SURF.blink);
  return b.build();
}

export class Drones {
  readonly group = new THREE.Group();
  readonly mesh: THREE.InstancedMesh;
  private readonly cones: THREE.InstancedMesh | null;
  private readonly pool: THREE.InstancedMesh;
  private eye: THREE.InstancedBufferAttribute;
  private mtx = new THREE.Matrix4();
  private cmtx = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private v = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);
  count = 0;

  constructor(capacity: number, searchlights = true) {
    this.group.name = 'drones';
    const geo = droneGeometry();
    this.eye = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    const m = new THREE.MeshStandardNodeMaterial();
    m.name = 'drone';
    const c = attribute('color', 'vec3') as unknown as V3;
    const glow = attribute('glow', 'float') as unknown as F;
    const flag = attribute('flag', 'float') as unknown as F;
    const isEye = flagIs(flag, SURF.eye);
    const isRotor = flagIs(flag, ROTOR_FLAG);
    const eye = instancedDynamicBufferAttribute(this.eye, 'float') as unknown as F;
    const s = propSurface(c, glow, flag);
    // Rotor blur: two pale blades streaking round each rotor's centre.
    const p = positionGeometry as unknown as V3;
    const d = DRONE.rotor * Math.SQRT2 * 0.71;
    const rel = vec2(p.x.sub(sign(p.x).mul(d)), p.z.sub(sign(p.z).mul(d)));
    const th = atan(rel.x, rel.y) as F;
    const blade = pow(abs(fract(th.div(Math.PI).add(viewTime.mul(9))).sub(0.5)).mul(2), 6) as F;
    const blur = mix(float(0.05), float(0.35), blade) as F;
    m.colorNode = mix(s.color, c.mul(blur.mul(6)), isRotor);
    m.emissiveNode = mix(
      s.emissive.mul(float(1).sub(isEye)).add(c.mul(eye.mul(isEye))),
      c.mul(blur),
      isRotor,
    );
    m.roughnessNode = s.roughness;
    m.metalnessNode = s.metalness;
    this.mesh = new THREE.InstancedMesh(geo, m, capacity);
    this.mesh.name = 'drones';
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.mesh);
    this.cones = searchlights ? this.makeCones(capacity) : null;
    if (this.cones) this.group.add(this.cones);
    this.pool = this.makePool(capacity);
    this.group.add(this.pool);
  }

  /** Under-light: a soft additive pool on the floor beneath each drone, tight with height. */
  private makePool(capacity: number): THREE.InstancedMesh {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.name = 'drone_underlight';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;
    const p = positionGeometry as unknown as V3;
    const d = p.xz.length().mul(2) as F;
    const fall = pow(float(1).sub(smoothstep(0.1, 1.0, d)), 2.2) as F;
    const ring = smoothstep(0.08, 0.0, abs(d.sub(0.55))).mul(0.5) as F;
    const flick = sin(viewTime.mul(11)).mul(0.06).add(0.94) as F;
    mat.colorNode = color(DRONE.poolColor).mul(fall.add(ring.mul(fall)).mul(flick).mul(DRONE.poolGain));
    const pool = new THREE.InstancedMesh(geo, mat, capacity);
    pool.name = 'drone_underlights';
    pool.count = 0;
    pool.visible = false;
    pool.frustumCulled = false;
    pool.renderOrder = 21;
    pool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return pool;
  }

  /** Additive searchlight cones: open cone from the lamp, bright at the core, fading with length. */
  private makeCones(capacity: number): THREE.InstancedMesh {
    const geo = new THREE.CylinderGeometry(0.03, 1, 1, 14, 1, true);
    geo.translate(0, -0.5, 0);
    const h = positionGeometry.y.negate() as unknown as F;
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.name = 'drone_searchlight';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;
    mat.side = THREE.FrontSide;
    const fade = pow(float(1).sub(h), 1.6).mul(smoothstep(0.0, 0.05, h)) as F;
    const flick = step(0.04, fract(viewTime.mul(0.37)))
      .mul(0.25)
      .add(0.75) as F;
    // Soft edges: the cone is thickest where its surface faces the camera, so fade toward grazing.
    const body = pow(abs(normalView.z), 2.0) as F;
    mat.colorNode = color(0xe8ffe0).mul(fade.mul(flick).mul(body).mul(DRONE.coneGain));
    const cones = new THREE.InstancedMesh(geo, mat, capacity);
    cones.name = 'drone_searchlights';
    cones.count = 0;
    cones.visible = false;
    cones.frustumCulled = false;
    cones.renderOrder = 22;
    cones.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return cones;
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
      const sc = DRONE.scale * elite;
      this.mtx.compose(this.v.set(x, y, z), this.q, this.s.setScalar(sc));
      this.mesh.setMatrixAt(n, this.mtx);
      if (this.cones) {
        // Cone axis is local -y; tilt it forward so it points down-forward from the lamp, and let
        // it sweep a little from side to side.
        const sw = Math.sin(time * 0.9 + seed * 7) * 0.12;
        this.e.set(pitch - (Math.PI / 2 - DRONE.conePitch), yaw + sw, roll);
        this.q.setFromEuler(this.e);
        this.v.set(x + Math.sin(yaw) * 0.18 * sc, y - 0.13 * sc, z + Math.cos(yaw) * 0.18 * sc);
        this.cmtx.compose(this.v, this.q, this.s.set(DRONE.coneRadius, DRONE.coneLength, DRONE.coneRadius));
        this.cones.setMatrixAt(n, this.cmtx);
      }
      {
        // Floor pool: wider and fainter the higher the bob lifts the drone.
        const lift = (y - DRONE.hover) / DRONE.bob;
        const sz = DRONE.poolSize * sc * (1 + lift * 0.06);
        this.cmtx.compose(this.v.set(x, 0.035, z), this.q.identity(), this.s.set(sz, 1, sz));
        this.pool.setMatrixAt(n, this.cmtx);
      }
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
    const lit = n;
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
      if ((x - focusX) ** 2 + (z - focusZ) ** 2 > hide2) continue;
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
    this.pool.count = lit;
    this.pool.visible = lit > 0;
    if (lit > 0) this.pool.instanceMatrix.needsUpdate = true;
    if (this.cones) {
      this.cones.count = lit;
      this.cones.visible = lit > 0;
      if (lit > 0) this.cones.instanceMatrix.needsUpdate = true;
    }
    return n;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.pool.geometry.dispose();
    (this.pool.material as THREE.Material).dispose();
    this.pool.dispose();
    if (this.cones) {
      this.cones.geometry.dispose();
      (this.cones.material as THREE.Material).dispose();
      this.cones.dispose();
    }
    this.group.removeFromParent();
  }
}
