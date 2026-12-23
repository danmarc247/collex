/**
 * Bioluminescent Medusa Drones (EnemyKind 'drone', ref-26.jpg): not skinned. One InstancedMesh of
 * a translucent milky-white / ice-blue Fresnel-rimmed medusa bell with segmented trailing tendrils,
 * a pinpoint star-flare core, and a crisp 1px arterial-crimson (#FF2442) CV tracking frame.
 *
 * Vertex attribute `flag` partitions anatomy inside one shared geometry & material (1 draw call):
 *  - 0: translucent bell dome + ruffled rim (Fresnel rim + GPU sinusoidal bell undulation)
 *  - 1: segmented trailing tendrils (tapered translucency + phase-lagged GPU sway)
 *  - 2: pinpoint star-flare core (brightens via per-instance attribute during wind-up / strike)
 *  - 3: crisp 1px arterial-crimson (#FF2442) CV tracking frame (rigid, high-contrast)
 */
import type { Entity } from 'koota';
import {
  abs,
  attribute,
  clamp,
  color,
  cos,
  dot,
  float,
  instancedDynamicBufferAttribute,
  length,
  mix,
  normalLocal,
  normalView,
  positionGeometry,
  positionLocal,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  step,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { Sim } from '../../../sim/sim';
import { Corpse, Enemy, Facing, Position, PrevPosition, Velocity } from '../../../sim/traits';
import { ENEMY, ENEMY_STATS } from '../../../sim/tuning';
import { eid, hash01, lerpAngle, storeOf } from '../fx/shared';
import type { CloakView } from './cloak';
import type { EnemyKits, FlyingKitOutline } from './kits';
import { GeoBuilder } from './prop-geo';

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
  eyeWindup: 8.5,
  /** Steps a dead drone lies on the floor before its instance goes. */
  deadSteps: 40,
  fallSteps: 16,
  scale: 1.3,
} as const;

const COLORS = {
  bellMilk: 0xedf6ff,
  bellIce: 0xc8e4ff,
  subBell: 0xf7fbff,
  tendril: 0xd4ecff,
  core: 0xffffff,
  /** DESIGN.md `{colors.accent.crimson}` */
  trackCrimson: 0xff2442,
  fresnelRim: 0xd6eeff,
} as const;

function droneGeometry(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  // 0: Translucent milky-white / ice-blue outer bell dome, inner sub-bell, and ruffled margin rim.
  b.sphere(0.38, 14, COLORS.bellMilk, 0.35, { s: [1.14, 0.5, 1.14], p: [0, 0.12, 0] }, 0);
  b.sphere(0.23, 10, COLORS.subBell, 0.55, { s: [1.02, 0.56, 1.02], p: [0, 0.11, 0] }, 0);
  b.torus(0.41, 0.032, 16, COLORS.bellIce, 0.65, { r: [Math.PI / 2, 0, 0], p: [0, 0.035, 0] }, 0);

  // 1: Segmented trailing oral arms / undulating tendrils (2 segments per arm for smooth S-curve bend).
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const rad = i % 2 === 0 ? 0.16 : 0.12;
    const cx = Math.cos(a) * rad;
    const cz = Math.sin(a) * rad;
    b.cyl(
      0.034,
      0.017,
      0.26,
      5,
      COLORS.tendril,
      0.45,
      {
        p: [cx, -0.09, cz],
        r: [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12],
      },
      1,
    );
    b.cyl(
      0.017,
      0.005,
      0.3,
      5,
      COLORS.bellIce,
      0.3,
      {
        p: [cx * 1.18, -0.36, cz * 1.18],
        r: [Math.sin(a) * 0.06, 0, -Math.cos(a) * 0.06],
      },
      1,
    );
  }

  // 2: Pinpoint bioluminescent star-flare core inside the dome (brightens during wind-up).
  b.sphere(0.088, 8, COLORS.core, 1.6, { p: [0, 0.08, 0.05] }, 2);

  // 3: Crisp 1px arterial-crimson (#FF2442) computer-vision tracking bounding frame (ref-26.jpg).
  const hw = 0.46;
  const hh = 0.34;
  const t = 0.011;
  const zOff = 0.2;
  b.box(hw * 2, t, t, COLORS.trackCrimson, 1.8, { p: [0, hh, zOff] }, 3);
  b.box(hw * 2, t, t, COLORS.trackCrimson, 1.8, { p: [0, -hh, zOff] }, 3);
  b.box(t, hh * 2, t, COLORS.trackCrimson, 1.8, { p: [-hw, 0, zOff] }, 3);
  b.box(t, hh * 2, t, COLORS.trackCrimson, 1.8, { p: [hw, 0, zOff] }, 3);

  return b.build();
}

