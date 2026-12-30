/**
 * Weapons and support machines, built and baked in Blender (scripts/blender/weapons, scripts/forge-arsenal.mjs).
 * All of them lie on one sheet of maps, so one material draws every one. The corners carry the mean finish of
 * their part as well, for what works without maps: contour, polished and matt parts, tests.
 */
import * as THREE from 'three/webgpu';
import data from './arsenal.kit?raw';
import { unpackCorners, unpackFaces } from './unpack';

/** Name, colour, roughness, metal, light. */
type Paint = readonly [name: string, colour: number, rough: number, metal: number, light: number];
interface Kit {
  readonly paints: readonly Paint[];
  /** Both in base64, see `unpack.ts`. */
  readonly models: Readonly<Record<string, readonly [corners: string, faces: string]>>;
}
const kit: Kit = JSON.parse(data);
const TENTHS = 0.0001;
/** Steps of the place on the sheet, a fifth of a pixel. */
const SHEET_STEPS = 8192;

export const arsenalKeys = (): readonly string[] => Object.keys(kit.models);

/** A geometry of its own in metres, the palm at the origin. `luminous` keeps only the lamps, or everything else. */
export function castArsenal(key: string, luminous?: boolean): THREE.BufferGeometry {
  const model = kit.models[key];
  if (!model) throw new Error(`Missing weapon ${key}`);
  const corners = unpackCorners(model[0]);
  const faces = unpackFaces(model[1]);
  const of = (column: number, corner: number) => corners[column]?.[corner] as number;
  const paintOf = (corner: number) => kit.paints[of(6, corner)] as Paint;
  const place = new Map<number, number>();
  const index: number[] = [];
  const parts = new Set<string>();
  for (const corner of faces) {
    const [name, , , , light] = paintOf(corner);
    if (luminous !== undefined && light > 0 !== luminous) continue;
    parts.add(`${key}_${name}`);
    let own = place.get(corner);
    if (own === undefined) {
      own = place.size;
      place.set(corner, own);
    }
    index.push(own);
  }
  const count = place.size;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const color = new Float32Array(count * 3);
  const pbr = new Float32Array(count * 4);
  const glow = new Float32Array(count);
  const tint = new THREE.Color();
  for (const [corner, i] of place) {
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = of(k, corner) * TENTHS;
      normal[i * 3 + k] = of(3 + k, corner) / 127;
    }
    uv[i * 2] = of(7, corner) / SHEET_STEPS;
    uv[i * 2 + 1] = of(8, corner) / SHEET_STEPS;
    const [, colour, rough, metal, light] = paintOf(corner);
    tint.setHex(colour).toArray(color, i * 3);
    pbr.set([rough, metal, 0, light], i * 4);
    glow[i] = light;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.name = key;
  geometry.setIndex(index);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4));
  geometry.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  geometry.userData.parts = [...parts];
  geometry.computeBoundingSphere();
  return geometry;
}
