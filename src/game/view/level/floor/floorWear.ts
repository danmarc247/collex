/**
 * Use and age of a floor: chipped joints, stains, rust from the joints, worn paths, dirt along the walls, scuffs
 * and pencil lines. The wear table says how much of each a Zone has. Nothing moves, and no noise is computed per
 * pixel: shapes come from one baked picture (`wearAtlas.ts`), places from the baked plan (`wearMask.ts`).
 */
import { float, max, mix, positionWorld, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FloatNode, HexSample, Vec3Node } from '../../../../engine/fx';
import { HEX_W } from '../../../../sim/core';
import { getWearAtlas, WEAR_ATLAS_METRES } from '../harmony/wearAtlas';
import { type FloorWear, RUST } from '../harmony/wearTable';
import type { WearMask } from './wearMask';

/** Metres between two setting-out lines, and half their width. */
const PENCIL = { every: 4.8, half: 0.008 } as const;

const paint = (hex: number): Vec3Node => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b) as unknown as Vec3Node;
};

export interface FloorFinish {
  albedo: Vec3Node;
  rough: FloatNode;
}

/** @param grain brightness of the scan round 1; it breaks up every soft edge. */
export function wearFloor(
  bare: FloorFinish,
  row: FloorWear,
  hex: HexSample,
  grain: FloatNode,
  mask: WearMask | undefined,
): FloorFinish {
  const p = positionWorld.xz;
  const atlas = getWearAtlas();
  const near = texture(atlas, p.div(WEAR_ATLAS_METRES));
  // The same picture, larger and shifted: no two stains or chips meet again within a room.
  const wide = texture(
    atlas,
    vec2(p.y, p.x)
      .div(WEAR_ATLAS_METRES * 3.7)
      .add(0.37),
  );
  const plan = mask ? texture(mask.texture, p.div(vec2(mask.worldW, mask.worldH))) : null;
  const rough = grain.sub(1).clamp(-0.6, 0.6);
  const path = (plan ? plan.r : float(0)).add(rough.mul(0.22)).clamp(0, 1);
  const foot = (plan ? plan.g : float(0)).add(rough.mul(0.3)).clamp(0, 1);
  /** Metres to the joint. */
  const joint = float(0.5).sub(hex.distance).mul(HEX_W);

  let albedo = bare.albedo;
  let finish = bare.rough;
  const cover = (amount: FloatNode, hexColor: number, shine?: number) => {
    albedo = mix(albedo, paint(hexColor).mul(grain.mul(0.5).add(0.5)), amount) as Vec3Node;
    if (shine !== undefined) finish = mix(finish, float(shine), amount) as FloatNode;
  };

  if (row.path > 0) {
    const worn = smoothstep(0.25, 0.75, path) as unknown as FloatNode;
    cover(worn.mul(row.path * 0.5) as FloatNode, row.pathColor);
    finish = finish.mul(worn.mul(row.path * -0.22).add(1)) as FloatNode;
  }
  if (row.stains > 0) {
    const field = near.a.mul(0.45).add(wide.a.mul(0.55));
    const level = 0.66 - row.stains * 0.13;
    const inside = smoothstep(level, level + 0.012, field);
    const rim = inside.mul(smoothstep(level + 0.012, level + 0.045, field).oneMinus());
    cover(inside.mul(0.3).add(rim.mul(0.4)).mul(row.stains) as FloatNode, row.stainColor, 0.62);
  }
  if (row.dirt > 0) cover(smoothstep(0.3, 0.95, foot).mul(row.dirt * 0.62) as FloatNode, row.dirtColor, 0.95);
  if (row.rust > 0) {
    const creep = smoothstep(0.0, 0.2, joint).oneMinus().mul(0.55).add(near.a.sub(0.5)).add(wide.a.sub(0.5));
    cover(smoothstep(0.52, 0.72, creep).mul(row.rust * 0.75) as FloatNode, RUST, 0.93);
  }
  if (row.scuffs > 0) {
    const busy = smoothstep(0.42, 0.62, wide.a).mul(0.7).add(path.mul(0.3)).add(0.15);
    cover(
      near.b
        .mul(busy)
        .mul(row.scuffs * 0.8)
        .clamp(0, 1) as FloatNode,
      row.scuffColor,
    );
  }
  if (row.pencil > 0) {
    // Lines two by two, in three directions of the grid, broken where the lead left the ground.
    const line = (a: FloatNode, shift: number) => {
      const at = a.add(shift).div(PENCIL.every).fract().sub(0.5).abs().mul(PENCIL.every);
      const first = smoothstep(PENCIL.half, PENCIL.half * 2.2, at).oneMinus();
      return first.add(
        smoothstep(PENCIL.half, PENCIL.half * 2.2, at.sub(0.09).abs())
          .oneMinus()
          .mul(0.6),
      );
    };
    const x = p.x as unknown as FloatNode;
    const lean = p.x.mul(0.5).add(p.y.mul(0.866)) as unknown as FloatNode;
    const drawn = max(line(x, 0.7), line(lean, 2.1)).mul(smoothstep(0.4, 0.6, wide.a));
    cover(drawn.mul(row.pencil).mul(near.a.add(0.4)).clamp(0, 1) as FloatNode, 0x3c3d42);
  }
  if (row.chips > 0) {
    // Only within 9 cm of a joint, and only at some of them.
    const reach = near.g.mul(0.13).mul(smoothstep(0.38, 0.62, wide.g.mul(0.5).add(wide.a.mul(0.5))));
    const hole = smoothstep(0.0, 0.012, reach.mul(0.5 + row.chips * 0.5).sub(joint));
    cover(hole.mul(0.35 + row.chips * 0.5) as FloatNode, row.chipColor, 0.96);
  }
  return { albedo, rough: finish };
}
