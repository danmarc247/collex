/**
 * Machines grow into the walls and the floor: ribbed hoses, clasped by ribs like a spine, with tendons
 * strung beside them. Drawing only: nobody bumps into them, and they stay clear of everything that counts.
 */
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { subpixel } from '../../detail/subpixel';
import { withContour } from '../../ink/edges';
import { inked } from '../../ink/hatch';
import { contoursOn } from '../../ink/look';
import type { ZonePalette } from '../harmony/zonePalettes';
import { fieldSurface } from '../props/fieldSurface';
import { seedOf, viewRng } from '../rng';
import type { Disc, Face, Spot } from './sites';
import { CLEAR } from './sites';
import { type Ring, type Skin, TubeBuilder } from './tube';

export const GROWTH = {
  /** Hoses of one bundle: radius, height at which it leaves through the wall, and place across the face. */
  hoses: [
    { radius: 0.058, top: 2.05, across: 0.02 },
    { radius: 0.04, top: 1.5, across: -0.15 },
    { radius: 0.046, top: 2.45, across: 0.15 },
  ],
  /** Metres between two ridges of a hose, how far they stand out, and every which one is a metal collar. */
  ridge: 0.13,
  swell: 1.26,
  collar: 7,
  /** Metres between two ribs. */
  rib: 0.22,
  /** Hoses around the foot of a landmark, and how far out they dive into the floor. */
  feet: 7,
  dive: [0.4, 0.85],
} as const;

interface Skins {
  readonly rubber: Skin;
  readonly metal: Skin;
  readonly bone: Skin;
}

function skinsOf(palette: ZonePalette): Skins {
  const [ink, second, base] = [palette.ink, palette.second, palette.base].map((c) => new THREE.Color(c)) as [
    THREE.Color,
    THREE.Color,
    THREE.Color,
  ];
  return {
    rubber: { color: ink.clone().lerp(second, 0.35), rough: 0.74, metal: 0.02 },
    metal: { color: new THREE.Color(palette.metal), rough: 0.26, metal: 0.8 },
    bone: { color: base.clone().lerp(ink, 0.3), rough: 0.28, metal: 0.25 },
  };
}

function hose(out: TubeBuilder, points: THREE.Vector3[], radius: number, skins: Skins): void {
  const line = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const count = Math.max(5, Math.round(line.getLength() / GROWTH.ridge));
  const rings = Array.from({ length: count * 2 + 1 }, (_, i): Ring => {
    const collar = Math.floor(i / 2) % GROWTH.collar === 1;
    const wide = collar ? 1.4 : i % 2 ? GROWTH.swell : 1;
    return {
      at: line.getPointAt(i / (count * 2)),
      radius: radius * wide,
      skin: collar ? skins.metal : skins.rubber,
    };
  });
  out.tube(rings, 5);
}

/** Half a ring over a bundle that climbs the wall at z = 0: thick in the middle, pointed at both ends. */
function rib(out: TubeBuilder, y: number, half: number, skin: Skin): void {
  const rings = Array.from({ length: 7 }, (_, i): Ring => {
    const turn = (i / 6) * Math.PI;
    return {
      at: new THREE.Vector3(
        Math.cos(turn) * half,
        y - Math.sin(turn) * 0.05,
        0.02 + Math.sin(turn) * (0.1 + half * 0.35),
      ),
      radius: 0.01 + 0.017 * Math.sin(turn),
      skin,
    };
  });
  out.tube(rings, 4);
}

/** What climbs one wall face: metres, wall at z = 0, floor at y = 0. */
export function wallGrowth(palette: ZonePalette): THREE.BufferGeometry {
  const out = new TubeBuilder();
  const skins = skinsOf(palette);
  for (const { radius, top, across } of GROWTH.hoses)
    hose(
      out,
      [
        new THREE.Vector3(across * 1.5, -0.12, 0.34),
        new THREE.Vector3(across * 1.4, 0.05, 0.26),
        new THREE.Vector3(across * 1.2, 0.35, 0.09),
        new THREE.Vector3(across * 0.8, top * 0.55, 0.075),
        new THREE.Vector3(across, top - 0.2, 0.1),
        new THREE.Vector3(across * 1.2, top, -0.14),
      ],
      radius,
      skins,
    );
  for (let y = 0.34; y < 1.95; y += GROWTH.rib) rib(out, y, 0.29 - y * 0.075, skins.bone);
  for (const side of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.3, 0.02, 0.05),
      new THREE.Vector3(side * 0.2, 1.3, 0.07),
      new THREE.Vector3(side * 0.09, 2.75, -0.03),
    ]);
    // Thick where it is anchored, thin between: a sinew, not a wire.
    const rings = Array.from({ length: 9 }, (_, i): Ring => {
      const t = i / 8;
      return { at: line.getPoint(t), radius: 0.011 + 0.028 * (2 * t - 1) ** 4, skin: skins.bone };
    });
    out.tube(rings, 5);
  }
  return out.build();
}

