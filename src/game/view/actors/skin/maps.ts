/** The two maps of one body (scripts/blender/figure_bake.py) and the library, ready to draw. */
import * as THREE from 'three/webgpu';
import { loadLibrary } from './library';

export interface FigureSkin {
  /** Red and green: tangent normal, blue: stencil. */
  readonly normal: THREE.Texture;
  /** Red: light that arrives, green: worn to the bare material, blue: dirt. */
  readonly mask: THREE.Texture;
  readonly library: THREE.DataArrayTexture;
  /** Both maps are arrays with a layer per body. Its number, times the count of materials, is added to `SKIN.x`. */
  readonly stacked?: boolean;
  dispose(): void;
}

let loader: THREE.TextureLoader | null = null;

export const skinFiles = (id: string): readonly string[] => [
  `assets/enemies/maps/${id}_normal.webp`,
  `assets/enemies/maps/${id}_mask.webp`,
];

async function map(file: string): Promise<THREE.Texture> {
  loader ??= new THREE.TextureLoader();
  const t = await loader.loadAsync(`${import.meta.env.BASE_URL}${file}`);
  // As in glTF: the first row of the picture is v = 0.
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}

export async function loadSkin(id: string): Promise<FigureSkin> {
  const [normal, mask, library] = await Promise.all([
    ...(skinFiles(id).map(map) as [Promise<THREE.Texture>, Promise<THREE.Texture>]),
    loadLibrary(),
  ]);
  return {
    normal,
    mask,
    library,
    dispose() {
      normal.dispose();
      mask.dispose();
    },
  };
}
