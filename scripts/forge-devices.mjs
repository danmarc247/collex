/**
 * Packs a baked row of floor devices (assets-src/machines/devices_*.py, scripts/blender/machine_bake.py) as one GLB:
 * one named mesh per device, standing on the ground at the origin, all with the same material and pictures.
 * node scripts/forge-devices.mjs <foundry|gallery> [output file]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { twoEnds } from './machine-finish.mjs';

/** Names in the order of the recipe, metres between two devices, picture sizes, WebP qualities. */
const SHEETS = {
  foundry: {
    step: 4,
    names: ['post', 'projector'],
    size: 1536,
    light: 1024,
    quality: { pigment: 82, finish: 66, relief: 72, light: 80 },
  },
  gallery: {
    step: 8,
    names: ['archPillar', 'archBeam', 'portalPillar', 'portalHead', 'plinth', 'pedestal', 'console'],
    size: 2048,
    light: 1024,
    quality: { pigment: 76, finish: 28, relief: 54, light: 80 },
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
// AILAB OpenImageIO resamples the original Blender maps without applying a display transform.
const temp = fs.mkdtempSync(join(tmpdir(), 'collex-devices-'));
const read = (name, size) => {
  const filePath = join(temp, `${name}-${size}.png`);
  execFileSync('oiiotool', [
    '--threads',
    '2',
    `${from}/${name}.png`,
    '--resize:filter=blackman-harris',
    `${size}x${size}`,
    '-d',
    'uint8',
    '-o',
    filePath,
  ]);
  return sharp(filePath).removeAlpha().toColourspace('srgb').raw().toBuffer();
};
const pack = (data, size, quality) =>
  sharp(data, { raw: { width: size, height: size, channels: 3 } })
    .webp({ quality, effort: 6 })
    .toBuffer();

const { size, light, quality } = spec;
const [color, ao, rough, metal, normal, glow] = await Promise.all([
  ...['color', 'ao', 'rough', 'metal', 'normal'].map((name) => read(name, size)),
  read('glow', light),
]).finally(() => fs.rmSync(temp, { recursive: true, force: true }));
twoEnds(rough, size);
const finish = Buffer.alloc(size * size * 3);
for (let i = 0; i < finish.length; i += 3) {
  // Hollows stay dark in the colour as well: devices draw without an occlusion map.
  // Keep Finish.r constant (255) since glTF metallicRoughnessTexture reads G/B only; avoids wasting WebP bits on AO noise.
  for (let k = 0; k < 3; k++) color[i + k] = Math.round(color[i + k] * (0.35 + 0.65 * (ao[i] / 255)));
  finish[i] = 255;
  finish[i + 1] = rough[i];
  finish[i + 2] = metal[i];
}

const doc = await io.read(`${from}/mesh.glb`);
doc.createExtension(EXTTextureWebP).setRequired(true);
const picture = async (name, data, side, q) =>
  doc
    .createTexture(name)
    .setImage(await pack(data, side, q))
    .setMimeType('image/webp');
const surface = doc
  .createMaterial('Device')
  .setBaseColorTexture(await picture('Pigment', color, size, quality.pigment))
  .setMetallicRoughnessTexture(await picture('Finish', finish, size, quality.finish))
  .setNormalTexture(await picture('Relief', normal, size, quality.relief))
  .setEmissiveTexture(await picture('Light', glow, light, quality.light))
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
