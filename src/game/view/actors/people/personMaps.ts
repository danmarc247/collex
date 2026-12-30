/**
 * The baked maps of people (scripts/blender/figure_bake.py) on one sheet: a row per person, on the left the normal
 * map with the stencils, on the right light, wear and dirt. In memory each map is one texture array with a layer
 * per person, so several people can share one drawing.
 */
import * as THREE from 'three/webgpu';
import { loadLibrary } from '../skin/library';
import type { FigureSkin } from '../skin/maps';

/** Texels of one map. */
export const SHEET = 512;

/** Cuts the sheet into the layers of both maps. */
export function rowsOf(
  sheet: Uint8ClampedArray,
  size: number,
  people: number,
): readonly [Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>] {
  const line = size * 4;
  const maps = [new Uint8Array(line * size * people), new Uint8Array(line * size * people)] as const;
  for (let y = 0; y < size * people; y++)
    for (const [k, map] of maps.entries()) {
      const from = (y * 2 + k) * line;
      map.set(sheet.subarray(from, from + line), y * line);
    }
  return maps;
}

/**
 * Far versions and lamps have no place on the maps: their corners read the first texel. Compressed pictures smear
 * it, so it is written again: `plain` is a surface without relief, wear and dirt.
 */
export function plainCorner(map: Uint8Array, size: number, people: number, plain: readonly number[]): void {
  for (let person = 0; person < people; person++)
    for (const texel of [0, 1, size, size + 1]) map.set(plain, (person * size * size + texel) * 4);
}

function layered(name: string, data: Uint8Array<ArrayBuffer>, people: number): THREE.DataArrayTexture {
  const map = new THREE.DataArrayTexture(data, SHEET, SHEET, people);
  map.name = name;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

/** Reads a sheet below `public/`. */
export async function loadSheet(file: string, people: number): Promise<FigureSkin> {
  const [response, library] = await Promise.all([fetch(`${import.meta.env.BASE_URL}${file}`), loadLibrary()]);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
  const canvas = new OffscreenCanvas(SHEET * 2, SHEET * people);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('no canvas for the maps of people');
  g.drawImage(image, 0, 0);
  image.close();
  const { data } = g.getImageData(0, 0, canvas.width, canvas.height);
  const [normal, mask] = rowsOf(data, SHEET, people);
  plainCorner(normal, SHEET, people, [128, 128, 0, 255]);
  plainCorner(mask, SHEET, people, [255, 0, 0, 255]);
  const skin = {
    normal: layered(`${file} normal`, normal, people),
    mask: layered(`${file} mask`, mask, people),
  };
  return {
    ...skin,
    library,
    stacked: true,
    dispose() {
      skin.normal.dispose();
      skin.mask.dispose();
    },
  };
}
