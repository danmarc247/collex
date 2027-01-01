/**
 * Packs a baked machine (scripts/blender/machine_bake.py) as one GLB: one mesh, one material, Meshopt and WebP.
 * node scripts/forge-machine.mjs <id> <public/assets/... .glb> [picture size, 1024] [strength of its light, 1]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
// Keep full-size UV detail in constrained zones. Spend more bits on the relief than the finish.
const compact = !['biome_cyanotype_arch', 'biome_prism_spire'].includes(id);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
// AILAB OpenImageIO resamples the original Blender maps without applying a display transform.
const temp = fs.mkdtempSync(join(tmpdir(), 'collex-sheet-'));
async function read(name) {
  const file = join(temp, `${name}.png`);
  execFileSync('oiiotool', [
    '--threads',
    '2',
    `${from}/${name}.png`,
    '--resize:filter=blackman-harris',
    `${SIZE}x${SIZE}`,
    '-d',
    'uint8',
    '-o',
    file,
  ]);
  return sharp(file).removeAlpha().toColourspace('srgb').raw().toBuffer();
}
const [color, rough, metal, normal, glow, ao] = await Promise.all(
  ['color', 'rough', 'metal', 'normal', 'glow', 'ao'].map(read),
).finally(() => fs.rmSync(temp, { recursive: true, force: true }));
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
const webp = (data, quality) => sharp(data, raw).webp({ quality, effort: 6 }).toBuffer();

const doc = await io.read(`${from}/mesh.glb`);
doc.createExtension(EXTTextureWebP).setRequired(true);
const picture = async (name, data, quality) =>
  doc
    .createTexture(name)
    .setImage(await webp(data, quality))
    .setMimeType('image/webp');
const surface = doc
  .createMaterial(id)
  .setBaseColorTexture(await picture('Pigment', pigment, compact ? 76 : 86))
  .setMetallicRoughnessTexture(await picture('Finish', finish, compact ? 64 : 82))
  .setNormalTexture(await picture('Relief', normal, compact ? 74 : 90))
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
