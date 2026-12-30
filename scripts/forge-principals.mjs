/** Run scripts/blender/principals.py first. Only the joint hierarchy and animation clips survive. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const sets = JSON.parse(fs.readFileSync(`${process.env.HOME}/.cache/collex/foundry/principals.json`, 'utf8'));
const folder = 'public/assets/bosses/';
for (const file of fs.readdirSync(folder)) {
  const key = file.slice(5, 7);
  const doc = await io.readBinary(execFileSync('git', ['show', `6ca4bb1f:${folder}${file}`]));
  const root = doc.getRoot();
  const skin = root.listSkins()[0];
  const joints = skin.listJoints().map((j) => j.getName());
  const buffer = root.listBuffers()[0];
  for (const n of root.listNodes()) if (n.getMesh()) n.dispose();
  const input = (type, arr) => doc.createAccessor().setType(type).setBuffer(buffer).setArray(arr);
  for (const [pass, rows] of sets[key].entries()) {
    const name = pass ? 'Luminous inlay' : 'Shell';
    const material = doc
      .createMaterial(name)
      .setMetallicFactor(pass ? 0.1 : 0.56)
      .setRoughnessFactor(pass ? 0.18 : 0.44);
    const geometry = new THREE.BufferGeometry();
    const pos = Float32Array.from(rows.flatMap((r) => r.slice(1, 4)));
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.computeVertexNormals();
    const primitive = doc
      .createPrimitive()
      .setMaterial(material)
      .setAttribute('POSITION', input('VEC3', pos))
      .setAttribute('NORMAL', input('VEC3', geometry.getAttribute('normal').array))
      .setAttribute('TEXCOORD_0', input('VEC2', Float32Array.from(rows.flatMap((r) => r.slice(7)))))
      .setAttribute(
        'JOINTS_0',
        input(
          'VEC4',
          Uint8Array.from(
            rows.flatMap(([bone]) => {
              const index = joints.indexOf(bone);
              if (index < 0) throw Error(bone);
              return [index, 0, 0, 0];
            }),
          ),
        ),
      )
      .setAttribute('WEIGHTS_0', input('VEC4', Float32Array.from(rows.flatMap(() => [1, 0, 0, 0]))));
    if (pass) {
      const color = rows[0].slice(4, 7);
      material.setBaseColorFactor([...color, 1]).setEmissiveFactor(color);
    } else
      primitive.setAttribute('COLOR_0', input('VEC3', Float32Array.from(rows.flatMap((r) => r.slice(4, 7)))));
    root
      .listScenes()[0]
      .addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)).setSkin(skin));
  }
  await doc.transform(
    prune({ keepAttributes: true }),
    weld(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15 }),
  );
  await io.write(folder + file, doc);
}
