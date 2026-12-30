/**
 * Concrete far from any lamp. Light and shade come from the direction of the key light alone, so no lamp of a room
 * reaches the towers. They rise out of the black, and end in black where they would hide the ground.
 */
import {
  attribute,
  float,
  floor,
  fract,
  int,
  min,
  mix,
  normalLocal,
  positionLocal,
  smoothstep,
  step,
  texture,
  uniformArray,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import { type FloatNode, hash12, type Vec3Node } from '../../../../engine/fx';
import { measureMeanColor } from '../../../../engine/materials';
import type { ZonePalette } from '../harmony/zonePalettes';
import { KEY_LIGHT } from '../tuning';
import type { LevelUniforms } from '../uniforms';

/** Most towers in one level: the size of the array in the shader. */
export const MOST_TOWERS = 160;

const LOOK = {
  /** Metres above the floor between which a tower comes out of the black. */
  rise: [3.1, 4.3],
  /** Share of the visible height that fades at the top, where a tower is cut. */
  fade: 0.4,
  /** Metres from the player between which towers go back into the black. */
  far: [13, 32],
  /** Light of the sky in the shade, and of the dark side that looks at the camera of a new Zone. */
  shade: 0.1,
  /** Cast panels in metres, how much they differ, and the dark joint between them. */
  panel: { wide: 0.92, high: 0.46, differ: 0.7, joint: 0.022 },
  /** Small windows in metres, the share that is lit, and their strength. They show how large a tower is. */
  window: { wide: 0.46, high: 0.115, lit: 0.012, light: 0.55 },
  side: { x: 0.92, z: 0.38, light: 0.34 },
} as const;

export interface TowerMaterial {
  readonly material: THREE.MeshBasicNodeMaterial;
  /** Height at which each tower ends, in metres. */
  readonly cuts: number[];
}

export function createTowerMaterial(
  palette: ZonePalette,
  strength: number,
  u: Pick<LevelUniforms, 'focus'>,
  maps?: Pick<SurfaceMaps, 'color' | 'tile'>,
): TowerMaterial {
  const cuts = new Array<number>(MOST_TOWERS).fill(100);
  const heights = uniformArray<'float'>(cuts, 'float');
  const cut = heights.element(int(attribute('aTower', 'float'))) as unknown as FloatNode;
  const y = min(positionLocal.y, cut);

  const from = new THREE.Vector3(KEY_LIGHT.from.x, KEY_LIGHT.from.y, KEY_LIGHT.from.z).normalize();
  const paint = attribute('color', 'vec3');
  const [ink, base, metal, light] = [palette.ink, palette.base, palette.metal, palette.light].map((hex) => {
    const c = new THREE.Color(hex);
    return vec3(c.r, c.g, c.b);
  }) as unknown as [Vec3Node, Vec3Node, Vec3Node, Vec3Node];
  const concrete = mix(ink, mix(base, metal, 0.35), paint.r);
  const facing = normalLocal.dot(vec3(from.x, from.y, from.z)).max(0);
  const { side } = LOOK;
  const flank = normalLocal
    .dot(vec3(side.x, 0, side.z))
    .max(0)
    .mul(side.light);
  let grain: FloatNode = float(1);
  if (maps) {
    const mean = measureMeanColor(maps.color);
    grain = texture(maps.color, uv().div(maps.tile * 1.6))
      .g.div(mean.g)
      .mul(0.75)
      .add(0.25);
  }

  // Panels and windows lie on the upright sides only. Still, exact, and the same on every level of the picture.
  const upright = normalLocal.y.abs().oneMinus();
  const cell = (wide: number, high: number) => uv().div(vec2(wide, high));
  const { panel, window } = LOOK;
  const p = cell(panel.wide, panel.high);
  const value = hash12(floor(p)).sub(0.5).mul(panel.differ).add(1);
  const inside = fract(p).mul(vec2(panel.wide, panel.high));
  const joint = step(panel.joint, min(inside.x, inside.y)).mul(0.55).add(0.45);
  const cast = mix(float(1), value.mul(joint), upright);
  const w = cell(window.wide, window.high);
  const glass = step(0.12, fract(w.x)).mul(step(0.45, fract(w.y)));
  const lamp = step(1 - window.lit, hash12(floor(w).add(17)))
    .mul(glass)
    .mul(upright)
    .mul(window.light);

  const height = varying(y);
  const end = varying(cut);
  const rise = smoothstep(LOOK.rise[0], LOOK.rise[1], height);
  const span = end.sub(LOOK.rise[0]).mul(LOOK.fade).clamp(0.4, 4);
  const top = smoothstep(0, 1, end.sub(height).div(span));
  const near = smoothstep(LOOK.far[0], LOOK.far[1], positionLocal.xz.sub(u.focus.xz).length()).oneMinus();
  const seen = rise.mul(top).mul(varying(near));

  const lit = concrete.mul(facing.add(flank).add(LOOK.shade)).mul(grain).mul(cast).mul(strength);
  const material = new THREE.MeshBasicNodeMaterial();
  material.name = 'towers';
  material.userData.cuts = cuts;
  material.fog = false;
  material.positionNode = vec3(positionLocal.x, y, positionLocal.z);
  material.colorNode = vec4(mix(lit, light.mul(1.2), paint.g.max(lamp)).mul(seen), 1);
  return { material, cuts };
}
