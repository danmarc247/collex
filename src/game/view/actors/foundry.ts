/** Linked Blender parts in millimetres. Expand directly into one hard-edged vertex stream. */
import * as THREE from 'three/webgpu';
import { millUV } from './alloy';
import data from './foundry.kit?raw';
import { softenNormals } from './softNormals';

type Part = [mesh: number, finish: string, x: number, y: number, z: number, angle: number, shade: string];
interface Kit {
  paint: Record<string, [number, number, number, number]>;
  /** `soft`: the shape is curved, so only its sharp edges stay hard. */
  meshes: [tenths: number[], topology: number, soft?: 1][];
  faces: number[][];
  models: Record<string, Part[]>;
}
const kit: Kit = JSON.parse(data);
// Expand once per shared primitive. Several hundred plates use the same triangle order.
const meshes = kit.meshes.map(([coordinates, topology, soft]) => {
  const indices = kit.faces[topology];
  if (!indices) throw new Error(`Missing Blender topology ${topology}`);
  return { coordinates, indices, soft: soft === 1 };
});
const flags: Record<string, number> = { Filament: 1, Nucleus: 2, Alarm: 3, Fume: 4 };

export function castModel(
  key: string,
  luminous?: boolean,
  shape?: (positions: Float32Array) => void,
): THREE.BufferGeometry {
  const model = kit.models[key];
  const parts =
    luminous === undefined
      ? model
      : model?.filter(([, finish]) => Boolean(kit.paint[finish]?.[1]) === luminous);
  if (!parts) throw new Error(`Missing Blender collection ${key}`);
  let count = 0;
  for (const [id] of parts) {
    const mesh = meshes[id];
    if (!mesh) throw new Error(`Missing mesh ${id} in ${key}`);
    count += mesh.indices.length;
  }
  const position = new Float32Array(count * 3),
    color = new Float32Array(count * 3),
    glow = new Float32Array(count);
  const flag = new Float32Array(count);
  const pbr = new Float32Array(count * 4);
  const tint = new THREE.Color();
  let i = 0;
  for (const [id, finish, x, y, z, angle, shade] of parts) {
    const { coordinates: vertices, indices } = meshes[id] as (typeof meshes)[number];
    const paint = kit.paint[finish];
    if (!paint) throw new Error(`Unknown finish ${finish} in ${key}`);
    const [rgb, light, rough, metal] = paint;

    tint.setHex(rgb);
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (const v of indices) {
      const vx = vertices[3 * v] as number,
        vy = vertices[3 * v + 1] as number;
      position[3 * i] = (x + c * (vx / 10) - s * (vy / 10)) * 0.001;
      position[3 * i + 1] = (y + s * (vx / 10) + c * (vy / 10)) * 0.001;
      position[3 * i + 2] = (z + (vertices[3 * v + 2] as number) / 10) * 0.001;
      const digit = shade.charCodeAt(v);
      const ao = light ? 1 : 1 - 0.052 * (digit > 57 ? digit - 87 : digit - 48);
      color[3 * i] = tint.r * ao;
      color[3 * i + 1] = tint.g * ao;
      color[3 * i + 2] = tint.b * ao;
      glow[i] = light;
      flag[i] = flags[finish] ?? 0;
      pbr[4 * i] = rough;
      pbr[4 * i + 1] = metal;
      pbr[4 * i + 2] = finish === 'Lacquer' ? 1 : 0;
      pbr[4 * i + 3] = light;
      i++;
    }
  }
  shape?.(position);
  const geo = new THREE.BufferGeometry();
  geo.name = key;
  if (luminous !== undefined) geo.userData.parts = parts.map(([id, finish]) => `${key}_${finish}_${id}`);
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  geo.setAttribute('flag', new THREE.BufferAttribute(flag, 1));
  geo.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4));
  geo.computeVertexNormals();
  millUV(geo);
  let first = 0;
  for (const [id] of parts) {
    const { indices, soft } = meshes[id] as (typeof meshes)[number];
    if (soft) softenNormals(geo, indices, first);
    first += indices.length;
  }
  geo.computeBoundingSphere();
  return geo;
}

/** One indexed emitter at the local origin. No UVs or paint layers for unlit additive passes. */
export function signalGeometry(id: 'rim' | 'wake' | 'cage' | 'phase' | 'iris') {
  const key = `signal_${id}`;
  const parts = kit.models[key];
  const part = parts?.[0];
  if (!part || parts?.length !== 1 || part[2] || part[3] || part[4] || part[5])
    throw new Error(`Invalid emitter ${key}`);
  const mesh = meshes[part[0]];
  if (!mesh) throw new Error(`Missing emitter ${key}`);
  const geometry = new THREE.BufferGeometry();
  geometry.name = key;
  geometry.setIndex(mesh.indices);
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(
      Float32Array.from(mesh.coordinates, (v) => v * 0.0001),
      3,
    ),
  );
  return geometry;
}
