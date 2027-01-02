/**
 * Reads Unit K-04 (scripts/forge-hero.mjs): the figure of play, and the finer one of the character screen, which
 * nobody asks for before that screen opens. Both stay loaded once they are there; all users share them.
 */
import * as THREE from 'three/webgpu';
import { loadPackedGltf } from '../../../engine/assets';

export type HeroLevel = 'play' | 'portrait';

export interface HeroMaps {
  readonly color: THREE.Texture;
  /** Red: light that arrives, green: roughness, blue: metal. */
  readonly orm: THREE.Texture;
  /** Red and green: tangent normal, blue: own light. */
  readonly normal: THREE.Texture;
}

export interface HeroFigure {
  /** Drawing pose, in metres. Shared: clone before changing it. `skinIndex` counts as heroPose.json does. */
  readonly geometry: THREE.BufferGeometry;
  readonly maps: HeroMaps;
}

const FILE: Readonly<Record<HeroLevel, string>> = { play: 'k04', portrait: 'k04_portrait' };
const address = (file: string): string => `${import.meta.env.BASE_URL}assets/characters/hero/${file}`;

/** What every place needs of the player, below `public/`. */
export const HERO_FILES: readonly string[] = [
  `${FILE.play}.glb`,
  ...['color', 'orm', 'normal'].map((m) => `maps/${FILE.play}_${m}.webp`),
].map((file) => `assets/characters/hero/${file}`);

/** Decoded away from the main thread, so that a large map does not hold up a frame. */
async function map(file: string, colorSpace: THREE.ColorSpace): Promise<THREE.Texture> {
  const loader = new THREE.ImageBitmapLoader().setOptions({
    imageOrientation: 'from-image',
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const t = new THREE.Texture(await loader.loadAsync(address(file)));
  // As in glTF: the first row of the picture is v = 0.
  t.flipY = false;
  t.colorSpace = colorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

function disposeGltfScene(scene: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const closedImages = new Set<object>();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.geometry) geometries.add(o.geometry);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      if (!mat) continue;
      materials.add(mat);
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) {
    const img = texture.image as { close?: () => void } | null | undefined;
    texture.dispose();
    if (img && typeof img === 'object' && typeof img.close === 'function' && !closedImages.has(img)) {
      closedImages.add(img);
      img.close();
    }
  }
  for (const material of materials) material.dispose();
}

async function body(file: string): Promise<THREE.BufferGeometry> {
  // On demand: parts of the menus know this module, and the start page has no use for a model reader.
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
  ]);
  const { scene } = await loadPackedGltf(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), address(file));
  try {
    let found: THREE.Mesh | undefined;
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) found = o;
    });
    if (!found) throw new Error(`${file} has no mesh`);
    return heroGeometry(found.geometry);
  } finally {
    disposeGltfScene(scene);
  }
}

/** Plain numbers, each in an attribute of its own, under the names the materials use. */
export function heroGeometry(packed: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(packed.index ? packed.index.clone() : null);
  for (const [name, from] of Object.entries(packed.attributes)) {
    const size = from.itemSize;
    const to = new (name === 'skinIndex' ? Uint16Array : Float32Array)(from.count * size);
    for (let i = 0; i < from.count; i++)
      for (let k = 0; k < size; k++) to[i * size + k] = from.getComponent(i, k);
    geometry.setAttribute(name === '_pbr' ? 'pbr' : name, new THREE.BufferAttribute(to, size));
  }
  return geometry;
}

async function load(level: HeroLevel): Promise<HeroFigure> {
  const file = FILE[level];
  const [geometry, color, orm, normal] = await Promise.all([
    body(`${file}.glb`),
    map(`maps/${file}_color.webp`, THREE.SRGBColorSpace),
    map(`maps/${file}_orm.webp`, THREE.NoColorSpace),
    map(`maps/${file}_normal.webp`, THREE.NoColorSpace),
  ]);
  return { geometry, maps: { color, orm, normal } };
}

const asked = new Map<HeroLevel, Promise<HeroFigure>>();
let inPlay: HeroFigure | null = null;

/** The same figure for everybody. One that failed is asked for again the next time. */
export function loadHero(level: HeroLevel): Promise<HeroFigure> {
  let figure = asked.get(level);
  if (!figure) {
    figure = load(level);
    asked.set(level, figure);
    figure.then(
      (f) => {
        if (level === 'play') inPlay = f;
      },
      () => asked.delete(level),
    );
  }
  return figure;
}

/** The figure of play, which the actors wait for before they show anybody. */
export function heroInPlay(): HeroFigure {
  if (!inPlay) throw new Error('K-04 is not loaded yet');
  return inPlay;
}
