/** The one surface of furniture, landmarks and growth: finishes per vertex, grain per material, worn edges. */
import {
  attribute,
  float,
  int,
  mix,
  normalMap,
  normalView,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FloatNode, Vec3Node } from '../../../../engine/fx';
import { brushedAlloy } from '../../actors/alloy';
import { GRAIN, grainSheet } from '../harmony/objectGrain';
import type { ZonePalette } from '../harmony/zonePalettes';
import { zoneWear } from '../harmony/zoneWear';

const LOOK = {
  /** Repeats of the grain per metre: chips a few pixels wide at game distance. */
  repeats: 0.95,
  /** How far the grain moves the value, the roughness and the relief of a surface. */
  value: 0.62,
  rough: 0.55,
  relief: 0.85,
  /** Blotches from the shared scratch map: less where the grain already tells the material. */
  blotch: { plain: 0.53, grained: 0.34 },
  /** Bare edge: share of the metal of the Zone, its roughness, and what the edge of a white Zone is mixed from. */
  edge: { most: 0.85, rough: 0.34, paleInk: 0.5 },
} as const;

// Broad, low-intensity reflection from the upper left. Facets catch it without outlining the object.
export function metalBounce() {
  const window = normalView.dot(vec3(-0.57, 0.79, 0.22)).max(0);
  return vec3(0.034, 0.042, 0.053).mul(window.mul(window).add(0.14));
}

/** `aPbr` holds roughness and metal, and after `gradeObject` the grain and the wear of the edges. */
export function fieldSurface(name: string, palette?: ZonePalette) {
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = name;
  const finish = attribute<'vec4'>('aPbr', 'vec4');
  const base = attribute<'vec3'>('color', 'vec3') as unknown as Vec3Node;
  const sheet = palette ? grainSheet() : null;
  const light = attribute<'vec3'>('aEmissive', 'vec3');
  if (!sheet || !palette) {
    const worn = zoneWear(m, 1.21, LOOK.blotch.plain, palette);
    const grain = brushedAlloy(m);
    m.colorNode = vec4(worn(base), 1);
    m.emissiveNode = light.add(metalBounce().mul(finish.y));
    m.roughnessNode = grain ? finish.x.add(grain).clamp(0.06, 0.97) : finish.x;
    m.metalnessNode = finish.y;
    return m;
  }

  const grained = step(0.5, finish.z) as unknown as FloatNode;
  const layer = int(finish.z.sub(0.5).max(0));
  const tile = texture(sheet, uv().mul(LOOK.repeats)).depth(layer);
  // The roughness of the sheet is the alpha of its layers.
  const value = tile.z.sub(0.5).mul(2).mul(grained) as unknown as FloatNode;
  m.normalNode = normalMap(vec3(mix(vec2(0.5), tile.xy, grained), 1), vec2(LOOK.relief));

  const edge = finish.w.oneMinus();
  // Paint holds on in patches: the grain breaks the bright line.
  const bare = smoothstep(0.3, 0.62, edge.mul(0.78).add(value.mul(0.42)))
    .mul(edge)
    .mul(LOOK.edge.most) as unknown as FloatNode;
  // Rubber and concrete show no metal: their edges only turn paler.
  const metallic = step(GRAIN.painted + 0.5, finish.z).mul(
    step(finish.z, GRAIN.bare + 1.5),
  ) as unknown as FloatNode;
  const metal = uniform(new THREE.Vector3().setFromColor(new THREE.Color(palette.metal)));
  const ink = uniform(new THREE.Vector3().setFromColor(new THREE.Color(palette.ink)));
  const steel = palette.pale ? mix(metal, ink, LOOK.edge.paleInk) : metal;
  const rubbed = mix(base.mul(1.7).add(0.012), steel, metallic) as unknown as Vec3Node;

  const paint = base.mul(value.mul(LOOK.value).add(1).max(0.2));
  const aged = zoneWear(m, 1.21, LOOK.blotch.grained, palette);
  m.colorNode = vec4(aged(mix(paint, rubbed, bare) as unknown as Vec3Node), 1);
  const shine = mix(finish.y, float(palette.pale ? 0.4 : 0.85), bare.mul(metallic)) as unknown as FloatNode;
  m.emissiveNode = light.add(metalBounce().mul(shine));
  const rough = finish.x.add(tile.w.sub(0.5).mul(LOOK.rough).mul(grained));
  m.roughnessNode = mix(rough, float(LOOK.edge.rough), bare.mul(metallic)).clamp(0.08, 0.97);
  m.metalnessNode = shine;
  return m;
}
