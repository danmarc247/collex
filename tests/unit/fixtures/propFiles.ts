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

/** Sides of a triangle are cut into this many parts to read its picture. */
const CUTS = 6;

/**
 * The finish of a baked model as the player sees it: its triangles cut small, each piece with the roughness its
 * picture shows there as `finish`, and -1 where it glows. Undefined for a model without pictures.
 */
export async function readBakedFinish(file: string): Promise<THREE.BufferGeometry | undefined> {
  const doc = await open(file);
  const position: number[] = [];
  const finish: number[] = [];
  for (const prim of doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())) {
    const material = prim.getMaterial();
    const [at, uv, index] = [
      prim.getAttribute('POSITION'),
      prim.getAttribute('TEXCOORD_0'),
      prim.getIndices(),
    ];
    const picture = material?.getMetallicRoughnessTexture();
    if (!picture || !at || !uv || !index) return undefined;
    const [rough, light] = await Promise.all([
      sampler(picture),
      sampler(material?.getEmissiveTexture() ?? null),
    ]);
    for (let i = 0; i + 2 < index.getCount(); i += 3) {
      const corners = [0, 1, 2].map((k) => index.getScalar(i + k));
      const [p, t] = [at, uv].map((a) => corners.map((c) => a.getElement(c, [])));
      /** A point given in cuts along two sides. */
      const mix = (of: number[][] | undefined, a: number, b: number) =>
        (of?.[0] ?? []).map(
          (v, k) => v + (((of?.[1]?.[k] ?? 0) - v) * a) / CUTS + (((of?.[2]?.[k] ?? 0) - v) * b) / CUTS,
        );
      for (let a = 0; a < CUTS; a++)
        for (let b = 0; b < CUTS - a; b++)
          for (const piece of [
            [
              [a, b],
              [a + 1, b],
              [a, b + 1],
            ],
            ...(a + b < CUTS - 1
              ? [
                  [
                    [a + 1, b],
                    [a + 1, b + 1],
                    [a, b + 1],
                  ],
                ]
              : []),
          ]) {
            const middle = [0, 1].map((k) => piece.reduce((sum, c) => sum + (c[k] ?? 0), 0) / 3);
            const [u = 0, v = 0] = mix(t, middle[0] ?? 0, middle[1] ?? 0);
            const glows = light(u, v).reduce((sum, x) => sum + x, 0) > 0.35;
            for (const [x = 0, y = 0] of piece) {
              position.push(...mix(p, x, y));
              finish.push(glows ? -1 : (rough(u, v)[1] ?? 0));
            }
          }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('finish', new THREE.Float32BufferAttribute(finish, 1));
  return out;
}

async function open(file: string) {
  await MeshoptDecoder.ready;
  io ??= new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  return io.read(join(ASSETS, file));
}

export async function readFinishes(file: string): Promise<THREE.BufferGeometry> {
  const doc = await open(file);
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
