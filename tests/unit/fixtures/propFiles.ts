/** Reads the vertex finishes of a model file in Node, in the attribute layout of the game's loader. */
import { join, resolve } from 'node:path';
import { type Accessor, NodeIO, type Primitive, type Texture } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three/webgpu';

const ASSETS = resolve(import.meta.dirname, '../../../public/assets');
let io: NodeIO | undefined;

/** Reads a picture at a place given in 0..1, as three numbers in 0..1. */
async function sampler(texture: Texture | null) {
  const bytes = texture?.getImage();
  if (!bytes) return () => [0, 0, 0];
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return (u: number, v: number) => {
    const x = Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width)));
    const y = Math.min(info.height - 1, Math.max(0, Math.floor(v * info.height)));
    const at = (y * info.width + x) * info.channels;
    return [0, 1, 2].map((k) => (data[at + k] ?? 0) / 255);
  };
}

/** A baked model brings its colours as a picture: each corner takes what the picture shows a third of the way in. */
async function readBaked(prim: Primitive, out: Record<string, number[]>): Promise<void> {
  const material = prim.getMaterial();
  const [colour, finish, light] = await Promise.all(
    [
      material?.getBaseColorTexture(),
      material?.getMetallicRoughnessTexture(),
      material?.getEmissiveTexture(),
    ].map((t) => sampler(t ?? null)),
  );
  const [position, uv, index] = [
    prim.getAttribute('POSITION'),
    prim.getAttribute('TEXCOORD_0'),
    prim.getIndices(),
  ];
  if (!position || !uv || !index || !colour || !finish || !light) throw new Error('unreadable baked model');
  const linear = (rgb: number[]) =>
    new THREE.Color().setRGB(rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0, 'srgb').toArray();
  for (let i = 0; i + 2 < index.getCount(); i += 3) {
    const corners = [0, 1, 2].map((k) => index.getScalar(i + k));
    const at = corners.map((c) => uv.getElement(c, [0, 0]));
    const middle = [0, 1].map((k) => at.reduce((sum, p) => sum + (p[k] ?? 0), 0) / 3);
    corners.forEach((c, k) => {
      const [u = 0, v = 0] = [0, 1].map((a) => ((at[k]?.[a] ?? 0) * 2 + (middle[a] ?? 0)) / 3);
      const [, rough = 0, metal = 0] = finish(u, v);
      out.position?.push(...position.getElement(c, []));
      out.color?.push(...linear(colour(u, v)));
      out.aPbr?.push(rough, metal);
      out.aEmissive?.push(...linear(light(u, v)));
    });
  }
}

export async function readFinishes(file: string): Promise<THREE.BufferGeometry> {
  await MeshoptDecoder.ready;
  io ??= new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(join(ASSETS, file));
  const out: Record<string, number[]> = { position: [], color: [], aPbr: [], aEmissive: [] };
  const size: Record<string, number> = { position: 3, color: 3, aPbr: 2, aEmissive: 3 };
  for (const node of doc.getRoot().listNodes())
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      if (!prim.getAttribute('COLOR_0') && prim.getMaterial()?.getBaseColorTexture()) {
        await readBaked(prim, out);
        continue;
      }
      const from: Record<string, Accessor | null> = {
        position: prim.getAttribute('POSITION'),
        color: prim.getAttribute('COLOR_0'),
        aPbr: prim.getAttribute('_PBR'),
        aEmissive: prim.getAttribute('_EMISSIVE'),
      };
      const index = prim.getIndices();
      const count = index?.getCount() ?? from.position?.getCount() ?? 0;
      for (let i = 0; i < count; i++)
        for (const [name, accessor] of Object.entries(from)) {
          if (!accessor) throw new Error(`${file} has no ${name}`);
          const value = accessor.getElement(index?.getScalar(i) ?? i, []);
          out[name]?.push(...value.slice(0, size[name]));
        }
    }
  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries(out))
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(values), size[name] ?? 3));
  return geometry;
}
