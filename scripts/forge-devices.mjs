/**
 * Packs a baked row of floor devices (assets-src/machines/devices_*.py, scripts/blender/machine_bake.py) as one GLB:
 * one named mesh per device, standing on the ground at the origin, all with the same material and pictures.
 * node scripts/forge-devices.mjs <foundry|gallery> [output file]
 */
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { twoEnds } from './machine-finish.mjs';

/** Names in the order of the recipe, metres between two devices, picture sizes. The Zones of Sector II are nearly full. */
const SHEETS = {
  foundry: { step: 4, names: ['post', 'projector'], size: 768, light: 384 },
  gallery: {
    step: 8,
    names: ['archPillar', 'archBeam', 'portalPillar', 'portalHead', 'plinth', 'pedestal', 'console'],
    size: 1024,
    light: 512,
  },
};
const [sheet, out] = process.argv.slice(2);
const spec = SHEETS[sheet];
if (!spec) throw Error(`usage: forge-devices.mjs <${Object.keys(SHEETS).join('|')}> [output file]`);
const from = `${process.env.HOME}/.cache/collex/machines/devices_${sheet}`;
const file = out ?? `public/assets/devices/${sheet}.glb`;

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const read = (name, size) =>
  sharp(`${from}/${name}.png`)
    .resize(size, size, { kernel: 'cubic' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer();
const pack = (data, size, quality) =>
  sharp(data, { raw: { width: size, height: size, channels: 3 } })
    .webp({ quality, effort: 6 })
    .toBuffer();

const { size, light } = spec;
const [color, ao, rough, metal, normal] = await Promise.all(
  ['color', 'ao', 'rough', 'metal', 'normal'].map((name) => read(name, size)),
);
twoEnds(rough, size);
const finish = Buffer.alloc(size * size * 3);
for (let i = 0; i < finish.length; i += 3) {
  // Hollows stay dark in the colour as well: devices draw without an occlusion map.
  for (let k = 0; k < 3; k++) color[i + k] = Math.round(color[i + k] * (0.35 + 0.65 * (ao[i] / 255)));
  finish[i] = ao[i];
  finish[i + 1] = rough[i];
  finish[i + 2] = metal[i];
}

const doc = await io.read(`${from}/mesh.glb`);
doc.createExtension(EXTTextureWebP).setRequired(true);
const picture = async (name, data, side, quality) =>
  doc
    .createTexture(name)
    .setImage(await pack(data, side, quality))
    .setMimeType('image/webp');
const surface = doc
  .createMaterial('Device')
  .setBaseColorTexture(await picture('Pigment', color, size, 74))
  .setMetallicRoughnessTexture(await picture('Finish', finish, size, 40))
  .setNormalTexture(await picture('Relief', normal, size, 48))
  .setEmissiveTexture(await picture('Light', await read('glow', light), light, 80))
  .setEmissiveFactor([1, 1, 1])
  .setMetallicFactor(1)
  .setRoughnessFactor(1);

const [node] = doc
  .getRoot()
  .listNodes()
  .filter((n) => n.getMesh());
const [whole] = node.getMesh().listPrimitives();
const index = whole.getIndices().getArray();
const points = whole.getAttribute('POSITION').getArray();
const buffer = doc.getRoot().listBuffers()[0];
const scene = doc.getRoot().listScenes()[0];
const counts = [];
for (const [k, name] of spec.names.entries()) {
  const kept = [];
  for (let i = 0; i < index.length; i += 3)
    if (Math.round(points[index[i] * 3] / spec.step) === k) kept.push(index[i], index[i + 1], index[i + 2]);
  // Only the corners of this device, moved to the origin.
  const used = [...new Set(kept)];
  const place = new Map(used.map((v, i) => [v, i]));
  const primitive = doc.createPrimitive().setMaterial(surface);
  for (const semantic of ['POSITION', 'NORMAL', 'TEXCOORD_0']) {
    const all = whole.getAttribute(semantic);
    const width = all.getElementSize();
    const values = new Float32Array(used.length * width);
    const source = all.getArray();
    used.forEach((v, i) => {
      for (let c = 0; c < width; c++) values[i * width + c] = source[v * width + c];
      if (semantic === 'POSITION') values[i * width] -= spec.step * k;
    });
    primitive.setAttribute(
      semantic,
      doc.createAccessor().setType(all.getType()).setArray(values).setBuffer(buffer),
    );
  }
  primitive.setIndices(
    doc
      .createAccessor()
      .setType('SCALAR')
      .setArray(new Uint32Array(kept.map((v) => place.get(v))))
      .setBuffer(buffer),
  );
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)));
  counts.push(`${name} ${kept.length / 3}`);
}
node.dispose();
await doc.transform(
  weld(),
  prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }),
);
fs.mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true });
await io.write(file, doc);
console.log(`${file}: ${(fs.statSync(file).size / 1024).toFixed(0)} KB, triangles: ${counts.join(', ')}`);
