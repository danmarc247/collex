/** What K-04 stands on: a dark steel disc, turned on a lathe and worn by boots, with one polished ring in it. */
import {
  atan,
  attribute,
  float,
  length,
  mix,
  normalViewGeometry,
  positionGeometry,
  sin,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { standingAt } from '../../../view/actors/heroStance';
import { type HeroStudio, studioStreak } from '../../../view/actors/heroStudio';
import { press } from '../../../view/actors/patina';

type F = THREE.Node<'float'>;
type V = THREE.Node<'vec3'>;

/** Radius and height in metres, from the middle outwards. The light ring of the accent lies at 0.466. */
const DISC: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.398, 0],
  [0.402, -0.006],
  [0.41, -0.006],
];
/** The polished ring is round, so some part of it always faces the lamp bar. */
const RING = { at: 0.426, wide: 0.013, high: 0.009, steps: 8 } as const;
const EDGE: readonly (readonly [number, number])[] = [
  [0.442, -0.006],
  [0.448, 0],
  [0.471, 0],
  [0.486, -0.009],
  [0.504, -0.026],
  [0.498, -0.048],
];
const AROUND = 96;

/** `ring`: 1 on the polished ring. Hard edges come from corners that are there twice. */
export function turntableGeometry(): THREE.BufferGeometry {
  const ring = Array.from({ length: RING.steps + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / RING.steps);
    return [RING.at + RING.wide * Math.cos(a), -0.004 + RING.high * Math.sin(a)] as const;
  });
  const flat = (points: readonly (readonly [number, number])[]) =>
    points.slice(1).map((to, i) => [points[i] as readonly [number, number], to]);
  const strips = [
    ...flat(DISC).map((s) => [s, 0] as const),
    [ring, 1] as const,
    ...flat(EDGE).map((s) => [s, 0] as const),
  ];
  const [position, normal, polished, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (const [points, shine] of strips) {
    const first = position.length / 3;
    points.forEach(([r, y], i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]] as [
        readonly [number, number],
        readonly [number, number],
      ];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [out, up] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      for (let k = 0; k <= AROUND; k++) {
        const [s, c] = [Math.sin((k / AROUND) * 2 * Math.PI), Math.cos((k / AROUND) * 2 * Math.PI)];
        position.push(r * s, y, r * c);
        normal.push(out * s, up, out * c);
        polished.push(shine);
        if (i === 0 || k === AROUND) continue;
        const at = first + i * (AROUND + 1) + k;
        const before = at - AROUND - 1;
        if (points[i - 1]?.[0] !== 0) index.push(before, at, before + 1);
        index.push(before + 1, at, at + 1);
      }
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('ring', new THREE.Float32BufferAttribute(polished, 1));
  geometry.setIndex(index);
  return geometry;
}

/** Colours of the main palette. */
const STEEL = { dark: 0x2b3036, worn: 0x8b9096, ink: 0x101215 } as const;
const tone = (hex: number): V => {
  const { r, g, b } = new THREE.Color(hex);
  return vec3(r, g, b) as unknown as V;
};

export function createTurntableMaterial(studio?: HeroStudio): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = 'k04_turntable';
  const ring = attribute<'float'>('ring', 'float') as unknown as F;
  const p = positionGeometry;
  const r = length(p.xz);
  // A few wide steps from the lathe; finer ones would shimmer at this size. Rubbing follows them, so the wear is read around the middle and not along a line.
  const lathe = sin(r.mul(190)).mul(0.5).add(0.5);
  const around = atan(p.x, p.z).div(Math.PI * 2);
  const stain = press(m, vec3(around, r.mul(2.6), 0), 3)?.rough ?? float(0.1);
  const rubbed = smoothstep(0.08, 0.26, stain).mul(smoothstep(0.46, 0.2, r).mul(0.75).add(0.25));
  // No lamp throws a shadow here: darkness under the boots keeps K-04 on the ground.
  const under = (['footl', 'footr'] as const)
    .map((name) => standingAt(name))
    .map(({ x, z }) => smoothstep(0.05, 0.17, length(p.xz.sub(vec2(x, z + 0.05)))))
    .reduce((a, b) => a.mul(b) as typeof a);
  const face = mix(tone(STEEL.dark), tone(STEEL.worn), rubbed.mul(0.42).add(lathe.mul(0.06)));
  const groove = smoothstep(-0.005, -0.001, p.y)
    .add(smoothstep(0.471, 0.474, r))
    .clamp(0, 1);
  const dirty = mix(tone(STEEL.ink), face, groove).mul(under.mul(0.8).add(0.2));
  const rough = mix(rubbed.mul(-0.2).add(0.56).add(lathe.mul(0.08)), float(0.1), ring) as F;
  m.colorNode = mix(dirty, tone(STEEL.worn), ring);
  m.roughnessNode = rough;
  m.metalnessNode = mix(float(0.7), float(0.9), ring);
  if (studio) m.emissiveNode = studioStreak(studio, normalViewGeometry as unknown as V, rough).mul(ring);
  return m;
}
