/**
 * Use and age of a wall: run marks below its seam, broken panel edges, damp from the floor, strokes at the height
 * of crates, and pencil lines in white Zones. The wear table holds one row per tileset; shapes come from the
 * baked picture in `wearAtlas.ts`. Nothing moves.
 */
import { float, min, mix, positionWorld, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FloatNode, Vec2Node, Vec3Node } from '../../../../engine/fx';
import { HEX_R } from '../../../../sim/core';
import { getWearAtlas, WEAR_ATLAS_METRES } from '../harmony/wearAtlas';
import { RUST, type WallWear } from '../harmony/wearTable';

/** Heights of the pencil lines in metres, and half their width. */
const PENCIL = { at: [0.92, 1.42, 1.47], half: 0.005 } as const;

const paint = (hex: number): Vec3Node => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b) as unknown as Vec3Node;
};

export interface WallFinish {
  color: Vec3Node;
  rough: FloatNode;
}

/**
 * @param along metres along the wall and up
 * @param across 0 to 1 over one panel
 */
export function wearWall(bare: WallFinish, row: WallWear, along: Vec2Node, across: FloatNode): WallFinish {
  const y = positionWorld.y;
  const atlas = getWearAtlas();
  const near = texture(atlas, along.div(WEAR_ATLAS_METRES));
  const wide = texture(
    atlas,
    vec2(along.y, along.x)
      .div(WEAR_ATLAS_METRES * 3.1)
      .add(0.61),
  );
  let color = bare.color;
  let rough = bare.rough;
  const cover = (amount: FloatNode, tone: Vec3Node, shine?: number) => {
    color = mix(color, tone, amount) as Vec3Node;
    if (shine !== undefined) rough = mix(rough, float(shine), amount) as FloatNode;
  };

  if (row.damp > 0) {
    const top = near.a
      .mul(0.9)
      .add(wide.a.mul(0.9))
      .sub(0.55)
      .mul(0.9 + row.damp);
    const wet = smoothstep(-0.02, 0.05, top.sub(y));
    const rim = wet.mul(smoothstep(0.03, 0.09, top.sub(y)).oneMinus());
    cover(wet.mul(0.38).add(rim.mul(0.3)).mul(row.damp) as FloatNode, paint(row.dampColor), 0.6);
  }
  if (row.runs > 0) {
    const below = float(row.seam).sub(y).div(row.reach);
    const inside = smoothstep(0.0, 0.015, below).mul(smoothstep(0.9, 1, below).oneMinus());
    const marks = texture(atlas, vec2(along.x.div(WEAR_ATLAS_METRES * 0.8), below.clamp(0.004, 0.99))).r;
    // They come in groups: water finds the same gaps again and again.
    const group = smoothstep(0.38, 0.58, wide.a).mul(0.85).add(0.15);
    const amount = marks.mul(inside).mul(group).mul(row.runs) as FloatNode;
    const rusty = smoothstep(0.62 - row.rust * 0.3, 0.72 - row.rust * 0.3, wide.g).mul(row.rust > 0 ? 1 : 0);
    cover(amount, mix(paint(row.runColor), paint(RUST), rusty) as unknown as Vec3Node, 0.55);
  }
  if (row.scuffs > 0) {
    const band = smoothstep(0.1, 0.3, y).mul(smoothstep(0.75, 1.25, y).oneMinus());
    cover(
      near.b
        .mul(band)
        .mul(smoothstep(0.38, 0.6, wide.a))
        .mul(row.scuffs * 0.85) as FloatNode,
      paint(row.scuffColor),
    );
  }
  if (row.pencil > 0) {
    const lines = PENCIL.at.map((h) =>
      smoothstep(PENCIL.half, PENCIL.half * 2.2, y.sub(h).abs()).oneMinus(),
    ) as unknown as FloatNode[];
    // One upright line on every third panel or so.
    const upright = smoothstep(PENCIL.half, PENCIL.half * 2.2, across.sub(0.31).abs().mul(HEX_R))
      .oneMinus()
      .mul(smoothstep(0.5, 0.56, wide.g));
    const drawn = lines.reduce((a, b) => a.add(b) as FloatNode, upright as FloatNode);
    const kept = smoothstep(0.36, 0.52, wide.a).mul(near.a.add(0.4));
    cover(
      drawn
        .mul(kept)
        .mul(row.pencil * 0.7)
        .clamp(0, 1) as FloatNode,
      paint(0x3c3d42),
    );
  }
  if (row.chips > 0) {
    const edge = min(across, float(1).sub(across)).mul(HEX_R);
    const seam = y.sub(row.seam).abs();
    const joint = min(edge, seam);
    const reach = near.g.mul(0.075).mul(smoothstep(0.5, 0.64, wide.a.mul(0.6).add(near.a.mul(0.4))));
    const depth = reach.mul(0.4 + row.chips * 0.6).sub(joint);
    const hole = smoothstep(0, 0.01, depth);
    // Bare core with a dark lip.
    const lip = hole.mul(smoothstep(0.01, 0.024, depth).oneMinus());
    cover(
      hole.mul(0.3 + row.chips * 0.35) as FloatNode,
      paint(row.chipColor).mul(near.g.add(0.4)) as Vec3Node,
      0.96,
    );
    color = color.mul(lip.mul(0.5).oneMinus()) as Vec3Node;
  }
  return { color, rough };
}
