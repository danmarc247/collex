import { instancedBufferAttribute } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { gameBus } from '../../../engine/bus';
import type { EnemyKind } from '../../../sim/level';
import {
  type BossDeathArchetype,
  createDeathChoreographyFrame,
  type DeathChoreographyFrame,
  type DeathChoreographyPhase,
  evaluateBossDeathChoreography,
  evaluateRareDeathChoreography,
  getBossDeathDurationS,
  getRareDeathDurationS,
  RARE_DEATH_VARIANTS,
  type RareDeathVariant,
} from './deathChoreography';
import { DECAL, type DecalBatch, decalSpec } from './decals';
import type { FlashLights } from './lights';
import type { Particles } from './particles';
import type { Trails } from './trails';

export type DeathRarity = 'boss' | 'rare';

export interface StartDeathChoreographyOptions {
  entity?: number;
  x: number;
  z: number;
  rarity: DeathRarity;
  kind?: EnemyKind;
  bossArchetype?: BossDeathArchetype;
  rareVariant?: RareDeathVariant;
}

export interface DeathChoreographyCallbacks {
  onShake?: (intensity: number) => void;
  onFoley?: (cue: string, x: number, z: number) => void;
  onBurst?: (x: number, y: number, z: number, color: number, count: number) => void;
  onLootEject?: (x: number, z: number, rarity: DeathRarity) => void;
  onComplete?: (entity: number, rarity: DeathRarity) => void;
}

export interface FxDeathOptions {
  reducedMotion?: boolean;
  bossArchetype?: BossDeathArchetype;
  callbacks?: DeathChoreographyCallbacks | null;
}

export function rareDeathVariantForKind(kind: EnemyKind | undefined, entity = 0): RareDeathVariant {
  switch (kind) {
    case 'runner':
      return 'sheared_scanline_collapse';
    case 'heretic':
      return 'filigree_ink_unravel';
    case 'drone':
      return 'capacitor_arc_shortout';
    case 'enforcer':
      return 'thermal_slag_meltdown';
    default: {
      const idx = Math.abs(entity | 0) % RARE_DEATH_VARIANTS.length;
      return RARE_DEATH_VARIANTS[idx] ?? 'sheared_scanline_collapse';
    }
  }
}

const MAX_DEATH_SLOTS = 8;

interface DeathSlot {
  active: boolean;
  seq: number;
  entity: number;
  rarity: DeathRarity;
  bossArchetype: BossDeathArchetype;
  rareVariant: RareDeathVariant;
  x: number;
  z: number;
  elapsedS: number;
  durationS: number;
  lastPhase: DeathChoreographyPhase | null;
  overloadFired: boolean;
  collapseFired: boolean;
  dissolveFired: boolean;
  lootEjected: boolean;
  readonly frame: DeathChoreographyFrame;
}

const _pos = new THREE.Vector3();
const _rot = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _mtx = new THREE.Matrix4();
const _col = new THREE.Color();
const _identityQuat = new THREE.Quaternion();

function flushInstancedBatch(
  mesh: THREE.InstancedMesh,
  colorAttr: THREE.InstancedBufferAttribute,
  count: number,
): void {
  mesh.count = count;
  mesh.visible = count > 0;
  if (count <= 0) return;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceMatrix.needsUpdate = true;
  colorAttr.clearUpdateRanges();
  colorAttr.addUpdateRange(0, count * 4);
  colorAttr.needsUpdate = true;
}

function makeDeathBatch(
  name: string,
  geo: THREE.BufferGeometry,
  colorAttr: THREE.InstancedBufferAttribute,
): { mat: THREE.MeshBasicNodeMaterial; mesh: THREE.InstancedMesh } {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  mat.name = name;
  const rgba = instancedBufferAttribute(colorAttr, 'vec4') as unknown as Node<'vec4'>;
  mat.colorNode = rgba.xyz;
  mat.opacityNode = rgba.w;
  const mesh = new THREE.InstancedMesh(geo, mat, MAX_DEATH_SLOTS);
  mesh.name = `${name}s`;
  mesh.count = 0;
  mesh.visible = false;
  mesh.frustumCulled = false;
  return { mat, mesh };
}

/** Owns the instanced boss and rare choreography batches (2 draw calls total, 2 warmup materials). */
export class DeathPool {
  reducedMotion = false;
  bossArchetype: BossDeathArchetype = 'ochre_sovereign';
  private deathCallbacks: DeathChoreographyCallbacks | null = null;
  readonly group = new THREE.Group();
  private readonly deathCoreGeo: THREE.BufferGeometry;
  private readonly deathRingGeo: THREE.BufferGeometry;
  private readonly coreColorAttr: THREE.InstancedBufferAttribute;
  private readonly ringColorAttr: THREE.InstancedBufferAttribute;
  private readonly coreMat: THREE.MeshBasicNodeMaterial;
  private readonly ringMat: THREE.MeshBasicNodeMaterial;
  private readonly coreMesh: THREE.InstancedMesh;
  private readonly ringMesh: THREE.InstancedMesh;
  private readonly deathSlots: DeathSlot[] = [];
  private readonly deathDecal = decalSpec();
  private readonly deathBurstPayload = { x: 0, y: 0, z: 0, color: 0xffffff, count: 0 };
  private deathSeq = 0;