export interface DroneOutlines extends FlyingKitOutline {
  mayShowDrone(awake: boolean, dist2: number, hidden: number): boolean;
  pushDrone(world: THREE.Matrix4, x: number, y: number, z: number): void;
}

export class Drones {
  readonly mesh: THREE.InstancedMesh;
  /** Per-instance packed vec4: (coreGlow, phaseSeed, undulateAmp, lifeVis). */
  private readonly inst: THREE.InstancedBufferAttribute;
  private readonly uTime = uniform(0);
  private readonly mtx = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3(1, 1, 1);
  count = 0;
  /** Draws the named enemies that fly; the others are the drones of this file. */
  kits: EnemyKits | null = null;
  private readonly at = { x: 0, z: 0, lift: 0, scale: 1, hidden: 0 };

  constructor(
    capacity: number,
    private readonly cloaks?: Pick<CloakView, 'hidden'>,
  ) {
    const geo = droneGeometry();
    this.inst = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    const param = instancedDynamicBufferAttribute(this.inst, 'vec4') as unknown as Node<'vec4'>;
    const coreGlow = param.x as unknown as F;
    const phaseSeed = param.y as unknown as F;
    const undulateAmp = param.z as unknown as F;
    const lifeVis = param.w as unknown as F;

    const m = new THREE.MeshStandardNodeMaterial();
    m.name = 'drone';
    m.transparent = true;
    m.depthWrite = false;

    const c = attribute('color', 'vec3') as unknown as V3;
    const glow = attribute('glow', 'float') as unknown as F;
    const flag = attribute('flag', 'float') as unknown as F;

    // Partition vertex attributes cleanly by flag (0=bell, 1=tendril, 2=core, 3=tracking frame).
    const isBell = step(flag, 0.5) as F;
    const isTendril = float(1).sub(step(0.5, abs(flag.sub(1)))) as F;
    const isCore = float(1).sub(step(0.5, abs(flag.sub(2)))) as F;
    const isTrack = step(2.5, flag) as F;

    // GPU sinusoidal bell undulation + trailing tentacle sway (rigid CV frame stays unwarped).
    const phase = this.uTime.mul(3.1).add(phaseSeed) as F;
    const rLocal = length(vec2(positionGeometry.x, positionGeometry.z)) as F;
    const bellWave = sin(phase.sub(rLocal.mul(5.5))) as F;
    const bellFlex = clamp(rLocal.mul(2.4), 0.12, 1.0) as F;
    const bellDisp = (normalLocal as unknown as V3).mul(
      bellWave.mul(bellFlex).mul(0.055).mul(undulateAmp),
    ) as unknown as V3;
    const bellLift = vec3(0, sin(phase).mul(0.03).mul(undulateAmp), 0) as unknown as V3;

    const depth = clamp(positionGeometry.y.negate().div(0.55), 0, 1) as F;
    const tendrilFlex = depth.mul(depth) as F;
    const tPhase = phase.mul(1.15).sub(depth.mul(2.6)) as F;
    const swayX = sin(tPhase.add(positionGeometry.x.mul(11.0)).add(positionGeometry.z.mul(7.0))).mul(
      0.085,
    ) as F;
    const swayZ = cos(
      tPhase.mul(0.92).add(positionGeometry.z.mul(11.0)).sub(positionGeometry.x.mul(7.0)),
    ).mul(0.085) as F;
    const swayY = sin(phase.sub(depth.mul(1.8)))
      .mul(0.022)
      .mul(depth) as F;
    const tendrilDisp = vec3(swayX, swayY, swayZ).mul(tendrilFlex).mul(undulateAmp) as unknown as V3;
    const coreLift = vec3(0, sin(phase).mul(0.018).mul(undulateAmp), 0) as unknown as V3;

    m.positionNode = (positionLocal as unknown as V3)
      .add(bellDisp.add(bellLift).mul(isBell))
      .add(tendrilDisp.mul(isTendril))
      .add(coreLift.mul(isCore));

    // Translucent milky-white / ice-blue Fresnel dome (zero metalness, low glossy roughness).
    const ndotv = clamp(abs(dot(normalView, positionViewDirection)), 0, 1) as F;
    const fres = pow(float(1).sub(ndotv), 2.2) as F;
    const breathGlow = float(0.85).add(sin(phase).mul(0.15)) as F;
    const tipFade = smoothstep(-0.56, -0.04, positionGeometry.y) as F;

    m.colorNode = mix(c, color(0xf5faff) as unknown as V3, isBell.mul(0.25));
    m.roughnessNode = mix(float(0.16), float(0.45), isTrack);
    m.metalnessNode = float(0.0);

    const bellEmissive = (color(COLORS.fresnelRim) as unknown as V3)
      .mul(fres.mul(1.3).add(0.18))
      .mul(breathGlow)
      .mul(lifeVis);
    const tendrilEmissive = c
      .mul(fres.mul(0.9).add(0.2))
      .mul(float(0.35).add(tipFade.mul(0.65)))
      .mul(lifeVis);
    const coreEmissive = (color(COLORS.core) as unknown as V3).mul(coreGlow);
    const trackEmissive = (color(COLORS.trackCrimson) as unknown as V3).mul(glow).mul(lifeVis);

    m.emissiveNode = bellEmissive
      .mul(isBell)
      .add(tendrilEmissive.mul(isTendril))
      .add(coreEmissive.mul(isCore))
      .add(trackEmissive.mul(isTrack));

    const bellAlpha = clamp(float(0.26).add(fres.mul(0.62)), 0, 0.92).mul(lifeVis) as F;
    const tendrilAlpha = clamp(float(0.2).add(fres.mul(0.45)), 0, 0.78)
      .mul(float(0.25).add(tipFade.mul(0.75)))
      .mul(lifeVis) as F;
    const coreAlpha = float(0.92).mul(lifeVis) as F;
    const trackAlpha = lifeVis;

    m.opacityNode = bellAlpha
      .mul(isBell)
      .add(tendrilAlpha.mul(isTendril))
      .add(coreAlpha.mul(isCore))
      .add(trackAlpha.mul(isTrack));

    this.mesh = new THREE.InstancedMesh(geo, m, capacity);
    this.mesh.name = 'drones';
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.renderOrder = 16;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  /** Writes all live and freshly dead drones. Returns how many are drawn. */
  update(
    sim: Sim,
    alpha: number,
    time: number,
    focusX: number,
    focusZ: number,
    hideDist: number,
    outlines?: DroneOutlines,
  ): number {
    this.uTime.value = time;
    const w = sim.world;
    const pos = storeOf(w, Position);
    const prev = storeOf(w, PrevPosition);
    const fac = storeOf(w, Facing);
    const vel = storeOf(w, Velocity);
    const en = storeOf(w, Enemy);
    const co = storeOf(w, Corpse);
    const inst = this.inst.array as Float32Array;
    const cap = this.inst.count;
    let n = 0;
    let dressed = 0;
    this.kits?.forgetDrones((ent) => w.has(ent as unknown as Entity));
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
      const dist2 = (x - focusX) ** 2 + (z - focusZ) ** 2;
      if (dist2 > hide2) continue;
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
      const frozen = en.state[id] === 'frozen';
      this.at.x = x;
      this.at.z = z;
      this.at.lift = frozen ? 0 : y - DRONE.hover;
      this.at.scale = elite;
      this.at.hidden = this.cloaks?.hidden(alive[k] as Entity) ?? 0;
      const behind = outlines?.mayShowDrone(!!en.awake[id], dist2, this.at.hidden) ? outlines : undefined;
      if (this.kits?.drawDrone(sim, ent, this.at, this.q, time, frozen ? 'frozen' : 'live', behind)) {
        dressed++;
        continue;
      }
      this.mtx.compose(this.v.set(x, y, z), this.q, this.s.setScalar(DRONE.scale * elite));
      behind?.pushDrone(this.mtx, x, y - 0.45 * elite, z);
      this.mesh.setMatrixAt(n, this.mtx);
      const state = en.state[id];
      const steps = en.stateSteps[id] ?? 0;
      const wind = ENEMY_STATS.drone.windup;
      const base = n * 4;
      inst[base] =
        state === 'windup'
          ? DRONE.eyeIdle + (DRONE.eyeWindup - DRONE.eyeIdle) * Math.min(1, (steps + alpha) / wind)
          : state === 'strike'
            ? DRONE.eyeWindup
            : DRONE.eyeIdle * (0.85 + 0.15 * Math.sin(time * 5 + seed * 9));
      inst[base + 1] = seed * Math.PI * 2;
      inst[base + 2] = state === 'windup' || state === 'strike' ? 1.25 : 1.0;
      inst[base + 3] = 1 - this.at.hidden;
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
      this.at.x = x;
      this.at.z = z;
      this.at.lift = 0;
      this.at.scale = 1;
      this.at.hidden = 0;
      if (this.kits?.drawDrone(sim, ent, this.at, this.q, time, 'dead')) {
        dressed++;
        continue;
      }
      this.mtx.compose(this.v.set(x, y, z), this.q, this.s.setScalar(DRONE.scale));
      this.mesh.setMatrixAt(n, this.mtx);
      const base = n * 4;
      inst[base] = f < 1 ? 6 * (1 - f) * ((elapsed * 7) % 2 < 1 ? 1 : 0.2) : 0;
      inst[base + 1] = seed * Math.PI * 2;
      inst[base + 2] = 1 - f;
      inst[base + 3] = Math.max(0.15, 1 - elapsed / DRONE.deadSteps);
      n++;
    }
    this.count = n + dressed;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.inst.needsUpdate = true;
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
