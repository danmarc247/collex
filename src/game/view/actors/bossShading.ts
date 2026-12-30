/**
 * The surface of the bosses: the one of the minor enemies (./pieceSurface.ts), so that both belong to one
 * family, plus what only a boss has: a faint light in its own colour along the outline, slower flashes of a
 * hit, and the glow while it is immune. All of it is part of the material: no lamp.
 */
import {
  attribute,
  clamp,
  color,
  dot,
  float,
  materialEmissive,
  materialReference,
  mix,
  modelPosition,
  normalView,
  normalWorld,
  positionViewDirection,
  positionWorld,
  pow,
  smoothstep,
  userData,
  vec3,
} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { inked } from '../ink/hatch';
import { ailmentFlags, ailmentSurface } from './ailmentSurface';
import type { BossModelSpec } from './bossSpecs';
import { hitLight, hitSurface } from './hitTone';
import { PIECE_LOOK, pieceSurface } from './pieceSurface';

type F = Node<'float'>;
type V = Node<'vec3'>;

export const BOSS_SHADING = {
  /** Light along the outline at rest: its strength, and its colour, the cold lamp of the Zone palettes. */
  rest: 0.6,
  arc: 0xdce8f5,
  /** What a hit adds on dark floors: to the outline, and to the whole surface. */
  hitEdge: 1.6,
  hitBody: 0.07,
} as const;

/** How far a place faces away from the viewer: 0 in the middle of a shape, 1 at its outline. */
const outline = (): F =>
  pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)) as F, 3.4) as unknown as F;

/** At rest: one cold arc of light over head and shoulders. It is the same for all, so grey plates stay grey. */
const coldArc = (gain: number): V =>
  color(BOSS_SHADING.arc).mul(
    outline()
      .mul(smoothstep(-0.35, 0.85, normalWorld.y))
      .mul(gain),
  ) as unknown as V;

/** A hit: the whole outline in the boss's accent colour. */
function struckEdge(tint: number, gain: number): V {
  const fromAbove = normalWorld.y.mul(0.35).add(0.65) as F;
  const pale = mix(color(tint), color(0xffffff), 0.35) as unknown as V;
  return pale.mul(outline().mul(fromAbove).mul(gain)) as unknown as V;
}

/**
 * Gives a material read from a boss file its look. `painted`: the shell, whose corners carry colour and
 * finish; otherwise the lamp. The meshes that use it carry `userData.flash`, 0 to 1, the light of a hit, and
 * `userData.ailments`, the sum of the active ailment flags.
 */
export function shadeBoss(
  material: THREE.MeshStandardNodeMaterial,
  spec: BossModelSpec,
  painted = false,
): void {
  const look = BOSS_SHADING;
  const flash = userData('flash', 'float') as unknown as F;
  const struck = struckEdge(spec.accentColor, look.hitEdge).add(look.hitBody) as unknown as V;
  // Patterns of a figure of 1.8 m, stretched to the height of the boss and carried along with it.
  const size = spec.targetHeight / 1.8;
  const from = positionWorld.sub(modelPosition).div(size) as unknown as V;
  const sum = userData('ailments', 'float') as unknown as F;
  const around = from.x.add(from.z.mul(0.7)) as F;
  const ailing = ailmentSurface(ailmentFlags(sum), around, positionWorld.y.div(size) as F);
  let light = coldArc(look.rest * spec.edge)
    .add(hitLight(struck, flash))
    .add(ailing.light);
  let body = color(material.color) as unknown as V;
  if (painted) {
    const own = attribute<'vec3'>('color', 'vec3') as unknown as V;
    const piece = pieceSurface(material, vec3(1) as unknown as V, own);
    body = piece.color;
    material.roughnessNode = piece.roughness;
    material.metalnessNode = piece.metalness;
    // While the boss is immune its material shines brighter (affixOverlays.ts), and the whole body swells with it.
    light = light.add(piece.light.mul(materialReference('emissiveIntensity', 'float') as unknown as F));
  } else light = light.add(materialEmissive.mul(PIECE_LOOK.lamp));
  material.colorNode = hitSurface(ailing.tint(body), flash, 0);
  material.emissiveNode = light;
  inked(material, 'apart');
}
