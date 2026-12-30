/**
 * The surface that furniture and landmarks have in common: grain by kind of material and wear along the
 * edges. Both are worked out from the shape and the finishes when an object is dressed for its Zone, so
 * the files stay small and every object ages in the same way. The sheet (scripts/object-grain.mjs) holds
 * no colour; what shows on a worn edge comes from the palette of the Zone.
 */
import * as THREE from 'three/webgpu';
import { layersOf } from '../../actors/skin/library';
import { piecesOf } from '../../ink/pieces';
import { lightnessOf } from './colour';
import { readWear } from './objectWear';

export const GRAIN_FILE = 'assets/field/grain.webp';
/** Layer of the sheet; hoses without a grade read as rubber. */
export const GRAIN = { none: -1, rubber: 0, painted: 1, bare: 2, concrete: 3 } as const;
const LAYERS = 4;

const EDGE = {
  /** Metres: a face up to this wide between two larger ones is a bevel or a band. */
  width: 0.056,
  /** Its neighbours are at least this many times larger, and turned away by this much (cosine). */
  larger: 2.2,
  turned: 0.94,
} as const;

/** Files store roughness and metal per paint of the bench (scripts/blender/workshop.py). */
function grainOf(rough: number, metal: number, lightness: number): number {
  if (rough < 0.15) return GRAIN.none;
  if (metal >= 0.7) return GRAIN.bare;
  if (rough > 0.7 && metal < 0.15) return lightness < 0.4 ? GRAIN.rubber : GRAIN.concrete;
  return GRAIN.painted;
}

/** One worn edge in so many shines in the colour of the lamps, and only a long one: metres. */
const LIT = { every: 6, long: 0.22 } as const;

/** 1 on every corner of a narrow face between larger ones, 2 where that edge is lit, 0 elsewhere. */
function wornEdges(geometry: THREE.BufferGeometry): Float32Array {
  const at = geometry.getAttribute('position');
  const { index } = geometry;
  const total = index?.count ?? at.count;
  const { place } = piecesOf(geometry);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const count = total / 3;
  const corner = (t: number, k: number) => index?.getX(t * 3 + k) ?? t * 3 + k;
  const normals: THREE.Vector3[] = [];
  const areas = new Float64Array(count);
  // Triangles on both sides of every edge.
  const beside = new Map<string, { faces: number[]; length: number }>();
  for (let t = 0; t < count; t++) {
    const ids = [corner(t, 0), corner(t, 1), corner(t, 2)] as const;
    a.fromBufferAttribute(at, ids[0]);
    b.fromBufferAttribute(at, ids[1]);
    c.fromBufferAttribute(at, ids[2]);
    const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
    areas[t] = normal.length() / 2;
    normals.push(normal.normalize());
    const ends = [a, b, c] as const;
    for (let k = 0; k < 3; k++) {
      const [p, q] = [place[ids[k] as number] as number, place[ids[(k + 1) % 3] as number] as number];
      const key = p < q ? `${p},${q}` : `${q},${p}`;
      const edge = beside.get(key) ?? {
        faces: [],
        length: (ends[k] as THREE.Vector3).distanceTo(ends[(k + 1) % 3] as THREE.Vector3),
      };
      edge.faces.push(t);
      beside.set(key, edge);
    }
  }
  // Flat neighbours form one face.
  const root = Int32Array.from({ length: count }, (_, t) => t);
  const faceOf = (t: number): number => {
    let r = t;
    while (root[r] !== r) r = root[r] = root[root[r] as number] as number;
    return r;
  };
  const cosine = (s: number, t: number) => (normals[s] as THREE.Vector3).dot(normals[t] as THREE.Vector3);
  for (const { faces } of beside.values())
    for (const t of faces.slice(1))
      if (cosine(faces[0] as number, t) > 0.9995) root[faceOf(t)] = faceOf(faces[0] as number);
  const size = new Float64Array(count);
  for (let t = 0; t < count; t++) size[faceOf(t)] = (size[faceOf(t)] as number) + (areas[t] as number);
  const longest = new Float64Array(count);
  const borders = new Map<number, { length: number; other: number }[]>();
  for (const { faces, length } of beside.values())
    for (const t of faces) {
      const own = faceOf(t);
      for (const s of faces) {
        const other = faceOf(s);
        if (other === own || cosine(s, t) > EDGE.turned) continue;
        longest[own] = Math.max(longest[own] as number, length);
        const list = borders.get(own) ?? [];
        list.push({ length, other });
        borders.set(own, list);
      }
    }
  const worn = new Set<number>();
  for (const [own, list] of borders) {
    const long = longest[own] as number;
    const area = size[own] as number;
    if (area === 0 || area / long > EDGE.width || area / long > long * 0.5) continue;
    if (list.some((e) => e.length > long * 0.8 && (size[e.other] as number) > area * EDGE.larger))
      worn.add(own);
  }
  const lit = new Set(
    [...worn]
      .filter((face) => (longest[face] as number) > LIT.long)
      .sort((p, q) => (longest[q] as number) - (longest[p] as number) || p - q)
      .filter((_, rank) => rank % LIT.every === LIT.every - 1),
  );
  const out = new Float32Array(at.count);
  for (const pass of [worn, lit])
    for (let t = 0; t < count; t++)
      if (pass.has(faceOf(t))) for (let k = 0; k < 3; k++) out[corner(t, k)] = pass === lit ? 2 : 1;
  return out;
}

