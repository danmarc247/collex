import {
  abs,
  attribute,
  clamp,
  color,
  cos,
  dot,
  float,
  floor,
  instancedDynamicBufferAttribute,
  length,
  max,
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
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { observedEnemy, observeWorld } from '../../../sim/observations';
import { ENEMY, ENEMY_STATS } from '../../../sim/tuning';
import type { Sim } from '../../../sim/world/sim';
import { hash01, lerpAngle } from '../fx/shared';
import { ailmentFlags, ailmentSurface } from './ailmentSurface';

/** Dying drone emissive flash; replaces the 3.5 Hz strobe with a smooth fade under Reduce flashing / Reduced motion. */
export function dyingDroneFlash(f: number, elapsed: number, calm: boolean): number {
  if (f >= 1) return 0;
  if (calm) return 1.2 * (1 - f);
  return 6 * (1 - f) * ((elapsed * 7) % 2 < 1 ? 1 : 0.2);
}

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
  /** Per-instance packed vec4: (coreGlow, phaseSeed below 8 plus 8 times the ailment flags, undulateAmp, lifeVis). */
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
  private readonly at = { x: 0, z: 0, lift: 0, scale: 1, hidden: 0, ailments: 0 };
  private currentSnapshot: ReturnType<typeof observeWorld> | null = null;
  private hasDressedDrones = false;
  private readonly isDroneAlive = (ent: number): boolean => {
    const snapshot = this.currentSnapshot;
    if (!snapshot) return false;
    if (observedEnemy(snapshot, ent)) return true;
    const corpses = snapshot.corpses;
    for (let i = 0; i < corpses.length; i++) {
      if (corpses[i]?.id === ent) return true;
    }
    return false;
  };

  constructor(
    capacity: number,
    private readonly cloaks?: Pick<CloakView, 'hidden'>,
  ) {
    const geo = droneGeometry();
    this.inst = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    const param = instancedDynamicBufferAttribute(this.inst, 'vec4') as unknown as Node<'vec4'>;
    const coreGlow = param.x as unknown as F;
    const ailments = floor(param.y.div(8)) as F;
    const phaseSeed = param.y.sub(ailments.mul(8)) as F;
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

    // The bell is about half a metre high: the pattern is drawn as on the chest of a figure.
    const flags = varying(ailmentFlags(ailments)) as unknown as Node<'vec4'>;
    const ailing = ailmentSurface(
      flags,
      positionGeometry.x.add(positionGeometry.z.mul(0.7)) as F,
      positionGeometry.y.add(0.6) as F,
    );
    // The pale, clear bell would swallow any pattern: it goes dim under an ailment and solid under the pattern.
    const body = float(1).sub(isTrack) as F;
    const dim = float(1).sub(
      clamp(dot(flags, vec4(1, 1, 1, 1)), 0, 1)
        .mul(body)
        .mul(0.7),
    ) as F;
    const pale = mix(c, color(0xf5faff) as unknown as V3, isBell.mul(0.25)) as unknown as V3;
    m.colorNode = ailing.tint(pale.mul(dim) as unknown as V3);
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
      .mul(dim)
      .add(coreEmissive.mul(isCore))
      .add(trackEmissive.mul(isTrack))
      .add(ailing.light.mul(body).mul(lifeVis));

    const bellAlpha = clamp(float(0.26).add(fres.mul(0.62)), 0, 0.92).mul(lifeVis) as F;
    const tendrilAlpha = clamp(float(0.2).add(fres.mul(0.45)), 0, 0.78)
      .mul(float(0.25).add(tipFade.mul(0.75)))
      .mul(lifeVis) as F;
    const coreAlpha = float(0.92).mul(lifeVis) as F;
    const trackAlpha = lifeVis;

    const clear = bellAlpha
      .mul(isBell)
      .add(tendrilAlpha.mul(isTendril))
      .add(coreAlpha.mul(isCore))
      .add(trackAlpha.mul(isTrack)) as unknown as F;
    m.opacityNode = max(clear, ailing.cover.mul(body).mul(0.85).mul(lifeVis));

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
    calm = false,
    shadowBudget?: number,
  ): number {
    this.uTime.value = time;
    const snapshot = observeWorld(sim);
    const inst = this.inst.array as Float32Array;
    const cap = this.inst.count;
    let n = 0;
    let dressed = 0;
    let dressedShadows = 0;
    let sawDrone = false;
    if (this.hasDressedDrones && this.kits) {
      this.currentSnapshot = snapshot;
      this.kits.forgetDrones(this.isDroneAlive);
      this.currentSnapshot = null;
    }
    const hide2 = hideDist * hideDist;
    const shadowRange2 = 18 * 18;
    const alive = snapshot.enemies;
    for (let k = 0; k < alive.length && n < cap; k++) {
      const row = alive[k];
      if (!row) continue;
      const ent = row.id;
      if (row.enemy.kind !== 'drone') continue;
      sawDrone = true;
      const x1 = row.position.x ?? 0;
      const z1 = row.position.z ?? 0;
      const x = (row.previous.x ?? x1) + (x1 - (row.previous.x ?? x1)) * alpha;
      const z = (row.previous.z ?? z1) + (z1 - (row.previous.z ?? z1)) * alpha;
      const dist2 = (x - focusX) ** 2 + (z - focusZ) ** 2;
      if (dist2 > hide2) continue;
      const seed = hash01(ent);
      const yaw = lerpAngle(row.facing?.prev ?? 0, row.facing?.angle ?? 0, alpha);
      const vx = row.velocity?.x ?? 0;
      const vz = row.velocity?.z ?? 0;
      // Bank: pitch into forward speed, roll into sideways speed (in the drone's frame).
      const fwd = vx * Math.sin(yaw) + vz * Math.cos(yaw);
      const side = vx * Math.cos(yaw) - vz * Math.sin(yaw);
      const pitch = Math.max(-DRONE.maxBank, Math.min(DRONE.maxBank, fwd * DRONE.bank));
      const roll = Math.max(-DRONE.maxBank, Math.min(DRONE.maxBank, -side * DRONE.bank));
      const y = DRONE.hover + Math.sin(time * DRONE.bobRate + seed * 6.28) * DRONE.bob;
      this.e.set(pitch, yaw, roll);
      this.q.setFromEuler(this.e);
      const elite = (row.enemy.elite ? 1.12 : 1) * row.size;
      const frozen = row.enemy.state === 'frozen';
      this.at.x = x;
      this.at.z = z;
      this.at.lift = frozen ? 0 : y - DRONE.hover;
      this.at.scale = elite;
      this.at.hidden = this.cloaks?.hidden(ent) ?? 0;
      this.at.ailments = row.ailments;
      const behind = outlines?.mayShowDrone(!!row.enemy.awake, dist2, this.at.hidden) ? outlines : undefined;
      const droneCastShadow =
        shadowBudget === undefined || (dressedShadows < shadowBudget && dist2 <= shadowRange2);
      if (
        this.kits?.drawDrone(
          sim,
          ent,
          this.at,
          this.q,
          time,
          frozen ? 'frozen' : 'live',
          behind,
          droneCastShadow,
        )
      ) {
        if (droneCastShadow) dressedShadows++;
        dressed++;
        continue;
      }
      this.mtx.compose(this.v.set(x, y, z), this.q, this.s.setScalar(DRONE.scale * elite));
      behind?.pushDrone(this.mtx, x, y - 0.45 * elite, z);
      this.mesh.setMatrixAt(n, this.mtx);
      const state = row.enemy.state;
      const steps = row.enemy.stateSteps ?? 0;
      const wind = ENEMY_STATS.drone.windup;
      const base = n * 4;
      inst[base] =
        state === 'windup'
          ? DRONE.eyeIdle + (DRONE.eyeWindup - DRONE.eyeIdle) * Math.min(1, (steps + alpha) / wind)
          : state === 'strike'
            ? DRONE.eyeWindup
            : DRONE.eyeIdle * (0.85 + 0.15 * Math.sin(time * 5 + seed * 9));
      inst[base + 1] = row.ailments * 8 + seed * Math.PI * 2;
      inst[base + 2] = state === 'windup' || state === 'strike' ? 1.25 : 1.0;
      inst[base + 3] = 1 - this.at.hidden;
      n++;
    }
    const dead = snapshot.corpses;
    for (let k = 0; k < dead.length && n < cap; k++) {
      const row = dead[k];
      if (!row) continue;
      const ent = row.id;
      if (row.corpse.kind !== 'drone') continue;
      sawDrone = true;
      const elapsed = ENEMY.corpseSteps - (row.corpse.steps ?? 0) + alpha;
      if (elapsed > DRONE.deadSteps) continue;
      const seed = hash01(ent);
      const x = row.position.x ?? 0;
      const z = row.position.z ?? 0;
      const f = Math.min(1, elapsed / DRONE.fallSteps);
      const y = DRONE.hover * (1 - f * f) + 0.12 * f * f;
      this.e.set(f * (1.2 + seed), (row.facing?.angle ?? 0) + f * 3 * seed, f * 0.9);
      this.q.setFromEuler(this.e);
      this.at.x = x;
      this.at.z = z;
      this.at.lift = 0;
      this.at.scale = 1;
      this.at.hidden = 0;
      this.at.ailments = 0;
      if (this.kits?.drawDrone(sim, ent, this.at, this.q, time, 'dead', undefined, false)) {
        dressed++;
        continue;
      }
      this.mtx.compose(this.v.set(x, y, z), this.q, this.s.setScalar(DRONE.scale));
      this.mesh.setMatrixAt(n, this.mtx);
      const base = n * 4;
      inst[base] = dyingDroneFlash(f, elapsed, calm);
      inst[base + 1] = seed * Math.PI * 2;
      inst[base + 2] = 1 - f;
      inst[base + 3] = Math.max(0.15, 1 - elapsed / DRONE.deadSteps);
      n++;
    }
    if (dressed > 0) this.hasDressedDrones = true;
    else if (!sawDrone) this.hasDressedDrones = false;
    this.count = n + dressed;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.mesh.instanceMatrix.clearUpdateRanges();
      this.mesh.instanceMatrix.addUpdateRange(0, n * 16);
      this.mesh.instanceMatrix.needsUpdate = true;
      this.inst.clearUpdateRanges();
      this.inst.addUpdateRange(0, n * 4);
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
