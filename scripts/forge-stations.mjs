/**
 * Cuts the baked counters (assets-src/machines/counters.py, scripts/blender/machine_bake.py) into the four station
 * files. All four hold the same pictures in one material, so any number of stations fits into one drawing.
 * node scripts/forge-stations.mjs [output folder]
 */
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const from = `${process.env.HOME}/.cache/collex/machines/counters`;
const to = process.argv[2] ?? 'public/assets/props';
const NAMES = ['salvage_press', 'supply_locker', 'telemetry_rack', 'workbench'];
/** Metres between two counters in the recipe. */
const STEP = 4;
/** Picture sizes; props may have 1,024 at most. */
const SIZE = 1024;
const FINISH_SIZE = 1024;
const LIGHT_SIZE = 512;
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

const [color, shade] = await Promise.all([read('color', SIZE), read('ao', SIZE)]);
for (let i = 0; i < color.length; i++) {
  // Hollows stay dark in the colour as well: stations draw without an occlusion map.
  color[i] = Math.round(color[i] * (0.35 + 0.65 * (shade[i - (i % 3)] / 255)));
}
const [ao, rough, metal, normal, glow] = await Promise.all([
  ...['ao', 'rough', 'metal', 'normal'].map((n) => read(n, FINISH_SIZE)),
  read('glow', LIGHT_SIZE),
]);
const finish = Buffer.alloc(FINISH_SIZE * FINISH_SIZE * 3);
for (let i = 0; i < finish.length; i += 3) {
  finish[i] = ao[i];
  finish[i + 1] = rough[i];
  finish[i + 2] = metal[i];
}
const pictures = {
  Pigment: await pack(color, SIZE, 72),
  Finish: await pack(finish, FINISH_SIZE, 26),
  Relief: await pack(normal, FINISH_SIZE, 40),
  Light: await pack(glow, LIGHT_SIZE, 80),
};

for (const [k, name] of NAMES.entries()) {
  const id = `grit_station_${name}`;
  const doc = await io.read(`${from}/mesh.glb`);
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const picture = (label) => doc.createTexture(label).setImage(pictures[label]).setMimeType('image/webp');
  const surface = doc
    .createMaterial('Service')
    .setBaseColorTexture(picture('Pigment'))
    .setMetallicRoughnessTexture(picture('Finish'))
    .setNormalTexture(picture('Relief'))
    .setEmissiveTexture(picture('Light'))
    .setEmissiveFactor([1, 1, 1])
    .setMetallicFactor(1)
    .setRoughnessFactor(1);
  let triangles = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives()) {
      const position = p.getAttribute('POSITION');
      const points = position.getArray();
      const index = p.getIndices();
      const all = index.getArray();
      const kept = [];
      for (let i = 0; i < all.length; i += 3)
        if (Math.round(points[all[i] * 3] / STEP) === k) kept.push(all[i], all[i + 1], all[i + 2]);
      index.setArray(new Uint32Array(kept));
      const moved = points.slice();
      for (let i = 0; i < moved.length; i += 3) moved[i] -= STEP * k;
      position.setArray(moved);
      p.setMaterial(surface);
      triangles += kept.length / 3;
    }
  for (const node of doc.getRoot().listNodes()) if (node.getMesh()) node.setName(id);
  await doc.transform(
    weld(),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }),
  );
  const file = `${to}/${id}.glb`;
  await io.write(file, doc);
  console.log(`${id}: ${triangles} triangles, ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}
