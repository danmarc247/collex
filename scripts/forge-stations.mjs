/**
 * Packs the four individually baked counters (assets-src/machines/counters.py, scripts/blender/machine_bake.py
 * with SLICE_INDEX=0..3 SLICE_STEP=4) into the four station files, each holding its own full 1,024 px sheet.
 * node scripts/forge-stations.mjs [output folder]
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

const baseDir = `${process.env.HOME}/.cache/collex/machines`;
const to = process.argv[2] ?? 'public/assets/props';
const NAMES = ['salvage_press', 'supply_locker', 'telemetry_rack', 'workbench'];
/** Picture sizes; props may have 1,024 at most. */
const SIZE = 1024;
const FINISH_SIZE = 1024;
const LIGHT_SIZE = 1024;
const QUALITY = { pigment: 80, finish: 62, relief: 70, light: 80 };
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const pack = (data, size, quality) =>
  sharp(data, { raw: { width: size, height: size, channels: 3 } })
    .webp({ quality, effort: 6 })
    .toBuffer();

// AILAB OpenImageIO resamples the original Blender maps without applying a display transform.
const temp = fs.mkdtempSync(join(tmpdir(), 'collex-stations-'));
let totalBytes = 0;
try {
  for (const [k, name] of NAMES.entries()) {
    const from = `${baseDir}/counters_${k}`;
    const read = (map, size) => {
      const file = join(temp, `${k}-${map}-${size}.png`);
      execFileSync('oiiotool', [
        '--threads',
        '2',
        `${from}/${map}.png`,
        '--resize:filter=blackman-harris',
        `${size}x${size}`,
        '-d',
        'uint8',
        '-o',
        file,
      ]);
      return sharp(file).removeAlpha().toColourspace('srgb').raw().toBuffer();
    };
    const [color, ao, rough, metal, normal, glow] = await Promise.all([
      read('color', SIZE),
      read('ao', FINISH_SIZE),
      read('rough', FINISH_SIZE),
      read('metal', FINISH_SIZE),
      read('normal', FINISH_SIZE),
      read('glow', LIGHT_SIZE),
    ]);
    const finish = Buffer.alloc(FINISH_SIZE * FINISH_SIZE * 3);
    for (let i = 0; i < color.length; i += 3) {
      // Hollows stay dark in the colour as well: stations draw without an occlusion map.
      const shade = 0.35 + 0.65 * (ao[i] / 255);
      for (let c = 0; c < 3; c++) color[i + c] = Math.round(color[i + c] * shade);
      finish[i] = ao[i];
      finish[i + 1] = rough[i];
      finish[i + 2] = metal[i];
    }
    const id = `grit_station_${name}`;
    const doc = await io.read(`${from}/mesh.glb`);
    doc.createExtension(EXTTextureWebP).setRequired(true);
    const picture = async (label, data, size, q) =>
      doc
        .createTexture(label)
        .setImage(await pack(data, size, q))
        .setMimeType('image/webp');
    const surface = doc
      .createMaterial('Service')
      .setBaseColorTexture(await picture('Pigment', color, SIZE, QUALITY.pigment))
      .setMetallicRoughnessTexture(await picture('Finish', finish, FINISH_SIZE, QUALITY.finish))
      .setNormalTexture(await picture('Relief', normal, FINISH_SIZE, QUALITY.relief))
      .setEmissiveTexture(await picture('Light', glow, LIGHT_SIZE, QUALITY.light))
      .setEmissiveFactor([1, 1, 1])
      .setMetallicFactor(1)
      .setRoughnessFactor(1);
    let triangles = 0;
    for (const mesh of doc.getRoot().listMeshes())
      for (const p of mesh.listPrimitives()) {
        p.setMaterial(surface);
        triangles += p.getIndices().getCount() / 3;
      }
    for (const node of doc.getRoot().listNodes()) if (node.getMesh()) node.setName(id);
    await doc.transform(
      weld(),
      prune(),
      meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }),
    );
    const file = `${to}/${id}.glb`;
    await io.write(file, doc);
    const sizeBytes = fs.statSync(file).size;
    totalBytes += sizeBytes;
    console.log(`${id}: ${triangles} triangles, ${(sizeBytes / 1024).toFixed(0)} KB`);
  }
  console.log(`total: ${(totalBytes / 1024).toFixed(0)} KB`);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
