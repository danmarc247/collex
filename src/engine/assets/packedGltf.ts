import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

async function read(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
}

const atlases = new Map<string, Promise<ArrayBuffer>>();
function atlas(url: string) {
  const cached = atlases.get(url);
  if (cached) return cached;
  const pending = read(url).catch((error) => {
    atlases.delete(url);
    throw error;
  });
  atlases.set(url, pending);
  return pending;
}

/** Reassemble the shared station atlas before handing the original bytes to Three. */
export async function restoreModel(bytes: ArrayBuffer, url: string): Promise<ArrayBuffer> {
  const model = await unpack(bytes);
  if (model.byteLength < 24 || new DataView(model).getUint32(0) !== 0x53544e31) return model;
  const id = new TextDecoder().decode(new Uint8Array(model, 4, 16));
  if (!/^[a-f0-9]{16}$/.test(id)) throw new Error('Bad station atlas ID');
  const offset = new DataView(model).getUint32(20, true);
  const maps = await atlas(`${url.slice(0, url.lastIndexOf('/') + 1)}station-${id}.bin`);
  const full = new Uint8Array(model.byteLength - 24 + maps.byteLength);
  full.set(new Uint8Array(model, 24, offset));
  full.set(new Uint8Array(maps), offset);
  full.set(new Uint8Array(model, 24 + offset), offset + maps.byteLength);
  return full.buffer;
}

export async function loadPackedGltf(loader: GLTFLoader, url: string, ownFetch = false): Promise<GLTF> {
  if (!ownFetch && import.meta.env.DEV && !url.includes('/anim_')) return loader.loadAsync(url);
  return loader.parseAsync(await restoreModel(await read(url), url), '');
}

export async function unpack(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const [a, b] = new Uint8Array(bytes, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return bytes;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
