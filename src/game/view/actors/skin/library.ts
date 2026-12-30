/**
 * The materials that all textured figures share: ten tiles in one texture array, chosen per piece by its layer
 * (scripts/blender/figure_materials.json has the order). Red and green: tangent normal, blue: neutral value
 * around 0.5, alpha: roughness around 0.5. The file is a sheet with one row per layer, normal and value on the
 * left, roughness on the right, because pictures with alpha lose their colour where alpha is 0.
 */
import * as THREE from 'three/webgpu';

export const LAYERS = [
  'forged',
  'brushed',
  'painted',
  'ceramic',
  'bone',
  'rubber',
  'cloth',
  'oxide',
  'slag',
  'sinew',
] as const;

export const LIBRARY_FILE = 'assets/enemies/maps/library.webp';

/** Reorders the sheet into layers. */
export function layersOf(sheet: Uint8ClampedArray, size: number, count: number): Uint8Array {
  const out = new Uint8Array(size * size * count * 4);
  const row = size * 2 * 4;
  for (let y = 0; y < size * count; y++)
    for (let x = 0; x < size; x++) {
      const from = y * row + x * 4;
      const to = (y * size + x) * 4;
      out[to] = sheet[from] as number;
      out[to + 1] = sheet[from + 1] as number;
      out[to + 2] = sheet[from + 2] as number;
      out[to + 3] = sheet[from + size * 4] as number;
    }
  return out;
}

async function read(): Promise<THREE.DataArrayTexture> {
  const response = await fetch(`${import.meta.env.BASE_URL}${LIBRARY_FILE}`);
  if (!response.ok) throw new Error(`${LIBRARY_FILE}: ${response.status}`);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
  const size = image.width / 2;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('no canvas for the material library');
  g.drawImage(image, 0, 0);
  image.close();
  const { data } = g.getImageData(0, 0, canvas.width, canvas.height);
  const map = new THREE.DataArrayTexture(layersOf(data, size, LAYERS.length), size, size, LAYERS.length);
  map.name = 'figure-library';
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

let shared: Promise<THREE.DataArrayTexture> | null = null;
/** One for the whole game; it stays loaded. A failed read is tried again. */
export function loadLibrary(): Promise<THREE.DataArrayTexture> {
  shared ??= read().catch((error: unknown) => {
    shared = null;
    throw error;
  });
  return shared;
}