/**
 * Widens `aPbr` to roughness, metal, layer of the grain plus one, and one minus the wear: a corner without
 * the last two numbers reads as (…, 0, 1), which is no grain and no wear. A wear of 2 is a lit edge. Call it
 * before `recolour`, which changes the finishes. The geometry must belong to the caller.
 */
export function gradeObject<T extends THREE.BufferGeometry>(geometry: T): T {
  const finish = geometry.getAttribute('aPbr');
  const colour = geometry.getAttribute('color');
  if (!finish || !colour) return geometry;
  const seen = new THREE.Color();
  // The lightest corner of a paint shows it without the shade that is baked into it.
  const paints = new Map<string, number>();
  const keyOf = (i: number) => `${finish.getX(i).toFixed(2)},${finish.getY(i).toFixed(2)}`;
  for (let i = 0; i < finish.count; i++) {
    const light = lightnessOf(seen.setRGB(colour.getX(i), colour.getY(i), colour.getZ(i)));
    paints.set(keyOf(i), Math.max(paints.get(keyOf(i)) ?? 0, light));
  }
  const worn = wornEdges(geometry);
  const glow = geometry.getAttribute('aEmissive');
  const data = new Float32Array(finish.count * 4);
  for (let i = 0; i < finish.count; i++) {
    const [rough, metal] = [finish.getX(i), finish.getY(i)];
    // A lamp keeps its plain finish: chips and relief would read as dirt on the light.
    const lamp = glow && Math.max(glow.getX(i), glow.getY(i), glow.getZ(i)) > 0.01;
    const grain = lamp ? GRAIN.none : grainOf(rough, metal, paints.get(keyOf(i)) ?? 0);
    data.set([rough, metal, grain + 1, 1 - (worn[i] as number)], i * 4);
  }
  geometry.setAttribute('aPbr', new THREE.BufferAttribute(data, 4));
  return geometry;
}

let sheet: THREE.DataArrayTexture | null = null;
let loading: Promise<void> | null = null;

async function read(): Promise<THREE.DataArrayTexture> {
  const response = await fetch(`${import.meta.env.BASE_URL}${GRAIN_FILE}`);
  if (!response.ok) throw new Error(`${GRAIN_FILE}: ${response.status}`);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
  const size = image.width / 2;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('no canvas for the grain of objects');
  pen.drawImage(image, 0, 0);
  image.close();
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  const map = new THREE.DataArrayTexture(layersOf(data, size, LAYERS), size, size, LAYERS);
  map.name = 'object-grain';
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

/** Reads the sheet once for the whole game. Without it objects keep their plain finishes; the next call tries again. */
export function loadGrain(): Promise<void> {
  loading ??= Promise.all([read(), readWear()]).then(
    ([map]) => {
      sheet = map;
    },
    (error: unknown) => {
      loading = null;
      console.warn('Objects without grain', error);
    },
  );
  return loading;
}

/** The sheet, once `loadGrain` has read it. */
export const grainSheet = (): THREE.DataArrayTexture | null => sheet;
