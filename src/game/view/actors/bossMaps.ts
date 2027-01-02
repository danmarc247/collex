/** The three maps of a boss that was painted like K-04 (scripts/forge-boss.mjs), ready to draw. */
import * as THREE from 'three/webgpu';

export interface BossMaps {
  readonly color: THREE.Texture;
  /** Red: light that arrives, green: roughness, blue: metal. */
  readonly orm: THREE.Texture;
  /** Red and green: tangent normal, blue: own light. */
  readonly normal: THREE.Texture;
}

const KINDS = ['color', 'orm', 'normal'] as const;

/** Addresses of the maps, from the folder of the game on. */
export const bossMapFiles = (id: string): readonly string[] =>
  KINDS.map((kind) => `assets/bosses/maps/${id}_${kind}.webp`);

/** Decoded away from the main thread, so that a large map does not hold up a frame. */
async function map(file: string, colorSpace: THREE.ColorSpace, size?: number): Promise<THREE.Texture> {
  const loader = new THREE.ImageBitmapLoader().setOptions({
    imageOrientation: 'from-image',
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
    ...(size ? { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' } : {}),
  });
  const image = await loader.loadAsync(`${import.meta.env.BASE_URL}${file}`);
  const t = new THREE.Texture(image);
  // As in glTF: the first row of the picture is v = 0.
  t.flipY = false;
  t.colorSpace = colorSpace;
  t.anisotropy = 4;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  t.addEventListener('dispose', () => image.close());
  return t;
}

/** `size`: edge length to shrink them to, for the low tiers. */
export async function loadBossMaps(id: string, size?: number): Promise<BossMaps> {
  const [color, orm, normal] = bossMapFiles(id) as [string, string, string];
  const [a, b, c] = await Promise.all([
    map(color, THREE.SRGBColorSpace, size),
    map(orm, THREE.NoColorSpace, size),
    map(normal, THREE.NoColorSpace, size),
  ]);
  return { color: a, orm: b, normal: c };
}
