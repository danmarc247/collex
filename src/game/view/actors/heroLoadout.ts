/** Shared field and turntable equipment. All parts are authored once in K-04's bind space. */
import * as THREE from 'three/webgpu';
import { type ItemSlot, TIER_COLORS, type Tier } from '../../../sim/items';
import type { ChassisProfileId } from '../../../sim/systems';
import { millUV } from './alloy';
import { castModel } from './foundry';
import { rigid, SkinBuilder } from './hero-geo';
import type { HeroBoneName, HeroSkeleton } from './hero-rig';
import { HERO_BODY } from './tuning';

const slots = ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
type Slot = (typeof slots)[number];
type Equipment = Partial<Record<ItemSlot, { readonly tier: Tier } | null>>;
type Part = Slot | ChassisProfileId;

const yAxis = new THREE.Vector3(0, 1, 0);

export function createHeroLoadout(hero?: HeroSkeleton) {
  const b = new SkinBuilder();
  const ranges = new Map<Part, { start: number; end: number }>();
  function part(id: Part, build: () => void) {
    const start = b.triangles * 3;
    build();
    ranges.set(id, { start, end: b.triangles * 3 });
  }
  function add(bone: HeroBoneName, g: THREE.BufferGeometry) {
    b.add(g, rigid(hero?.i(bone) ?? 0));
  }
  const point = (bone: HeroBoneName, fallback: THREE.Vector3) =>
    hero?.bind[hero.i(bone)]?.clone() ?? fallback;
  const helmet = hero
    ? point('head', new THREE.Vector3()).add(new THREE.Vector3(...HERO_BODY.helmet))
    : new THREE.Vector3(0, 1.59, 0);
  const mount = (bone: HeroBoneName, name: string, x: number, y: number, z: number, tilt = 0) => {
    add(bone, castModel(name).rotateZ(tilt).translate(x, y, z));
  };
  part('vanguard_breacher', () =>
    mount('chest', 'breacher', hero ? 0.229 : -0.232, 1.392, 0, hero ? -0.17 : 0.17),
  );
  part('arc_technician', () => {
    for (const sign of [-1, 1]) mount('chest', 'capacitor', sign * 0.138, 1.395, -0.161, -sign * 0.17);
  });
  part('optic_marksman', () => {
    mount('head', 'rangefinder', 0.168, helmet.y + 0.016, helmet.z + 0.058);
    mount('chest', 'antenna', -0.185, 1.48, -0.105, 0.22);
  });
  part('head', () => mount('head', 'head', helmet.x, helmet.y, helmet.z));
  part('chest', () => mount('chest', 'chest', 0, 0, 0));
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
        castModel('gloves').applyQuaternion(rot).translate(center.x, center.y, center.z),
      );
    }
  });
  part('boots', () => {
    for (const side of ['l', 'r'] as const) {
      const shin = point(`lowerleg${side}`, new THREE.Vector3(side === 'l' ? 0.1 : -0.1, 0.48, 0));
      mount(`lowerleg${side}`, 'boots', shin.x, shin.y - 0.158, shin.z);
    }
  });
  part('lanyard', () => mount('spine', 'lanyard', 0.065, 1.093, 0.16));
  const geometry = b.build();
  millUV(geometry);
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
