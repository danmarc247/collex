/** One material for everything of the arsenal: weapons in any hand, on the rack, support machines. */
import {
  attribute,
  clamp,
  dot,
  float,
  instancedBufferAttribute,
  mix,
  normalMap,
  normalView,
  normalViewGeometry,
  normalWorld,
  positionViewDirection,
  pow,
  smoothstep,
  texture,
  uv,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { lampStreak } from '../../lampBars';
import { metalBounce } from '../../level/props/fieldSurface';
import { whiteFloor } from '../hitTone';
import { arsenalMaps } from './maps';
import { carriedInk, carriedMetal, enemySeam, markPaint } from './seam';

type F = Node<'float'>;
type V = Node<'vec3'>;

export const ARSENAL_LOOK = {
  /** Light of a lamp, as a multiple of its colour. */
  lamp: 2.1,
  /** The same for the seams of enemy weapons, and for what lies on the floor. */
  seam: 1.5,
  drop: 1.4,
  /** For the marks of rank: above what ordinary enemies carry, below warnings and loot. */
  mark: 1.9,
  /** The palest a mark of rank gets in a white Zone. */
  palest: 0.62,
  /** Strength of the baked relief. */
  relief: 1.1,
  /** Share of its own colour a surface keeps on dark floors where no lamp reaches: from the side, from above. */
  fill: { side: 0.1, above: 0.26 },
  /** Cool light along the upper outline on dark floors, so that the weapon stands apart from the ground. */
  edge: 0.8,
} as const;

export interface ArsenalSurface {
  readonly color: V;
  readonly rough: F;
  readonly metal: F;
  /** 1 on lamps. */
  readonly lamp: F;
  /** 1 on parts painted as polished lacquer. Bare metal edges and glass are smooth as well, but do not count. */
  readonly polished: F;
}

/** Colour and finish from the maps, or from the corners where no map can be loaded. */
export function arsenalSurface(m: THREE.MeshStandardNodeMaterial): ArsenalSurface {
  const finish = attribute<'vec4'>('pbr', 'vec4') as unknown as Node<'vec4'>;
  const own = attribute<'vec3'>('color', 'vec3') as unknown as V;
  const maps = arsenalMaps(m);
  const polished = smoothstep(0.24, 0.18, finish.x).mul(smoothstep(0.3, 0.1, finish.y)) as F;
  if (!maps)
    return { color: own, rough: finish.x, metal: finish.y, lamp: clamp(finish.w, 0, 1) as F, polished };
  const relief = texture(maps.relief, uv());
  const slope = relief.xy.mul(2).sub(1).mul(ARSENAL_LOOK.relief);
  const deep = clamp(slope.dot(slope).oneMinus(), 0.04, 1).sqrt();
  // The map counts v upwards, the model downwards.
  m.normalNode = normalMap(vec3(slope.x, slope.y.negate(), deep).normalize().mul(0.5).add(0.5));
  const lamp = smoothstep(0.93, 0.98, relief.z) as F;
  return {
    color: texture(maps.color, uv()).rgb as unknown as V,
    rough: mix(relief.z, float(0.3), lamp) as F,
    metal: finish.y.mul(lamp.oneMinus()) as F,
    lamp,
    polished,
  };
}

/** `seam`: the colour of the lamps, where the game decides it and not the maps. `paint`: tints everything else. */
export function createArsenalMaterial(
  seam?: V,
  name = 'arsenal',
  gain: number = ARSENAL_LOOK.lamp,
  paint?: V,
  carried = false,
) {
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = name;
  const look = ARSENAL_LOOK;
  const { color: baked, rough, metal, lamp, polished } = arsenalSurface(m);
  // Keep the baked wear and shadows on enemy hardware. A linear grey of 0.4 reaches bare metal.
  const surface = carried
    ? (mix(
        carriedInk,
        carriedMetal,
        clamp(dot(baked, vec3(0.2126, 0.7152, 0.0722)).mul(2.5), 0, 1),
      ) as unknown as V)
    : baked;
  const own = paint ? (baked.mul(paint).min(look.palest) as unknown as V) : surface;
  const color = seam ? (mix(own, seam, lamp) as unknown as V) : own;
  const dark = whiteFloor.oneMinus() as unknown as F;
  const unlit = lamp.oneMinus() as F;
  const upward = clamp(normalWorld.y, 0, 1) as F;
  const away = float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)) as F;
  const above = clamp(normalWorld.y.mul(0.6).add(0.4), 0, 1) as F;
  const fill = color.mul(mix(float(look.fill.side), float(look.fill.above), upward));
  const edge = vec3(0.62, 0.74, 0.86)
    .mul(pow(away, 2.6).mul(above).mul(look.edge))
    .mul(color.mul(0.7).add(0.1));
  // Lamps travel over the lacquer of the class weapons. Nothing with a seam colour has polished parts.
  const shape = mix(normalViewGeometry, normalView, 0.3).normalize() as unknown as V;
  const streak = seam ? undefined : lampStreak(shape, rough, own);
  const paintwork = color.mul(lamp.mul(0.6).oneMinus()) as unknown as V;
  m.colorNode = streak ? paintwork.mul(mix(float(1), streak.shade, polished)) : paintwork;
  m.roughnessNode = clamp(rough, 0.08, 0.95);
  // Polished metal mirrors a dark room and turns black: part of it stays paint on dark floors.
  m.metalnessNode = metal.mul(mix(float(0.5), float(1), whiteFloor));
  const light = color
    .mul(lamp.mul(gain))
    .add(fill.add(edge).add(metalBounce().mul(metal)).mul(dark).mul(unlit)) as unknown as V;
  m.emissiveNode = streak ? light.add(streak.light.mul(polished)) : light;
  return m;
}

/** What enemies carry and throw. */
export const createEnemyArsenalMaterial = () =>
  createArsenalMaterial(enemySeam as unknown as V, 'arsenal_enemy', ARSENAL_LOOK.seam, undefined, true);

/** Marks of rank, in the colours of the Zone. */
export const createMarkMaterial = () =>
  createArsenalMaterial(
    enemySeam as unknown as V,
    'arsenal_mark',
    ARSENAL_LOOK.mark,
    markPaint as unknown as V,
  );

/** What lies on the floor: `tint` holds one colour per piece, for its lamps. */
export const createDropMaterial = (tint: THREE.InstancedBufferAttribute) =>
  createArsenalMaterial(
    instancedBufferAttribute(tint, 'vec3') as unknown as V,
    'arsenal_drop',
    ARSENAL_LOOK.drop,
  );
