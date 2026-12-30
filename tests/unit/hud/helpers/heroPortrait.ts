import * as THREE from 'three/webgpu';
import { modelReader } from '../../../../scripts/asset-lint.mjs';
import type { HeroFigure } from '../../../../src/game/view/actors/heroFile';

/** The shipped portrait, read without a browser. */
export async function heroPortrait(): Promise<HeroFigure> {
  const doc = await (await modelReader()).read('public/assets/characters/hero/k04_portrait.glb');
  const primitive = doc.getRoot().listMeshes()[0]?.listPrimitives()[0];
  const geometry = new THREE.BufferGeometry();
  for (const [from, to, size] of [
    ['POSITION', 'position', 3],
    ['NORMAL', 'normal', 3],
    ['TEXCOORD_0', 'uv', 2],
    ['JOINTS_0', 'skinIndex', 4],
    ['WEIGHTS_0', 'skinWeight', 4],
  ] as const) {
    const source = primitive?.getAttribute(from);
    if (!source) throw new Error(`no ${from}`);
    const flat = Array.from({ length: source.getCount() }, (_, i) => source.getElement(i, [])).flat();
    geometry.setAttribute(to, new THREE.BufferAttribute(new Float32Array(flat), size));
  }
  const map = new THREE.Texture();
  return { geometry, maps: { color: map, orm: map, normal: map } };
}
