/**
 * Real materials on a figure. The maps of the body bring what belongs to this body: rounded edges, seams,
 * screws, wear, dirt, stencils. The library brings the grain of the material, much finer than the maps.
 * Neither knows a colour: it comes from the paint of the piece, and wear and dirt from the Zone (tone.ts).
 */
import {
  attribute,
  clamp,
  float,
  int,
  luminance,
  mix,
  normalMap,
  smoothstep,
  texture,
  uniformArray,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { LAYERS } from './library';
import type { FigureSkin } from './maps';
import { bareMetal, inkDirt } from './tone';

type F = Node<'float'>;
type V = Node<'vec3'>;

/** Vertex attribute: layer of the library, then cosine and sine of the turn of the grain, times its repeats. */
export const SKIN = 'aSkin';

type Layer = (typeof LAYERS)[number];
interface Nature {
  /** Strength of the grain in the relief, and how far its value moves the colour. */
  readonly relief: number;
  readonly value: number;
  /** How far its roughness moves that of the piece. */
  readonly rough: number;
  /** Share of bare metal under the skin. Where there is none, wear only bleaches. */
  readonly core: number;
}

const NATURE: Readonly<Record<Layer, Nature>> = {
  forged: { relief: 0.9, value: 0.9, rough: 0.6, core: 1 },
  brushed: { relief: 0.5, value: 0.8, rough: 0.55, core: 1 },
  painted: { relief: 0.6, value: 0.7, rough: 0.6, core: 1 },
  ceramic: { relief: 0.45, value: 0.6, rough: 0.5, core: 0 },
  bone: { relief: 0.7, value: 0.7, rough: 0.4, core: 0 },
  rubber: { relief: 0.7, value: 0.8, rough: 0.5, core: 0 },
  cloth: { relief: 1, value: 0.9, rough: 0.25, core: 0 },
  oxide: { relief: 0.9, value: 0.9, rough: 0.7, core: 1 },
  slag: { relief: 1, value: 0.9, rough: 0.6, core: 0.3 },
  sinew: { relief: 0.45, value: 0.8, rough: 0.5, core: 0 },
};

/** One entry per layer: relief, value, rough, core. Read per pixel, because WebGPU passes at most 16 values on. */
const natures = uniformArray<'vec4'>(
  LAYERS.map((of) => {
    const { relief, value, rough, core } = NATURE[of];
    return new THREE.Vector4(relief, value, rough, core);
  }),
  'vec4',
);

export interface SkinSurface {
  readonly color: V;
  readonly roughness: F;
  readonly metalness: F;
  /** Light that arrives in hollows, 0 to 1. */
  readonly open: F;
}

export function skinSurface(
  m: THREE.MeshStandardNodeMaterial,
  skin: FigureSkin,
  own: V,
  rough: F,
  metal: F,
): SkinSurface {
  const at = uv();
  const about = varying(attribute<'vec3'>(SKIN, 'vec3')) as unknown as V;
  const turn = about.yz as unknown as Node<'vec2'>;
  const number = about.x.add(0.5) as F;
  const layer = int(skin.stacked ? number.mod(LAYERS.length) : number);
  const of = (map: THREE.Texture) =>
    skin.stacked ? texture(map, at).depth(int(number.div(LAYERS.length))) : texture(map, at);
  const nature = natures.element(layer) as unknown as Node<'vec4'>;
  const baked = of(skin.normal);
  const mask = of(skin.mask);
  // Upright on the body, whichever way the piece lies on the map.
  const up = at.y.oneMinus();
  const place = vec2(turn.x.mul(at.x).sub(turn.y.mul(up)), turn.y.mul(at.x).add(turn.x.mul(up)));
  const grain = texture(skin.library, place).depth(layer);
  const tilt = grain.xy.mul(2).sub(1);
  const way = turn.normalize();
  const turned = vec2(tilt.x.mul(way.x).add(tilt.y.mul(way.y)), tilt.y.mul(way.x).sub(tilt.x.mul(way.y)));
  const slope = baked.xy.mul(2).sub(1);
  const deep = clamp(slope.dot(slope).oneMinus(), 0.04, 1).sqrt();
  const both = slope.add(turned.mul(nature.x).mul(deep));
  // The map counts v upwards, the model downwards.
  const n = vec3(both.x, both.y.negate(), deep).normalize();
  m.normalNode = normalMap(n.mul(0.5).add(0.5));

  const open = mask.r as unknown as F;
  const value = grain.z.sub(0.5).mul(2) as unknown as F;
  const worn = smoothstep(0.42, 0.84, mask.g.add(value.mul(0.24))) as F;
  const dirty = clamp(mask.b.sub(worn.mul(0.45)), 0, 1) as F;
  const core = nature.w;
  const shade = float(0.86).add(value.mul(nature.y).mul(0.6)) as F;
  // Steel is dark in its faces and bright only where it is rubbed.
  const painted = own.mul(shade).mul(mix(float(1), float(0.5), metal));
  const stencil = baked.b.mul(worn.oneMinus()).mul(0.8);
  // A stencil is the metal tone of the Zone on dark paint and its ink on light paint.
  const pale = smoothstep(0.18, 0.4, luminance(own));
  const marked = mix(painted, mix(bareMetal.mul(0.82), inkDirt, pale).mul(shade), stencil);
  const bare = mix(own.mul(1.5).add(0.02), bareMetal as unknown as V, core).mul(shade);
  const rubbed = mix(marked, bare, worn);
  const soiled = mix(rubbed, inkDirt.mul(1.15), dirty.mul(0.86));
  const color = soiled.mul(mix(float(0.18), float(1), open.pow(1.35))) as unknown as V;
  const smooth = mix(rough.add(value.mul(-0.1)), float(0.24), worn.mul(core)) as F;
  const roughness = clamp(
    smooth.add(grain.w.sub(0.5).mul(nature.z)).add(dirty.mul(0.3)),
    0.1,
    0.97,
  ) as unknown as F;
  const metalness = mix(mix(metal, float(1), worn.mul(core)), float(0), dirty.mul(0.8)) as unknown as F;
  return { color, roughness, metalness, open };
}