/** The growth of all faces in one drawing. Its material goes with it, its geometry is the caller's. */
export function mountGrowth(faces: readonly Face[], palette: ZonePalette): THREE.InstancedMesh | null {
  if (faces.length === 0) return null;
  const geometry = subpixel(mergeVertices(wallGrowth(palette)));
  if (contoursOn()) withContour(geometry, { crowd: true });
  const material = fieldSurface('wall-growth', palette);
  inked(material);
  const mesh = new THREE.InstancedMesh(geometry, material, faces.length);
  mesh.name = 'wall-growth';
  mesh.receiveShadow = true;
  const [matrix, size] = [new THREE.Matrix4(), new THREE.Vector3()];
  faces.forEach(({ x, z, yaw }, i) => {
    const tall = 0.86 + 0.28 * viewRng(seedOf(x, z))();
    matrix
      .makeRotationY(yaw)
      .scale(size.set(1, tall, 1))
      .setPosition(x, 0, z);
    mesh.setMatrixAt(i, matrix);
  });
  mesh.computeBoundingSphere();
  mesh.addEventListener('dispose', () => material.dispose());
  return mesh;
}

/** Where `body` is met first from outside, `heading` away from its middle and `y` metres high. */
function skinPoint(body: THREE.BufferGeometry, heading: number, y: number): THREE.Vector3 | null {
  const at = body.getAttribute('position');
  const { index } = body;
  const away = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
  const ray = new THREE.Ray(away.clone().multiplyScalar(5).setY(y), away.clone().negate());
  const [a, b, c, hit] = [0, 1, 2, 3].map(() => new THREE.Vector3()) as [
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
  ];
  let nearest = 5;
  const total = index?.count ?? at.count;
  for (let t = 0; t + 2 < total; t += 3) {
    [a, b, c].forEach((v, k) => {
      v.fromBufferAttribute(at, index?.getX(t + k) ?? t + k);
    });
    if (ray.intersectTriangle(a, b, c, false, hit)) nearest = Math.min(nearest, ray.origin.distanceTo(hit));
  }
  return nearest < 5 ? ray.at(nearest, new THREE.Vector3()) : null;
}

/**
 * Hoses that leave the foot of a landmark and dive into the floor next to it, in the space of `body`
 * (metres, upright). They become part of its geometry and so cost no drawing.
 */
export function footRoots(
  seed: number,
  place: Spot & { readonly rotY: number },
  body: THREE.BufferGeometry,
  palette: ZonePalette,
  open: (x: number, z: number) => boolean,
  keep: readonly Disc[] = [],
): THREE.BufferGeometry | null {
  const out = new TubeBuilder();
  const skins = skinsOf(palette);
  const rng = viewRng(seedOf(seed, place.x, place.z));
  const [near, wide] = GROWTH.dive;
  for (let i = 0; i < GROWTH.feet; i++) {
    const heading = ((i + (rng() - 0.5) * 0.7) / GROWTH.feet) * Math.PI * 2;
    const start = skinPoint(body, heading, 0.2 + rng() * 0.6);
    const reach = near + rng() * (wide - near);
    const { radius } = GROWTH.hoses[i % GROWTH.hoses.length] as { radius: number };
    if (!start) continue;
    const away = new THREE.Vector3(Math.sin(heading + 0.3), 0, Math.cos(heading + 0.3));
    const end = start.clone().addScaledVector(away, reach);
    const world = end.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), place.rotY);
    const [x, z] = [world.x + place.x, world.z + place.z];
    if (!open(x, z) || keep.some((d) => Math.hypot(d.x - x, d.z - z) < d.radius + CLEAR)) continue;
    hose(
      out,
      [
        start.clone().addScaledVector(away, -0.05),
        start.clone().addScaledVector(away, 0.07),
        start
          .clone()
          .addScaledVector(away, reach * 0.4)
          .setY(radius * 1.2),
        end.clone().setY(radius * 0.6),
        end
          .clone()
          .addScaledVector(away, 0.1)
          .setY(-radius * 2),
      ],
      radius,
      skins,
    );
  }
  if (out.triangles === 0) return null;
  const grown = out.build();
  const at = grown.getAttribute('position');
  // They end flush with the floor: nothing of a landmark reaches below it.
  for (let i = 0; i < at.count; i++) at.setY(i, Math.max(0, at.getY(i)));
  return grown;
}
