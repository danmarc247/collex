/**
 * Loot on the floor. Every Drop entity becomes a small physical-looking item that pops out in an
 * arc over its first steps, then rests and bobs: scrip chits, a stim can, a tape roll, a black
 * redaction bar, and for items a black cardboard box taped in its tier colour. Items also get a
 * LOOT BEAM: a tall thin additive column (soft glow shell plus a hot core) coloured by tier, and a
 * ground ring whose SHAPE differs per tier (ring, double ring, triangle, square, pentagon, star),
 * so tier never reads by colour alone. Tier 6 beams jitter and split chromatically. Beam
 * brightness scales with Run.compliance.
 *
 * Draw calls: one per drop kind present (5 at most), one for all beams, ring decals share the
 * additive decal batch.
 */
import {
  abs,
  clamp,
  dot,
  float,
  instancedDynamicBufferAttribute,
  normalView,
  positionGeometry,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { Tier } from '../../../sim/items';
import { TIER_COLORS } from '../../../sim/items/index';
import { observeWorld } from '../../../sim/observations';
import type { Sim } from '../../../sim/world/sim';
import type { DropKind } from '../../../sim/world/traits';
import { GeoBuilder } from '../actors/prop-geo';
import { DECAL, type DecalBatch, decalSpec } from './decals';
import { BEAM, DROP, dropTierVisual, FALLBACK_TIER_COLORS, TIER_RING_SIDES } from './fx-tuning';
import { hash01, viewTime } from './shared';

type F = Node<'float'>;

export function tierColor(tier: number): number {
  const t = Math.min(6, Math.max(1, Math.round(tier))) as Tier;
  return (TIER_COLORS as Record<number, number> | undefined)?.[t] ?? FALLBACK_TIER_COLORS[t - 1] ?? 0xffffff;
}

const KINDS: readonly DropKind[] = ['scrip', 'stim', 'tape', 'redaction', 'item'];

function dropGeometry(kind: DropKind): THREE.BufferGeometry {
  const b = new GeoBuilder();
  switch (kind) {
    case 'scrip':
      b.box(0.2, 0.012, 0.11, 0xc8a050, 0, { p: [0, 0, 0], r: [0, 0.3, 0] });
      b.box(0.2, 0.012, 0.11, 0xd8b060, 0, { p: [0.02, 0.014, 0.01], r: [0, -0.2, 0] });
      b.box(0.2, 0.012, 0.11, 0xc8a050, 0, { p: [-0.01, 0.028, -0.01], r: [0, 0.7, 0] });
      b.box(0.06, 0.004, 0.06, 0xffb347, 3, { p: [0, 0.036, 0], r: [0, 0.7, 0] });
      break;
    case 'stim':
      b.cyl(0.05, 0.05, 0.17, 8, 0x8a0a24, 0, { r: [0, 0, Math.PI / 2] });
      b.cyl(0.052, 0.052, 0.03, 8, 0xf2f6ff, 2.5, { r: [0, 0, Math.PI / 2] });
      break;
    case 'tape':
      b.torus(0.07, 0.032, 10, 0x9a9ea4, 0, { r: [Math.PI / 2, 0, 0] });
      b.torus(0.07, 0.008, 10, 0x18e0d0, 2.5, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] });
      break;
    case 'redaction':
      b.box(0.34, 0.05, 0.09, 0x050505, 0);
      b.box(0.35, 0.008, 0.095, 0xf2f6ff, 1.6, { p: [0, 0.027, 0] });
      break;
    default:
      // Black cardboard box with a tape band (tinted per instance by tier).
      b.box(0.34, 0.24, 0.28, 0x0c0c0d, 0);
      b.box(0.35, 0.245, 0.06, 0xffffff, 1.4, { p: [0, 0, 0] }, 1);
      b.box(0.06, 0.245, 0.285, 0xffffff, 1.4, { p: [0, 0, 0] }, 1);
      b.box(0.36, 0.01, 0.29, 0x16161a, 0, { p: [0, 0.125, 0] });
      break;
  }
  return b.build();
}

