/**
 * Look of the models that cannot exist. Three maps: colour with wear and the shade of the hollows; occlusion,
 * roughness and metal; relief in red and green with the light of the lamps in blue. All models share the nodes and
 * read their maps through the material, so the second one needs no shader of its own.
 */
import {
  clamp,
  dot,
  float,
  materialColor,
  materialMetalness,
  materialReference,
  materialRoughness,
  mix,
  normalMap,
  normalView,
  normalViewGeometry,
  normalWorld,
  positionViewDirection,
  pow,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { inked } from '../../../ink/hatch';
import { lampStreak } from '../../../lampBars';
import { metalBounce } from '../../../level/props/fieldSurface';
import { whiteFloor } from '../../hitTone';

type F = Node<'float'>;
type V = Node<'vec3'>;

export const IMPOSSIBLE_LOOK = {
  /** Light of a lamp, as a multiple of its colour. */
  lamp: 2.6,
  relief: 1.25,
  /** Share of its own colour a surface keeps on dark floors where no lamp reaches: from the side, from above. */
  fill: { side: 0.2, above: 0.45 },
  /** Cool light along the upper outline on dark floors. */
  edge: 1.4,
} as const;

export interface ImpossibleMaps {
  readonly map: THREE.Texture;
  readonly finish: THREE.Texture;
  readonly relief: THREE.Texture;
}

function createNodes() {
  const look = IMPOSSIBLE_LOOK;
  const relief = materialReference('normalMap', 'texture') as unknown as Node<'vec4'>;
  const slope = relief.xy.mul(2).sub(1).mul(look.relief);
  const deep = clamp(slope.dot(slope).oneMinus(), 0.04, 1).sqrt();
  const lamp = clamp(relief.z, 0, 1) as F;
  const own = materialColor as unknown as V;
  const metal = materialMetalness as unknown as F;
  const dark = whiteFloor.oneMinus() as unknown as F;
  const upward = clamp(normalWorld.y, 0, 1) as F;
  const away = float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)) as F;
  const above = clamp(normalWorld.y.mul(0.6).add(0.4), 0, 1) as F;
  const fill = own.mul(mix(float(look.fill.side), float(look.fill.above), upward));
  const edge = vec3(0.62, 0.74, 0.86)
    .mul(pow(away, 2.6).mul(above).mul(look.edge))
    .mul(own.mul(0.7).add(0.1));
  const rough = clamp(materialRoughness as unknown as F, 0.08, 0.95) as F;
  // Little of the relief, or the lamps in polished parts break into dots.
  const shape = mix(normalViewGeometry, normalView, 0.3).normalize() as unknown as V;
  const streak = lampStreak(shape, rough, own);
  return {
    // The map counts v downwards.
    normal: normalMap(vec3(slope.x, slope.y.negate(), deep).normalize().mul(0.5).add(0.5)),
    color: own.mul(lamp.mul(0.6).oneMinus()).mul(streak.shade),
    roughness: rough,
    // Polished metal mirrors a dark room and turns black: part of it stays paint on dark floors.
    metalness: metal.mul(mix(float(0.5), float(1), whiteFloor)),
    light: own
      .mul(lamp.mul(look.lamp))
      .add(fill.add(edge).add(metalBounce().mul(metal)).mul(dark).mul(lamp.oneMinus()))
      .add(streak.light.mul(lamp.oneMinus())),
  };
}
let nodes: ReturnType<typeof createNodes> | null = null;

export function createImpossibleMaterial(maps: ImpossibleMaps): THREE.MeshStandardNodeMaterial {
  nodes ??= createNodes();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 1 });
  m.name = 'impossible';
  m.map = maps.map;
  m.roughnessMap = m.metalnessMap = maps.finish;
  m.normalMap = maps.relief;
  m.normalNode = nodes.normal;
  m.colorNode = nodes.color;
  m.roughnessNode = nodes.roughness;
  m.metalnessNode = nodes.metalness;
  m.emissiveNode = nodes.light;
  inked(m, 'apart');
  return m;
}
