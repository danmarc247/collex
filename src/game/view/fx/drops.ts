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
import { TIER_COLORS } from '../../../sim/items/index';
import type { Tier } from '../../../sim/items/types';
import type { Sim } from '../../../sim/sim';
import { Drop, type DropKind, Position, Run } from '../../../sim/traits';
import { GeoBuilder, SURF } from '../actors/prop-geo';
import { DECAL, type DecalBatch, decalSpec } from './decals';
import { BEAM, DROP, FALLBACK_TIER_COLORS, TIER_RING_SIDES } from './fx-tuning';
import { type CameraBasis, eid, hash01, storeOf, viewTime } from './shared';
import { SHAPE, type SpriteBatch } from './sprites';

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
      // A fanned stack of scrip chits with a rubber band and a glowing serial strip.
      b.cbox(0.2, 0.012, 0.11, 0.004, 0xc8a050, 0, { p: [0, 0, 0], r: [0, 0.3, 0] });
      b.cbox(0.2, 0.012, 0.11, 0.004, 0xd8b060, 0, { p: [0.02, 0.014, 0.01], r: [0, -0.2, 0] });
      b.cbox(0.2, 0.012, 0.11, 0.004, 0xc8a050, 0, { p: [-0.01, 0.028, -0.01], r: [0, 0.7, 0] });
      b.box(0.022, 0.044, 0.118, 0x6a1a14, 0, { p: [-0.01, 0.016, -0.01], r: [0, 0.7, 0] }, SURF.rubber);
      b.box(0.08, 0.004, 0.02, 0xffb347, 2.4, { p: [0.03, 0.036, 0], r: [0, 0.7, 0] }, SURF.flicker);
      break;
    case 'stim':
      // Auto-injector: crimson body, steel caps, glass window with a glowing dose.
      b.cyl(0.042, 0.042, 0.16, 10, 0x7a0a20, 0, { r: [0, 0, Math.PI / 2] });
      b.cyl(0.045, 0.045, 0.03, 10, 0x9aa0a8, 0, { p: [0.08, 0, 0], r: [0, 0, Math.PI / 2] }, SURF.metal);
      b.cyl(0.02, 0.03, 0.04, 8, 0x9aa0a8, 0, { p: [-0.1, 0, 0], r: [0, 0, Math.PI / 2] }, SURF.metal);
      b.cyl(0.044, 0.044, 0.05, 10, 0xff2e88, 1.8, { p: [-0.01, 0, 0], r: [0, 0, Math.PI / 2] }, SURF.lens);
      break;
    case 'tape':
      b.torus(0.07, 0.032, 12, 0x9a9ea4, 0, { r: [Math.PI / 2, 0, 0] }, SURF.rubber, Math.PI * 2, 6);
      b.cyl(0.04, 0.04, 0.06, 10, 0x5a4a30, 0, {}, SURF.rubber);
      b.torus(0.07, 0.008, 12, 0x18e0d0, 2.2, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] }, SURF.flicker);
      b.box(0.08, 0.003, 0.04, 0x9a9ea4, 0, { p: [0.09, -0.02, 0.0], r: [0, 0, -0.4] }, SURF.rubber);
      break;
    case 'redaction':
      b.cbox(0.34, 0.05, 0.09, 0.01, 0x050505, 0);
      b.box(0.35, 0.006, 0.095, 0xf2f6ff, 1.4, { p: [0, 0.027, 0] }, SURF.flicker);
      b.box(0.06, 0.008, 0.096, 0xd1123f, 0.8, { p: [0.12, 0.028, 0] });
      break;
    default:
      // Black prop crate: chamfered, taped in its tier colour, a stencil plate and a status lamp.
      b.cbox(0.34, 0.24, 0.28, 0.02, 0x0c0c0d, 0);
      b.box(0.352, 0.246, 0.06, 0xffffff, 1.2, { p: [0, 0, 0] }, SURF.tint);
      b.box(0.06, 0.246, 0.292, 0xffffff, 1.2, { p: [0, 0, 0] }, SURF.tint);
      b.box(0.12, 0.06, 0.004, 0xb8b0a0, 0, { p: [0.08, 0.02, 0.141] });
      b.box(0.09, 0.012, 0.005, 0x101010, 0, { p: [0.08, 0.03, 0.143] });
      b.box(0.06, 0.012, 0.005, 0x101010, 0, { p: [0.065, 0.008, 0.143] });
      b.cyl(0.018, 0.018, 0.012, 8, 0xffffff, 3, { p: [-0.11, 0.126, -0.09] }, SURF.tint);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          b.cbox(0.04, 0.25, 0.04, 0.008, 0x2a2e34, 0, { p: [sx * 0.155, 0, sz * 0.125] }, SURF.metal);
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
  id: number;
  x: number;
  y: number;
  z: number;
  tier: number;
  what: DropKind;
}

