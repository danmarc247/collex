/**
 * The surface of a boss with maps of its own: the paint, relief and finish that scripts/blender/boss.py baked, lamps
 * that travel over its polished parts, and its lit edges. It gives the same four things as `pieceSurface`, so
 * hits, ailments and the glow of an immune boss (./bossShading.ts) lie over both alike.
 */
import {
  clamp,
  dot,
  float,
  frontFacing,
  luminance,
  max,
  mix,
  normalMap,
  normalView,
  normalViewGeometry,
  normalWorldGeometry,
  positionViewDirection,
  pow,
  smoothstep,
  texture,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { lampStreak } from '../lampBars';
import type { BossMaps } from './bossMaps';
import type { BossModelSpec } from './bossSpecs';
import { hallMirror } from './hallMirror';
import { whiteFloor } from './hitTone';
import type { PieceSurface } from './pieceSurface';

type F = Node<'float'>;
type V = Node<'vec3'>;

export const COAT = {
  /** Own light, as a multiple of its colour. Below the threshold of the bloom on a white floor. */
  lamp: 2,
  /** Metal mirrors a dark room and turns black: this share of it stays on dark floors. */
  metal: 0.45,
  /**
   * On dark floors, for a boss made for the one or the other floor: the share of its own colour a surface keeps where
   * no lamp reaches, from the side and from above, and cool light along the upper outline.
   */
  fill: { dark: { side: 0.17, above: 0.4, edge: 1.5 }, white: { side: 0.1, above: 0.26, edge: 0.9 } },
  /** On white floors a pale shell darkens towards its outline, or it would melt into the floor. */
  rim: 0.82,
  /** The inside of an open shell: nobody is there, and little light. */
  inside: 0.05,
} as const;

export function bossCoat(
  m: THREE.MeshStandardNodeMaterial,
  maps: BossMaps,
  floor: BossModelSpec['floor'],
): PieceSurface {
  const lift = COAT.fill[floor];
  const orm = texture(maps.orm);
  const relief = texture(maps.normal);
  const slope = relief.xy.mul(2).sub(1);
  const deep = clamp(slope.dot(slope).oneMinus(), 0.04, 1).sqrt();
  // The map counts v upwards, the model downwards.
  m.normalNode = normalMap(vec3(slope.x, slope.y.negate(), deep).mul(0.5).add(0.5));
  // Shells are thin and open. Seen from behind they are dark and dull.
  m.side = THREE.DoubleSide;
  const front = frontFacing.select(float(1), float(0)) as unknown as F;
  const dark = whiteFloor.oneMinus() as unknown as F;
  const open = orm.r.mul(front) as unknown as F;
  const painted = texture(maps.color).rgb;
  const glow = smoothstep(0.5, 0.85, relief.b).mul(front) as F;
  const own = painted.mul(mix(float(COAT.inside), mix(float(0.4), float(1), orm.r), front)) as unknown as V;
  const roughness = mix(float(0.9), clamp(orm.g, 0.07, 0.95), front) as F;
  const metal = orm.b.mul(front) as unknown as F;

  // The shape carries the streak; a third of the relief lets scratches break it.
  const shape = mix(normalViewGeometry, normalView, 0.3).normalize() as unknown as V;
  const streak = lampStreak(shape, roughness, own);
  const reach = smoothstep(0.35, 0.85, open) as F;
  const black = smoothstep(0.12, 0.03, luminance(painted)).mul(metal.oneMinus()) as F;
  const mirrored = hallMirror(shape, roughness).add(streak.dark).mul(black, reach);

  const away = float(1).sub(clamp(dot(normalViewGeometry, positionViewDirection).abs(), 0, 1)) as F;
  const upward = normalWorldGeometry.y;
  const rim = pow(away, 1.7).mul(COAT.rim, whiteFloor).oneMinus();
  const edge = vec3(0.62, 0.74, 0.86).mul(
    pow(away, 2.6).mul(clamp(upward.mul(0.6).add(0.4), 0, 1), lift.edge, dark, reach),
  );
  const fill = own.mul(mix(float(lift.side), float(lift.above), clamp(upward, 0, 1)).mul(dark));
  const unlit = glow.oneMinus() as F;
  const light = painted
    .mul(glow, COAT.lamp)
    .add(
      fill
        .add(edge.mul(max(own.mul(0.7), vec3(0.08)).add(0.06)), streak.light.mul(reach), mirrored)
        .mul(unlit),
    ) as unknown as V;
  return {
    color: own.mul(streak.shade, rim, glow.mul(0.6).oneMinus()) as unknown as V,
    light,
    roughness,
    metalness: metal.mul(mix(float(COAT.metal), float(1), whiteFloor)) as F,
  };
}
