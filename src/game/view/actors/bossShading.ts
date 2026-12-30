/**
 * The surface of the bosses. Their textures are nearly black and were mirror-like metal, so in a dark
 * zone they vanished: the body gets the lighter, duller plates of the normal enemies, and a light
 * along its outline sets it apart from a wall behind it. All of it is part of the material: no lamp.
 */
import {
  attribute,
  clamp,
  color,
  dot,
  float,
  materialColor,
  materialEmissive,
  max,
  mix,
  modelPosition,
  normalView,
  normalWorld,
  positionGeometry,
  positionViewDirection,
  positionWorld,
  pow,
  userData,
} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { ailmentFlags, ailmentSurface } from './ailmentSurface';
import type { BossModelSpec } from './bossSpecs';
import { hitLight, hitSurface } from './hitTone';
import { press } from './patina';

type F = Node<'float'>;
type V = Node<'vec3'>;

export const BOSS_SHADING = {
  /** The body on dark floors; the numbers sit between the light and the dark plates of the enemies. */
  body: { metalness: 0.15, roughness: 0.55, lift: 0.07, fill: 0.02 },
  /** Colours at least this bright are not lifted. */
  liftUpTo: 0.2,
  /** What a hit adds on dark floors: to the outline, and to the whole surface. */
  hitEdge: 1.6,
  hitBody: 0.07,
} as const;

/** Light along the outline. `tint`: the boss's accent colour, `gain`: brightness at the very edge. */
function edgeLight(tint: number, gain: F): V {
  const turnedAway = float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)) as F;
  // As from a lamp above and behind it: strong on shoulders and head, weak below.
  const fromAbove = normalWorld.y.mul(0.35).add(0.65) as F;
  const pale = mix(color(tint), color(0xffffff), 0.35) as unknown as V;
  return pale.mul(pow(turnedAway, 3.4).mul(fromAbove).mul(gain)) as unknown as V;
}

/**
 * Gives a material read from a boss file its look. The meshes that use it carry `userData.flash`,
 * 0 to 1, the light of a hit, and `userData.ailments`, the sum of the active ailment flags.
 */
export function shadeBoss(
  material: THREE.MeshStandardNodeMaterial,
  spec: BossModelSpec,
  painted = false,
): void {
  const look = BOSS_SHADING;
  const flash = userData('flash', 'float') as unknown as F;
  const struck = edgeLight(spec.accentColor, float(look.hitEdge) as F).add(look.hitBody) as unknown as V;
  let light = materialEmissive.add(edgeLight(spec.accentColor, float(spec.edge) as F));
  light = light.add(hitLight(struck, flash));
  // Patterns of a figure of 1.8 m, stretched to the height of the boss and carried along with it.
  const size = spec.targetHeight / 1.8;
  const from = positionWorld.sub(modelPosition).div(size) as unknown as V;
  const sum = userData('ailments', 'float') as unknown as F;
  const around = from.x.add(from.z.mul(0.7)) as F;
  const ailing = ailmentSurface(ailmentFlags(sum), around, positionWorld.y.div(size) as F);
  light = light.add(ailing.light);
  const own = painted ? attribute<'vec3'>('color', 'vec3') : (materialColor as unknown as V);
  let body = own;
  const glows = material.emissive.getHex() !== 0;
  if (!glows && spec.floor === 'dark') {
    const dark = clamp(float(1).sub(max(own.x, own.y, own.z).div(look.liftUpTo)), 0, 1);
    material.metalness = look.body.metalness;
    material.roughness = look.body.roughness;
    body = own.add(dark.mul(look.body.lift)) as unknown as V;
    light = light.add(dark.mul(look.body.fill));
  }
  const wear = glows ? null : press(material, positionGeometry, 1.3);
  if (wear) body = wear.apply(body, 0.48);
  material.colorNode = hitSurface(ailing.tint(body), flash, 0);
  material.emissiveNode = light;
}