export class Drops {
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
    private material: (tinted: THREE.InstancedBufferAttribute) => THREE.Material,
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
  update(
    sim: Sim,
    alpha: number,
    time: number,
    decals: DecalBatch,
    sprites: SpriteBatch | null = null,
    cam: CameraBasis | null = null,
  ): void {
    const w = sim.world;
    const pos = storeOf(w, Position);
    const dr = storeOf(w, Drop);
    const run = w.get(Run);
    const compliance = run ? run.compliance : 0;
    const gain = BEAM.base + (compliance / 100) * BEAM.complianceGain;
    for (const k of this.kinds.values()) k.count = 0;
    this.nBeams = 0;
    for (const d of this.items) this.itemPool.push(d);
    this.items.length = 0;
    const ents = w.query(Drop, Position);
    this.count = ents.length;
    for (let n = 0; n < ents.length; n++) {
      const ent = ents[n] as unknown as number;
      const id = eid(ent);
      const what = (dr.what[id] ?? 'scrip') as DropKind;
      const tier = (dr.tier[id] ?? 0) as number;
      const age = (dr.age[id] ?? 0) + alpha;
      const seed = hash01(ent);
      let x = pos.x[id] ?? 0;
      let z = pos.z[id] ?? 0;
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
      const hex = tierColor(tier);
      const rise = Math.min(1, age / DROP.arcSteps);
      const bh = BEAM.height * (0.3 + 0.7 * rise);
      if (tier >= 6) {
        const j = Math.sin(time * BEAM.jitterRate + seed * 40) * BEAM.splitOffset;
        this.beam(x + j, z, BEAM.glowRadius, bh, 0xff2040, gain * 0.7, 0, seed);
        this.beam(x - j, z + j * 0.5, BEAM.glowRadius, bh, 0x2040ff, gain * 0.7, 0, seed + 0.3);
        this.beam(
          x,
          z,
          BEAM.coreRadius,
          bh * (0.9 + 0.1 * Math.sin(time * 31)),
          0xffffff,
          gain * 1.6,
          1,
          seed,
        );
      } else {
        this.beam(x, z, BEAM.glowRadius, bh, hex, gain, 0, seed);
        this.beam(x, z, BEAM.coreRadius, bh, hex, gain * 1.5, 1, seed);
      }
      const s = this.spec;
      s.x = x;
      s.y = 0.04;
      s.z = z;
      s.angle = seed * 6.28;
      s.sx = BEAM.ringRadius;
      s.sz = BEAM.ringRadius;
      s.shape = DECAL.polygon;
      s.color.setHex(hex);
      s.alpha = Math.min(1, rise * 1.5);
      s.fill = 1;
      s.arc = Math.PI * 2;
      s.flash = 0;
      s.sides = TIER_RING_SIDES[Math.min(6, tier) - 1] ?? 0;
      s.inner = 0.07;
      s.gain = 2.2 * gain;
      s.stripes = 0;
      decals.push(s);
      // Floating icon: a small ring with a hot dot inside, bobbing over the box.
      if (sprites && cam) {
        this.c.setHex(hex);
        const iy = BEAM.iconHeight + Math.sin(time * 2.4 + seed * 6.28) * 0.06;
        const r = this.c.r;
        const g = this.c.g;
        const bl = this.c.b;
        const al = Math.min(1, rise * 1.5);
        sprites.billboard(cam, x, iy, z, BEAM.iconSize, 0, r, g, bl, al, SHAPE.ring, seed, 2.4);
        sprites.billboard(cam, x, iy, z, BEAM.iconSize * 0.35, 0, r, g, bl, al, SHAPE.dot, seed, 3);
      }
      const vis = this.itemPool.pop() ?? { id: 0, x: 0, y: 0, z: 0, tier: 0, what: 'item' as DropKind };
      vis.id = ent;
      vis.x = x;
      vis.y = y;
      vis.z = z;
      vis.tier = tier;
      vis.what = what;
      this.items.push(vis);
    }
    for (const kb of this.kinds.values()) {
      kb.mesh.count = kb.count;
      kb.mesh.visible = kb.count > 0;
      if (kb.count > 0) {
        kb.mesh.instanceMatrix.needsUpdate = true;
        kb.tint.needsUpdate = true;
      }
    }
    this.beams.count = this.nBeams;
    this.beams.visible = this.nBeams > 0;
    if (this.nBeams > 0) {
      this.beams.instanceMatrix.needsUpdate = true;
      this.beamColor.needsUpdate = true;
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
