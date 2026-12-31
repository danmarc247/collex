/** Compile Blender castings to Meshopt GLBs with per-vertex baked pigment, occlusion and light. */
import fs from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const folder = process.argv[2];
const { output, palette } = JSON.parse(
  fs.readFileSync(`${process.env.HOME}/.cache/collex/foundry/${folder}.json`),
);
// `objects` carries soft normals of its own and ships beside the other props.
const path = `public/assets/${folder === 'objects' ? 'props' : folder}/`;
const paints = palette.map(([hex]) => new THREE.Color(hex).toArray());
for (const [id, { body }] of Object.entries(output)) {
  if (process.argv.length > 3 && !process.argv.slice(3).includes(id)) continue;
  if (body.length > 9000) throw Error(`${id} exceeds prop mesh budget`);
  const doc = new Document();
  const buffer = doc.createBuffer();
  const g = new THREE.BufferGeometry();
  const attr = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
  const pos = Float32Array.from(body.flatMap((row) => row.slice(0, 3)));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const p = doc
    .createPrimitive()
    .setMaterial(doc.createMaterial('Burnished').setMetallicFactor(0.44).setRoughnessFactor(0.47))
    .setAttribute('POSITION', attr('VEC3', pos))
    .setAttribute(
      'NORMAL',
      attr(
        'VEC3',
        body[0].length > 8
          ? Float32Array.from(body.flatMap((r) => r.slice(8)))
          : g.getAttribute('normal').array,
      ),
    )
    .setAttribute('TEXCOORD_0', attr('VEC2', Float32Array.from(body.flatMap((r) => r.slice(5, 7)))))
    .setAttribute(
      'COLOR_0',
      attr('VEC3', Float32Array.from(body.flatMap((r) => paints[r[3]].map((c) => c * r[4])))),
    )
    .setAttribute('_PBR', attr('VEC2', Float32Array.from(body.flatMap((r) => palette[r[3]].slice(1, 3)))))
    .setAttribute(
      '_EMISSIVE',
      attr('VEC3', Float32Array.from(body.flatMap((r) => paints[r[3]].map((c) => c * palette[r[3]][3])))),
    );
  doc.createScene(id).addChild(doc.createNode(id).setMesh(doc.createMesh(id).addPrimitive(p)));
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15 }));
  await io.write(`${path + id}.glb`, doc);
}
