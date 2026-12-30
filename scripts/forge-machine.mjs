/**
 * Packs a baked machine (scripts/blender/machine_bake.py) as one GLB: one mesh, one material, Meshopt and WebP.
 * node scripts/forge-machine.mjs <id> <public/assets/... .glb> [picture size, 1024] [strength of its light, 1]
 */
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { twoEnds } from './machine-finish.mjs';

const [id, target, size, strength] = process.argv.slice(2);
if (!target) throw Error('usage: forge-machine.mjs <id> <file.glb>');
const from = `${process.env.HOME}/.cache/collex/machines/${id}`;
const SIZE = Number(size ?? 1024);
/** Smaller pictures are for Zones that are nearly full, so they are packed harder as well. */
const LESS = SIZE < 1024 ? 10 : 0;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const read = (name) =>
  sharp(`${from}/${name}.png`)
    .resize(SIZE, SIZE, { kernel: 'cubic' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer();
const [color, rough, metal, normal, glow, ao] = await Promise.all(
  ['color', 'rough', 'metal', 'normal', 'glow', 'ao'].map(read),
);
twoEnds(rough, SIZE);
const pigment = Buffer.alloc(SIZE * SIZE * 3);
const finish = Buffer.alloc(SIZE * SIZE * 3);
for (let i = 0; i < SIZE * SIZE * 3; i += 3) {
  // Hollows stay dark in the colour as well: landmarks draw without an occlusion map.
  const shade = 0.35 + 0.65 * (ao[i] / 255);
  for (let k = 0; k < 3; k++) pigment[i + k] = Math.round(color[i + k] * shade);
  finish[i] = ao[i];
  finish[i + 1] = rough[i];
  finish[i + 2] = metal[i];
}
const raw = { raw: { width: SIZE, height: SIZE, channels: 3 } };
const webp = (data, quality) =>
  sharp(data, raw)
    .webp({ quality: quality - LESS, effort: 6 })
    .toBuffer();

const doc = await io.read(`${from}/mesh.glb`);
doc.createExtension(EXTTextureWebP).setRequired(true);
const picture = async (name, data, quality) =>
  doc
    .createTexture(name)
    .setImage(await webp(data, quality))
    .setMimeType('image/webp');
const surface = doc
  .createMaterial(id)
  .setBaseColorTexture(await picture('Pigment', pigment, 86))
  .setMetallicRoughnessTexture(await picture('Finish', finish, 82))
  .setNormalTexture(await picture('Relief', normal, 90))
  .setEmissiveTexture(await picture('Light', glow, 80))
  .setEmissiveFactor([1, 1, 1])
  .setMetallicFactor(1)
  .setRoughnessFactor(1);
if (Number(strength ?? 1) !== 1)
  surface.setExtension(
    'KHR_materials_emissive_strength',
    doc
      .createExtension(KHRMaterialsEmissiveStrength)
      .createEmissiveStrength()
      .setEmissiveStrength(Number(strength)),
  );
let triangles = 0;
for (const mesh of doc.getRoot().listMeshes())
  for (const p of mesh.listPrimitives()) {
    p.setMaterial(surface);
    triangles += p.getIndices().getCount() / 3;
  }
await doc.transform(
  weld(),
  prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }),
);
await io.write(target, doc);
console.log(`${id}: ${triangles} triangles, ${(fs.statSync(target).size / 1024).toFixed(0)} KB`);
