import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Loads a model the build may have packed with gzip (scripts/vite-packAnims.mjs). The animation banks
 * are mostly JSON text, a seventh of the size when packed, and hosts do not pack model files on the
 * way. The first bytes tell, so the same address works for the plain file of the dev server, too.
 */
export async function loadPackedGltf(loader: GLTFLoader, url: string): Promise<GLTF> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return loader.parseAsync(await unpack(await response.arrayBuffer()), '');
}

export async function unpack(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const [a, b] = new Uint8Array(bytes, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return bytes;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