  constructor(deathOptions?: FxDeathOptions) {
    this.reducedMotion = deathOptions?.reducedMotion ?? false;
    this.bossArchetype = deathOptions?.bossArchetype ?? 'ochre_sovereign';
    this.deathCallbacks = deathOptions?.callbacks ?? null;
    this.group.name = 'fx_death_choreography';
    this.deathCoreGeo = new THREE.IcosahedronGeometry(0.45, 1);
    this.deathRingGeo = new THREE.TorusGeometry(0.85, 0.045, 6, 24);
    this.deathRingGeo.rotateX(-Math.PI / 2);

    this.coreColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_DEATH_SLOTS * 4), 4);
    this.ringColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_DEATH_SLOTS * 4), 4);
    const cores = makeDeathBatch('fx_death_core', this.deathCoreGeo, this.coreColorAttr);
    const rings = makeDeathBatch('fx_death_ring', this.deathRingGeo, this.ringColorAttr);
    this.coreMat = cores.mat;
    this.coreMesh = cores.mesh;
    this.ringMat = rings.mat;
    this.ringMesh = rings.mesh;
    this.group.add(this.coreMesh, this.ringMesh);
    for (let i = 0; i < MAX_DEATH_SLOTS; i++) {
      this.deathSlots.push({
        active: false,
        seq: 0,
        entity: -1,
        rarity: 'rare',
        bossArchetype: 'ochre_sovereign',
        rareVariant: 'sheared_scanline_collapse',
        x: 0,
        z: 0,
        elapsedS: 0,
        durationS: 0.6,
        lastPhase: null,
        overloadFired: false,
        collapseFired: false,
        dissolveFired: false,
        lootEjected: false,
        frame: createDeathChoreographyFrame(),
      });
    }
  }
  get activeDeathCount(): number {
    let n = 0;
    for (let i = 0; i < this.deathSlots.length; i++) {
      if (this.deathSlots[i]?.active) n++;
    }
    return n;
  }

  setDeathCallbacks(callbacks: DeathChoreographyCallbacks | null): void {
    this.deathCallbacks = callbacks;
  }

  /** Starts a pooled 3D Boss or Rare death choreography (zero per-frame allocations). */
  startDeathChoreography(opts: StartDeathChoreographyOptions): boolean {
    const entity = opts.entity ?? -1;
    let freeSlot: DeathSlot | null = null;
    let oldestSlot: DeathSlot | null = null;
    for (let i = 0; i < this.deathSlots.length; i++) {
      const s = this.deathSlots[i];
      if (!s) continue;
      if (s.active) {
        if (entity >= 0 && s.entity === entity) return false;
        if (
          !oldestSlot ||
          s.frame.progress > oldestSlot.frame.progress ||
          (s.frame.progress === oldestSlot.frame.progress && s.seq < oldestSlot.seq)
        ) {
          oldestSlot = s;
        }
      } else if (!freeSlot) {
        freeSlot = s;
      }
    }
    const slot = freeSlot ?? oldestSlot;
    if (!slot) return false;

    slot.active = true;
    slot.seq = ++this.deathSeq;
    slot.entity = entity;
    slot.rarity = opts.rarity;
    slot.bossArchetype = opts.bossArchetype ?? this.bossArchetype;
    slot.rareVariant = opts.rareVariant ?? rareDeathVariantForKind(opts.kind, entity);
    slot.x = opts.x;
    slot.z = opts.z;
    slot.elapsedS = 0;
    slot.durationS =
      opts.rarity === 'boss'
        ? getBossDeathDurationS(slot.bossArchetype)
        : getRareDeathDurationS(slot.rareVariant);
    slot.lastPhase = null;
    slot.overloadFired = false;
    slot.collapseFired = false;
    slot.dissolveFired = false;
    slot.lootEjected = false;

    if (slot.rarity === 'boss') {
      evaluateBossDeathChoreography(slot.bossArchetype, 0, this.reducedMotion, slot.frame);
    } else {
      evaluateRareDeathChoreography(slot.rareVariant, 0, this.reducedMotion, slot.frame);
    }
    return true;
  }

  /** Returns the current evaluated choreography frame for an active entity, or null. */
  getDeathFrame(entity: number): Readonly<DeathChoreographyFrame> | null {
    if (entity < 0) return null;
    for (let i = 0; i < this.deathSlots.length; i++) {
      const s = this.deathSlots[i];
      if (s?.active && s.entity === entity) return s.frame;
    }
    return null;
  }

  /** Iterates active entity-linked death choreographies without allocating. */
  forEachActiveDeath(cb: (entity: number, frame: Readonly<DeathChoreographyFrame>) => void): void {
    for (let i = 0; i < this.deathSlots.length; i++) {
      const s = this.deathSlots[i];
      if (s?.active && s.entity >= 0) cb(s.entity, s.frame);
    }
  }

  private emitDeathBurst(x: number, y: number, z: number, color: number, count: number): void {
    if (count <= 0) return;
    this.deathBurstPayload.x = x;
    this.deathBurstPayload.y = y;
    this.deathBurstPayload.z = z;
    this.deathBurstPayload.color = color;
    this.deathBurstPayload.count = count;
    gameBus.emit('combat:burst', this.deathBurstPayload);
    this.deathCallbacks?.onBurst?.(x, y, z, color, count);
  }

  update(
    dt: number,
    time: number,
    m: number,
    batches: {
      lights: FlashLights;
      particles: Particles;
      trails: Trails;
      decalsAlpha: DecalBatch;
      decalsAdd: DecalBatch;
    },
  ): void {
    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;

    const d = this.deathDecal;
    let coreCount = 0;
    let ringCount = 0;
    const coreColors = this.coreColorAttr.array as Float32Array;
    const ringColors = this.ringColorAttr.array as Float32Array;

    for (let i = 0; i < this.deathSlots.length; i++) {
      const slot = this.deathSlots[i];
      if (!slot?.active) continue;

      slot.elapsedS += safeDt;
      const frame =
        slot.rarity === 'boss'
          ? evaluateBossDeathChoreography(slot.bossArchetype, slot.elapsedS, this.reducedMotion, slot.frame)
          : evaluateRareDeathChoreography(slot.rareVariant, slot.elapsedS, this.reducedMotion, slot.frame);
      const isBoss = slot.rarity === 'boss';

      if (frame.phase !== slot.lastPhase && frame.foleyCue) {
        this.deathCallbacks?.onFoley?.(frame.foleyCue, slot.x, slot.z);
      }

      if (slot.lastPhase === null && !this.reducedMotion) {
        batches.lights.flash('zap', slot.x, slot.z, time, 1.4);
        this.deathCallbacks?.onShake?.(isBoss ? 0.25 : 0.12);
      }

      const rank =
        frame.phase === 'lock'
          ? 0
          : frame.phase === 'overload'
            ? 1
            : frame.phase === 'collapse'
              ? 2
              : frame.phase === 'dissolve'
                ? 3
                : 4;
      const hex = frame.emissiveHex;
      if (!slot.overloadFired && rank >= 1) {
        slot.overloadFired = true;
        batches.particles.burst('sparks', slot.x, 1.15, slot.z, 0, hex, (isBoss ? 1.2 : 0.7) * m);
        this.emitDeathBurst(slot.x, 1.15, slot.z, hex, Math.round((isBoss ? 22 : 12) * m));
        if (!this.reducedMotion) {
          batches.lights.flash('static', slot.x, slot.z, time, 1.4);
          this.deathCallbacks?.onShake?.(isBoss ? 0.35 : 0.18);
        }
      }
      if (!slot.collapseFired && rank >= 2) {
        slot.collapseFired = true;
        batches.trails.shock(isBoss ? 'explosion' : 'elite', slot.x, slot.z, isBoss ? 2.4 : 1.35, time);
        batches.particles.burst('paintKill', slot.x, 1.0, slot.z, 0, hex, (isBoss ? 1.6 : 0.9) * m);
        batches.particles.burst('sparks', slot.x, 1.1, slot.z, 0, hex, (isBoss ? 1.5 : 0.85) * m);
        if (isBoss) batches.particles.burst('smoke', slot.x, 0.8, slot.z, 0, -1, 1.2 * m);
        this.emitDeathBurst(slot.x, 1.0, slot.z, hex, Math.round((isBoss ? 32 : 16) * m));
        if (!this.reducedMotion) {
          batches.lights.flash(isBoss ? 'explosion' : 'static', slot.x, slot.z, time, 1.4);
          this.deathCallbacks?.onShake?.(isBoss ? 0.85 : 0.42);
        }
      }
      if (!slot.lootEjected && (frame.lootEjectNow || rank >= 3)) {
        slot.lootEjected = true;
        batches.particles.burst('glint', slot.x, 0.75, slot.z, 0, hex, (isBoss ? 1.8 : 1.0) * m);
        this.deathCallbacks?.onLootEject?.(slot.x, slot.z, slot.rarity);
      }
      if (!slot.dissolveFired && rank >= 3) {
        slot.dissolveFired = true;
        batches.particles.burst('foam', slot.x, 0.35, slot.z, 0, hex, (isBoss ? 1.4 : 0.8) * m);
      }

      slot.lastPhase = frame.phase;

      if (frame.phase === 'done') {
        slot.active = false;
        const completedEntity = slot.entity;
        const completedRarity = slot.rarity;
        slot.entity = -1;
        this.deathCallbacks?.onComplete?.(completedEntity, completedRarity);
        continue;
      }

      const bodyScale = isBoss ? 1.65 : 0.95;
      const coreAlpha = Math.min(0.92, frame.emissiveStrength * frame.ditherReveal);
      if (coreAlpha > 0.01 && coreCount < MAX_DEATH_SLOTS) {
        _pos.set(slot.x + frame.jitterX, 1.05 * frame.scaleY, slot.z + frame.jitterZ);
        _rot.set(frame.tiltRad * 0.5, slot.elapsedS * (this.reducedMotion ? 0.5 : 2.8), frame.tiltRad);
        _quat.setFromEuler(_rot);
        _scl.set(bodyScale * frame.scaleX, bodyScale * frame.scaleY, bodyScale * frame.scaleZ);
        _mtx.compose(_pos, _quat, _scl);
        this.coreMesh.setMatrixAt(coreCount, _mtx);
        _col.setHex(frame.emissiveHex);
        const o = coreCount * 4;
        coreColors[o] = _col.r;
        coreColors[o + 1] = _col.g;
        coreColors[o + 2] = _col.b;
        coreColors[o + 3] = coreAlpha;
        coreCount++;
      }

      const ringAlpha = Math.min(0.9, frame.emissiveStrength * 0.85);
      if (frame.shockwaveRadius > 0.05 && ringAlpha > 0.01 && ringCount < MAX_DEATH_SLOTS) {
        _pos.set(slot.x, 0.14, slot.z);
        _scl.setScalar(frame.shockwaveRadius);
        _mtx.compose(_pos, _identityQuat, _scl);
        this.ringMesh.setMatrixAt(ringCount, _mtx);
        _col.setHex(frame.emissiveHex);
        const o = ringCount * 4;
        ringColors[o] = _col.r;
        ringColors[o + 1] = _col.g;
        ringColors[o + 2] = _col.b;
        ringColors[o + 3] = ringAlpha;
        ringCount++;
      }

      if (frame.stainRadius > 0.05) {
        d.x = slot.x;
        d.y = 0.025;
        d.z = slot.z;
        d.angle = 0;
        d.sx = d.sz = frame.stainRadius;
        d.shape = DECAL.disk;
        d.color.setHex(frame.emissiveHex).multiplyScalar(0.35);
        d.alpha = Math.min(0.65, 0.25 + 0.4 * frame.progress);
        d.fill = 1;
        d.arc = Math.PI * 2;
        d.flash = d.sides = d.seed = d.stripes = 0;
        d.inner = 0.1;
        d.gain = 1;
        batches.decalsAlpha.push(d);
      }

      if (frame.shockwaveRadius > 0.05 && frame.emissiveStrength > 0.02) {
        d.x = slot.x;
        d.y = 0.05;
        d.z = slot.z;
        d.angle = 0;
        d.sx = d.sz = frame.shockwaveRadius;
        d.shape = DECAL.ring;
        d.color.setHex(frame.emissiveHex);
        d.alpha = Math.min(0.95, frame.emissiveStrength);
        d.fill = 0.88;
        d.arc = Math.PI * 2;
        d.flash = d.sides = d.seed = d.stripes = 0;
        d.inner = 0.08;
        d.gain = 2.6;
        batches.decalsAdd.push(d);
      }
    }

    flushInstancedBatch(this.coreMesh, this.coreColorAttr, coreCount);
    flushInstancedBatch(this.ringMesh, this.ringColorAttr, ringCount);
  }

  clear() {
    for (let i = 0; i < this.deathSlots.length; i++) {
      const s = this.deathSlots[i];
      if (!s) continue;
      s.active = false;
      s.entity = -1;
      s.lastPhase = null;
      s.overloadFired = false;
      s.collapseFired = false;
      s.dissolveFired = false;
      s.lootEjected = false;
    }
    this.coreMesh.count = 0;
    this.coreMesh.visible = false;
    this.ringMesh.count = 0;
    this.ringMesh.visible = false;
  }
  dispose() {
    this.deathSlots.length = 0;
    this.coreMesh.removeFromParent();
    this.ringMesh.removeFromParent();
    this.coreMesh.dispose();
    this.ringMesh.dispose();
    this.coreColorAttr.dispose();
    this.ringColorAttr.dispose();
    this.coreMat.dispose();
    this.ringMat.dispose();
    this.deathCoreGeo.dispose();
    this.deathRingGeo.dispose();
    this.group.removeFromParent();
    this.deathCallbacks = null;
  }
}
