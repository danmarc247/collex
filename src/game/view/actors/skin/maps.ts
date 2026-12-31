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

const mapsIn = (folder: string, id: string): readonly string[] => [
  `assets/${folder}/maps/${id}_normal.webp`,
  `assets/${folder}/maps/${id}_mask.webp`,
];
export const skinFiles = (id: string) => mapsIn('enemies', id);
export const bossSkinFiles = (id: string) => mapsIn('bosses', id);

async function map(file: string): Promise<THREE.Texture> {
  const url = `${import.meta.env.BASE_URL}${file}`;
  let t: THREE.Texture;
  if (typeof createImageBitmap === 'function') {
    // An HTML image can decode synchronously inside WebGPU's first pipeline build.
    const bitmap = new THREE.ImageBitmapLoader().setOptions({
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    });
    const image = await bitmap.loadAsync(url);
    t = new THREE.Texture(image);
    t.needsUpdate = true;
    t.addEventListener('dispose', () => image.close());
  } else {
    loader ??= new THREE.TextureLoader();
    t = await loader.loadAsync(url);
  }
  // As in glTF: the first row of the picture is v = 0.
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}

export async function loadSkin(id: string, files = skinFiles(id)): Promise<FigureSkin> {
  const maps = files.map(map) as [Promise<THREE.Texture>, Promise<THREE.Texture>];
  const [normal, mask, library] = await Promise.all([...maps, loadLibrary()]).catch((error) => {
    for (const texture of maps)
      void texture.then(
        (t) => t.dispose(),
        () => {},
      );
    throw error;
  });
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