interface KindBatch {
  mesh: THREE.InstancedMesh;
  tint: THREE.InstancedBufferAttribute;
  count: number;
}

export interface DropVisual {
  compact?: boolean;
  id: number;
  x: number;
  y: number;
  z: number;
  tier: number;
  what: DropKind;
}

export class Drops {
  loot?: import('../../lootPresentation').LootDecisions;
  readonly group = new THREE.Group();
  private kinds = new Map<DropKind, KindBatch>();
  private beams: THREE.InstancedMesh;
  private beamColor: THREE.InstancedBufferAttribute;
  private beamParam: THREE.InstancedBufferAttribute;
  private nBeams = 0;
  private spec = decalSpec();
  private mtx = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  /** Item drops seen this frame, for loot labels. Reused objects. */
  readonly items: DropVisual[] = [];
  private itemPool: DropVisual[] = [];
  count = 0;

  constructor(
    material: (tinted: THREE.InstancedBufferAttribute) => THREE.Material,
    capacity: number,
    beamCapacity: number,
  ) {
    this.group.name = 'fx_drops';
    for (const k of KINDS) {
      const tint = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
      const mesh = new THREE.InstancedMesh(dropGeometry(k), material(tint), capacity);
      mesh.name = `drop_${k}`;
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
      this.kinds.set(k, { mesh, tint, count: 0 });
    }
    // Beams: open cylinder of height 1 standing on y = 0.
    const geo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
    geo.translate(0, 0.5, 0);
    this.beamColor = new THREE.InstancedBufferAttribute(new Float32Array(beamCapacity * 4), 4);
    this.beamParam = new THREE.InstancedBufferAttribute(new Float32Array(beamCapacity * 4), 4);
    const col = instancedDynamicBufferAttribute(this.beamColor, 'vec4') as unknown as Node<'vec4'>;
    const par = instancedDynamicBufferAttribute(this.beamParam, 'vec4') as unknown as Node<'vec4'>;
    const h = positionGeometry.y as unknown as F;
    const core = par.x as unknown as F;
    const seed = par.y as unknown as F;
    const facing = abs(dot(normalView, positionViewDirection)) as F;
    // Soft shell glows at the silhouette's centre line (facing camera), core is flat bright.
    const shell = pow(facing, 2.5) as F;
    const prof = core.mul(0.6).add(float(1).sub(core).mul(shell)) as F;
    const up = pow(float(1).sub(h), 1.4).mul(smoothstep(0.0, 0.03, h)) as F;
    const pulse = sin(viewTime.mul(BEAM.pulse).add(seed.mul(6.28)))
      .mul(0.18)
      .add(0.82) as F;
    const crawl = sin(h.mul(40).sub(viewTime.mul(6)))
      .mul(0.12)
      .add(0.88) as F;
    const a = clamp(prof.mul(up).mul(pulse).mul(crawl).mul(col.w), 0, 4) as F;
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.name = 'fx_loot_beam';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;
    mat.side = THREE.DoubleSide;
    mat.colorNode = col.xyz.mul(a);
    mat.opacityNode = a.min(1);
    this.beams = new THREE.InstancedMesh(geo, mat, beamCapacity);
    this.beams.name = 'fx_loot_beams';
    this.beams.count = 0;
    this.beams.visible = false;
    this.beams.frustumCulled = false;
    this.beams.renderOrder = 25;
    this.beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.beams);
  }

  private beam(
    x: number,
    z: number,
    radius: number,
    height: number,
    hex: number,
    gain: number,
    core: number,
    seed: number,
  ) {
    if (this.nBeams >= this.beams.instanceMatrix.count) return;
    const i = this.nBeams++;
    this.mtx.makeScale(radius, height, radius).setPosition(x, 0, z);
    this.beams.setMatrixAt(i, this.mtx);
    this.c.setHex(hex);
    const c = this.beamColor.array as Float32Array;
    c[i * 4] = this.c.r;
    c[i * 4 + 1] = this.c.g;
    c[i * 4 + 2] = this.c.b;
    c[i * 4 + 3] = gain;
    const p = this.beamParam.array as Float32Array;
    p[i * 4] = core;
    p[i * 4 + 1] = seed;
  }

  /** Reads all Drop entities; writes items, beams and ground rings. */
  update(sim: Sim, alpha: number, time: number, decals: DecalBatch): void {
    const snapshot = observeWorld(sim);
    const run = snapshot.run;
    const compliance = run ? run.compliance : 0;
    const gain = BEAM.base + (compliance / 100) * BEAM.complianceGain;
    for (const k of this.kinds.values()) k.count = 0;
    this.nBeams = 0;
    for (const d of this.items) this.itemPool.push(d);
    this.items.length = 0;
    const ents = snapshot.drops;
    this.count = ents.length;
    for (let n = 0; n < ents.length; n++) {
      const row = ents[n];
      if (!row) continue;
      const ent = row.id;
      const what = (row.drop.what ?? 'scrip') as DropKind;
      const tier = (row.drop.tier ?? 0) as number;
      const age = (row.drop.age ?? 0) + alpha;
      const seed = hash01(ent);
      let x = row.position.x ?? 0;
      let z = row.position.z ?? 0;
      // Pop-out arc: slide in from a seeded side, up and down with a bounce.
      let y = DROP.restHeight;
      const k = Math.min(1, age / DROP.arcSteps);
      const side = seed * Math.PI * 2;
      if (k < 1) {
        const slide = (1 - k) * DROP.arcSlide;
        x -= Math.sin(side) * slide;
        z -= Math.cos(side) * slide;
        y += 4 * DROP.arcHeight * k * (1 - k);
      } else {
        y += Math.sin(time * DROP.bobRate + seed * 6.28) * DROP.bob + DROP.bob;
      }
      const kb = this.kinds.get(what) as KindBatch;
      if (kb.count < kb.mesh.instanceMatrix.count) {
        const spin = k < 1 ? k * 9 : time * DROP.spin + seed * 6.28;
        this.e.set(k < 1 ? (1 - k) * 3 : 0, spin, 0);
        this.q.setFromEuler(this.e);
        this.mtx.compose(this.v.set(x, y, z), this.q, this.s.set(1, 1, 1));
        kb.mesh.setMatrixAt(kb.count, this.mtx);
        const hex = what === 'item' ? tierColor(tier) : 0xffffff;
        this.c.setHex(hex);
        const t = kb.tint.array as Float32Array;
        t[kb.count * 3] = this.c.r;
        t[kb.count * 3 + 1] = this.c.g;
        t[kb.count * 3 + 2] = this.c.b;
        kb.count++;
      }
      if (what !== 'item' || tier < 1) continue;
      const action = this.loot?.get(ent);
      if (action?.label !== 'hidden') {
        const itemVis = this.itemPool.pop() ?? { id: 0, x: 0, y: 0, z: 0, tier: 0, what: 'item' as DropKind };
        itemVis.id = ent;
        itemVis.x = x;
        itemVis.y = y;
        itemVis.z = z;
        itemVis.tier = tier;
        itemVis.what = what;
        this.items.push(itemVis);
        itemVis.compact = action?.label === 'compact';
      }
      if (action?.beam === false) continue;
      const hex = tierColor(tier);
      const vis = dropTierVisual(tier);
      const rise = Math.min(1, age / DROP.arcSteps);
      if (vis.beamHeightScale > 0) {
        const bh = BEAM.height * vis.beamHeightScale * (0.3 + 0.7 * rise);
        const glowR = BEAM.glowRadius * vis.beamRadiusScale;
        const coreR = BEAM.coreRadius * vis.beamRadiusScale;
        const glowG = gain * vis.glowGain;
        const coreG = gain * vis.coreGain;
        if (tier >= 6) {
          const j = Math.sin(time * BEAM.jitterRate + seed * 40) * BEAM.splitOffset;
          this.beam(x + j, z, glowR, bh, 0xff2040, glowG * 0.7, 0, seed);
          this.beam(x - j, z + j * 0.5, glowR, bh, 0x2040ff, glowG * 0.7, 0, seed + 0.3);
          this.beam(x, z, coreR, bh * (0.9 + 0.1 * Math.sin(time * 31)), 0xffffff, coreG, 1, seed);
        } else {
          this.beam(x, z, glowR, bh, hex, glowG, 0, seed);
          if (coreG > 0) {
            this.beam(x, z, coreR, bh, hex, coreG, 1, seed);
          }
        }
      }
      const s = this.spec;
      const ringR = BEAM.ringRadius * vis.ringRadiusScale;
      s.x = x;
      s.y = 0.04;
      s.z = z;
      s.angle = seed * 6.28;
      s.sx = ringR;
      s.sz = ringR;
      s.shape = DECAL.polygon;
      s.color.setHex(hex);
      s.alpha = Math.min(1, rise * 1.5) * vis.ringAlpha;
      s.fill = 1;
      s.arc = Math.PI * 2;
      s.flash = 0;
      s.sides = TIER_RING_SIDES[Math.min(6, tier) - 1] ?? 0;
      s.inner = 0.07;
      s.gain = 2.2 * gain * vis.glowGain;
      s.stripes = 0;
      decals.push(s);
      if (vis.impactBurst && age >= DROP.arcSteps && age <= DROP.arcSteps + 24) {
        const u = (age - DROP.arcSteps) / 24;
        const ease = 1 - (1 - u) * (1 - u);
        const burstR = ringR * 2.8;
        s.x = x;
        s.y = 0.045;
        s.z = z;
        s.angle = 0;
        s.sx = burstR;
        s.sz = burstR;
        s.shape = DECAL.ring;
        s.color.setHex(hex);
        s.alpha = (1 - u) * vis.ringAlpha;
        s.fill = 0.12 + 0.86 * ease;
        s.arc = Math.PI * 2;
        s.flash = 0;
        s.sides = 0;
        s.inner = 0.09 * (1.6 - u);
        s.gain = 2.6 * gain * vis.glowGain;
        s.stripes = 0;
        decals.push(s);
      }
    }
    for (const kb of this.kinds.values()) {
      kb.mesh.count = kb.count;
      kb.mesh.visible = kb.count > 0;
      if (kb.count > 0) {
        kb.mesh.instanceMatrix.clearUpdateRanges();
        kb.mesh.instanceMatrix.addUpdateRange(0, kb.count * 16);
        kb.mesh.instanceMatrix.needsUpdate = true;
        kb.tint.clearUpdateRanges();
        kb.tint.addUpdateRange(0, kb.count * 3);
        kb.tint.needsUpdate = true;
      }
    }
    this.beams.count = this.nBeams;
    this.beams.visible = this.nBeams > 0;
    if (this.nBeams > 0) {
      this.beams.instanceMatrix.clearUpdateRanges();
      this.beams.instanceMatrix.addUpdateRange(0, this.nBeams * 16);
      this.beams.instanceMatrix.needsUpdate = true;
      this.beamColor.clearUpdateRanges();
      this.beamColor.addUpdateRange(0, this.nBeams * 4);
      this.beamColor.needsUpdate = true;
      this.beamParam.clearUpdateRanges();
      this.beamParam.addUpdateRange(0, this.nBeams * 4);
      this.beamParam.needsUpdate = true;
    }
  }

  get beamCount(): number {
    return this.nBeams;
  }

  dispose(): void {
    for (const k of this.kinds.values()) {
      k.mesh.geometry.dispose();
      (k.mesh.material as THREE.Material).dispose();
      k.mesh.dispose();
    }
    this.beams.geometry.dispose();
    (this.beams.material as THREE.Material).dispose();
    this.beams.dispose();
    this.group.removeFromParent();
  }
}
