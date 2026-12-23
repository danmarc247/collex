/** Shared field and turntable equipment. All parts are authored once in K-04's bind space. */
import * as THREE from 'three/webgpu';
import { type ItemSlot, TIER_COLORS, type Tier } from '../../../sim/items';
import type { ChassisProfileId } from '../../../sim/systems/chassisProfiles';
import { rigid, SkinBuilder } from './hero-geo';
import type { HeroBoneName, HeroSkeleton } from './hero-rig';
import { HERO_BODY } from './tuning';

const slots = ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
type Slot = (typeof slots)[number];
type Equipment = Partial<Record<ItemSlot, { readonly tier: Tier } | null>>;
type Part = Slot | ChassisProfileId;
const steel = 0x526277;
const ceramic = 0xd7e1ea;
const accent = 0xffffff;
const yAxis = new THREE.Vector3(0, 1, 0);

export function createHeroLoadout(hero?: HeroSkeleton) {
  const b = new SkinBuilder();
  const ranges = new Map<Part, { start: number; end: number }>();
  function part(id: Part, build: () => void) {
    const start = b.triangles * 3;
    build();
    ranges.set(id, { start, end: b.triangles * 3 });
  }
  function add(bone: HeroBoneName, g: THREE.BufferGeometry, color: number, glow = 0) {
    b.add(g, { color, rough: 0.36, metal: 0.32, glow }, rigid(hero?.i(bone) ?? 0));
  }
  function box(
    bone: HeroBoneName,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    glow = 0,
  ) {
    add(bone, new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z), color, glow);
  }
  const point = (bone: HeroBoneName, fallback: THREE.Vector3) =>
    hero?.bind[hero.i(bone)]?.clone() ?? fallback;
  const helmet = hero
    ? point('head', new THREE.Vector3()).add(new THREE.Vector3(...HERO_BODY.helmet))
    : new THREE.Vector3(0, 1.59, 0);
  // One broad asymmetric guard, two raised capacitors, or a slim sight and aerial.
  part('vanguard_breacher', () => {
    box('chest', steel, 0.245, 1.42, 0, 0.16, 0.14, 0.21, -0.36);
    box('chest', 0xe32140, 0.26, 1.46, 0, 0.17, 0.085, 0.226, -0.36, 0.24);
    box('chest', ceramic, 0.28, 1.46, 0, 0.024, 0.108, 0.23, -0.36);
  });
  part('arc_technician', () => {
    for (const sign of [-1, 1]) {
      const cell = (y: number, r: number, h: number, c: number, glow: number) =>
        add(
          'chest',
          new THREE.CylinderGeometry(r, r, h, 8)
            .rotateZ(-sign * 0.18)
            .translate(sign * (0.15 + (y - 1.42) * 0.18), y, -0.156),
          c,
          glow,
        );
      cell(1.37, 0.055, 0.27, steel, 0);
      cell(1.486, 0.059, 0.04, 0x1de6de, 0.8);
      cell(1.52, 0.038, 0.034, 0x78ffff, 0.5);
    }
  });
  part('optic_marksman', () => {
    box('head', steel, 0.159, helmet.y, helmet.z + 0.05, 0.072, 0.076, 0.194);
    box('head', 0xffac32, 0.159, helmet.y, helmet.z + 0.14, 0.075, 0.079, 0.034, 0, 0.8);
    box('chest', steel, -0.185, 1.48, -0.105, 0.022, 0.35, 0.03, 0.22);
    box('chest', 0xffb347, -0.222, 1.65, -0.105, 0.04, 0.065, 0.04, 0.22, 0.8);
  });
  part('head', () => {
    const r = hero ? 0.147 : 0.161;
    add(
      'head',
      new THREE.SphereGeometry(r, 12, 4, 0, Math.PI * 2, 0, 1.06).translate(helmet.x, helmet.y, helmet.z),
      accent,
      0.15,
    );
    box('head', steel, 0, helmet.y + r, helmet.z, 0.054, 0.028, 0.152);
  });
  part('chest', () => {
    for (const sign of [-1, 1]) {
      box('chest', accent, sign * 0.083, 1.302, 0.148, 0.157, 0.177, 0.045, sign * 0.11, 0.14);
      box('chest', steel, sign * 0.089, 1.315, 0.171, 0.112, 0.077, 0.018, sign * 0.11);
      box('chest', accent, sign * 0.09, 1.34, -0.133, 0.126, 0.187, 0.044, sign * 0.1, 0.14);
    }
  });
  part('gloves', () => {
    for (const side of ['l', 'r'] as const) {
      const left = side === 'l';
      const wrist = point(`wrist${side}`, new THREE.Vector3(left ? 0.27 : -0.27, 0.818, left ? 0.05 : 0.173));
      const elbow = point(
        `lowerarm${side}`,
        new THREE.Vector3(left ? 0.25 : -0.25, 1.05, left ? 0.03 : 0.075),
      );
      const axis = elbow.sub(wrist).normalize();
      const rot = new THREE.Quaternion().setFromUnitVectors(yAxis, axis);
      const center = wrist.addScaledVector(axis, 0.06);
      add(
        `lowerarm${side}`,
        new THREE.CylinderGeometry(0.062, 0.05, 0.117, 8)
          .applyQuaternion(rot)
          .translate(center.x, center.y, center.z),
        accent,
        0.15,
      );
    }
  });
  part('boots', () => {
    for (const side of ['l', 'r'] as const) {
      const shin = point(`lowerleg${side}`, new THREE.Vector3(side === 'l' ? 0.1 : -0.1, 0.48, 0));
      box(`lowerleg${side}`, accent, shin.x, shin.y - 0.158, shin.z + 0.053, 0.105, 0.208, 0.052, 0, 0.12);
      box(`lowerleg${side}`, steel, shin.x, shin.y - 0.12, shin.z + 0.08, 0.073, 0.047, 0.012);
    }
  });
  part('lanyard', () => box('spine', accent, 0.064, 1.105, 0.139, 0.052, 0.082, 0.018, -0.17, 0.25));
  const geometry = b.build();
  const buffer = geometry.getIndex();
  if (!buffer) throw new Error('Missing K-04 equipment index');
  const index = buffer;
  const source = index.array.slice();
  const colors = geometry.getAttribute('color');
  const tint = new THREE.Color();
  const tiers = new Uint8Array(slots.length);
  let profile: ChassisProfileId | undefined;
  function show(id: Part, offset: number, tier?: Tier) {
    const range = ranges.get(id);
    if (!range) throw new Error(`Missing equipment part ${id}`);
    const { start, end } = range;
    index.array.set(source.subarray(start, end), offset);
    if (tier) {
      tint.setHex(TIER_COLORS[tier]);
      for (let i = start; i < end; i++) {
        const v = source[i] as number;
        if (tintVertices[v]) colors.setXYZ(v, tint.r, tint.g, tint.b);
      }
    }
    return offset + end - start;
  }
  const tintVertices = Uint8Array.from({ length: colors.count }, (_, i) =>
    Number(colors.getX(i) === 1 && colors.getY(i) === 1 && colors.getZ(i) === 1),
  );
  function sync(next: ChassisProfileId, equipped?: Equipment | null) {
    let changed = profile !== next;
    for (let i = 0; i < slots.length; i++) {
      const tier = equipped?.[slots[i] as Slot]?.tier ?? 0;
      if (tiers[i] !== tier) {
        tiers[i] = tier;
        changed = true;
      }
    }
    if (!changed) return false;
    profile = next;
    let offset = show(next, 0);
    for (let i = 0; i < slots.length; i++) {
      const tier = tiers[i] as Tier | 0;
      if (tier) offset = show(slots[i] as Slot, offset, tier);
    }
    geometry.setDrawRange(0, offset);
    index.needsUpdate = true;
    colors.needsUpdate = true;
    return true;
  }
  sync('vanguard_breacher');
  return { geometry, sync, dispose: () => geometry.dispose() };
}
