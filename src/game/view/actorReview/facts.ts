/** Reads the measurements of the bar straight from a .glb, so the debug view needs no asset tools. */
import type { ModelFacts } from '../actors/modelBar';

export interface FileFacts extends ModelFacts {
  readonly bones: readonly string[];
}

interface Gltf {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: { name?: string; mesh?: number; children?: number[] }[];
  meshes?: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[];
  accessors?: { count: number }[];
  materials?: unknown[];
  skins?: { joints: number[] }[];
  images?: { bufferView?: number; mimeType?: string }[];
  bufferViews?: { byteOffset?: number; byteLength: number }[];
}

const MAGIC = 0x46546c67;

function split(file: ArrayBuffer): { json: Gltf; bin: number } {
  const view = new DataView(file);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('not a .glb file');
  const length = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, length))) as Gltf;
  return { json, bin: 20 + length + 8 };
}

function triangles(json: Gltf): number {
  let sum = 0;
  const visit = (index: number) => {
    const node = json.nodes?.[index];
    for (const p of json.meshes?.[node?.mesh ?? -1]?.primitives ?? [])
      sum += (json.accessors?.[p.indices ?? p.attributes.POSITION]?.count ?? 0) / 3;
    node?.children?.forEach(visit);
  };
  json.scenes?.[json.scene ?? 0]?.nodes?.forEach(visit);
  return Math.round(sum);
}

/** `sizeOf` gives the longest side of one picture in pixels. */
export async function fileFacts(
  file: ArrayBuffer,
  sizeOf: (picture: Blob) => Promise<number>,
): Promise<FileFacts> {
  const { json, bin } = split(file);
  const sizes = (json.images ?? []).map(({ bufferView, mimeType }) => {
    const view = json.bufferViews?.[bufferView ?? -1];
    if (!view) throw new Error('a texture lies outside the file');
    const at = bin + (view.byteOffset ?? 0);
    return sizeOf(new Blob([file.slice(at, at + view.byteLength)], { type: mimeType }));
  });
  const joints = json.skins?.[0]?.joints ?? [];
  return {
    tris: triangles(json),
    materials: json.materials?.length ?? 0,
    maxTexture: Math.max(0, ...(await Promise.all(sizes))),
    bytes: file.byteLength,
    joints: joints.length,
    bones: joints.map((j) => json.nodes?.[j]?.name ?? ''),
  };
}

export async function loadFacts(path: string): Promise<FileFacts> {
  const answer = await fetch(`${import.meta.env.BASE_URL}${path}`);
  if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
  return fileFacts(await answer.arrayBuffer(), async (picture) => {
    const image = await createImageBitmap(picture);
    const side = Math.max(image.width, image.height);
    image.close();
    return side;
  });
}
