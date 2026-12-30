/** Reads the vertex finishes of a model file in Node, in the attribute layout of the game's loader. */
import { join, resolve } from 'node:path';
import { type Accessor, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three/webgpu';

const ASSETS = resolve(import.meta.dirname, '../../../public/assets');
let io: NodeIO | undefined;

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
