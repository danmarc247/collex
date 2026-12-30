/** Bake one shared finish for all four counters and their three operators. Keep limb positions in metres. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const mode = process.argv[2] ?? 'stations',
  animated = mode === 'operators';
const { output, palette } = JSON.parse(
  fs.readFileSync(`${process.env.HOME}/.cache/collex/foundry/${mode}.json`),
);
const size = 1024,
  raw = { width: size, height: size, channels: 3 },
  count = 6;
if (palette.length > count ** 2) throw Error('Palette overflow');
const sample = (name) =>
  sharp(`public/assets/field/${name}.webp`).resize(size, size).removeAlpha().raw().toBuffer();
const grit = await sample('press'),
  grain = await sample('alloy');
const layers = Array.from({ length: 4 }, () => Buffer.alloc(size * size * 3));
const byte = (x) => Math.min(255, Math.max(0, Math.round(x)));
for (let i = 0; i < size * size; i++) {
  const j = 3 * i;
  const cell =
    Math.floor(((i % size) * count) / size) + count * Math.floor((Math.floor(i / size) * count) / size);
  const [rgb, r, m, light] = palette[cell] ?? palette[0];
  for (let k = 0; k < 3; k++) {
    const c = (rgb >> ((2 - k) * 8)) & 255;
    layers[0][j + k] = byte(
      animated
        ? c * (0.87 + grit[j] / 1080) + grit[j + 1] * 0.052
        : c * (0.68 + grit[j] / 437) + grit[j + 1] * 0.135 + grit[j + 2] * 0.27,
    );
    layers[3][j + k] = byte(c * Math.min(light, 0.87));
  }
  layers[1][j] = 255;
  layers[1][j + 1] = byte(r * 255 + grain[j + 2] * 0.72 - 72);
  layers[1][j + 2] = byte(m * 255);
  layers[2][j] = byte(128 + (grain[j] - 128) * 0.64);
  layers[2][j + 1] = byte(128 + (grain[j + 1] - 128) * 0.64);
  layers[2][j + 2] = 255;
}
const images = await Promise.all(
  layers.map((data, i) =>
    sharp(data, { raw })
      .webp({ quality: [81, 67, 72, 86][i] })
      .toBuffer(),
  ),
);
for (const [id, parts] of Object.entries(output)) {
  const file = `public/assets/${animated ? 'characters' : 'props'}/${id}.glb`;
  const doc = animated
    ? await io.readBinary(execFileSync('git', ['show', `6ca4bb1f:${file}`], { maxBuffer: 4000000 }))
    : new Document();
  const root = doc.getRoot(),
    scene = root.listScenes()[0] ?? doc.createScene(id);
  const skin = root.listSkins()[0];
  const joints = skin?.listJoints().map((j) => j.getName());
  const buffer = root.listBuffers()[0] ?? doc.createBuffer();
  for (const n of root.listNodes()) if (n.getMesh()) n.dispose();
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const [pigment, orm, normal, emission] = images.map((img, i) =>
    doc.createTexture(['Transfer', 'Finish', 'Burr', 'LED'][i]).setImage(img).setMimeType('image/webp'),
  );
  const surface = doc
    .createMaterial('Service')
    .setBaseColorTexture(pigment)
    .setNormalTexture(normal)
    .setMetallicRoughnessTexture(orm);
  const lit = (animated ? surface.clone() : surface)
    .setName('Instrument')
    .setEmissiveTexture(emission)
    .setEmissiveFactor([1, 1, 1]);
  const input = (type, arr) => doc.createAccessor().setType(type).setBuffer(buffer).setArray(arr);
  for (const [name, rows] of Object.entries(parts)) {
    const g = new THREE.BufferGeometry();
    const pos = Float32Array.from(rows.flatMap((r) => r.slice(0, 3)));
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const uv = Float32Array.from(
      rows.flatMap((r) => {
        const mat = r[3],
          scale = animated ? 1.12 : 0.72;
        return [
          ((mat % count) + 0.5 + 0.42 * Math.tanh(r[5] * scale)) / count,
          (Math.floor(mat / count) + 0.5 - 0.42 * Math.tanh((r[6] - 0.87) * scale)) / count,
        ];
      }),
    );
    const p = doc
      .createPrimitive()
      .setMaterial(name.endsWith('_lit') ? lit : surface)
      .setAttribute('POSITION', input('VEC3', pos))
      .setAttribute('NORMAL', input('VEC3', g.getAttribute('normal').array))
      .setAttribute('TEXCOORD_0', input('VEC2', uv))
      .setAttribute('COLOR_0', input('VEC3', Float32Array.from(rows.flatMap((r) => [r[4], r[4], r[4]]))));
    if (animated)
      p.setAttribute(
        'JOINTS_0',
        input(
          'VEC4',
          Uint8Array.from(
            rows.flatMap((r) => {
              const index = joints.indexOf(r[7]);
              if (index < 0) throw Error(r[7]);
              return [index, 0, 0, 0];
            }),
          ),
        ),
      ).setAttribute('WEIGHTS_0', input('VEC4', Float32Array.from(rows.flatMap(() => [1, 0, 0, 0]))));
    const node = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p));
    if (animated) node.setSkin(skin);
    scene.addChild(node);
  }
  await doc.transform(prune({ keepAttributes: true }), weld());
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(file, doc);
  console.log(id, fs.statSync(file).size);
}
