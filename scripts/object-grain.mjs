/**
 * Packs four materials of assets-src/materials/ into the sheet that furniture and landmarks share
 * (src/game/view/level/harmony/objectGrain.ts). One row per layer: tangent normal and value on the left,
 * roughness on the right. Value and roughness vary around one half, so the sheet has no colour of its own.
 *
 *   node scripts/object-grain.mjs [out.webp]
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const FROM = path.join(ROOT, 'assets-src/materials');
const SIZE = 768;
/** Order of GRAIN in objectGrain.ts. Fine crystals of oxide serve as cast concrete: grey, porous, no cracks. */
const LAYERS = ['rubber', 'painted', 'forged', 'oxide'];
/** Hollows darken the value and roughen it, bare spots do the opposite. */
const CAVITY = { value: 0.5, rough: 0.12 };
const WEAR = { value: 0.22, rough: 0.16 };

const out = process.argv[2] ?? path.join(ROOT, 'public/assets/field/grain.webp');
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
const plane = (name, map) =>
  sharp(path.join(FROM, name, `${map}.webp`))
    .resize(SIZE, SIZE, { kernel: 'lanczos3' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer();

async function row(name, index) {
  const [normal, grey, rough, cavity, wear] = await Promise.all(
    ['normal', 'grey', 'roughness', 'cavity', 'wear'].map((map) => plane(name, map)),
  );
  const at = (map, i) => map[i * 3] / 255;
  const pixels = Array.from({ length: SIZE * SIZE }, (_, i) => i);
  const values = pixels.map(
    (i) => at(grey, i) * (1 - CAVITY.value * at(cavity, i)) + WEAR.value * at(wear, i),
  );
  const roughs = pixels.map((i) => at(rough, i) + CAVITY.rough * at(cavity, i) - WEAR.rough * at(wear, i));
  const [value, roughness] = [mean(values), mean(roughs)];
  const input = Buffer.alloc(SIZE * 2 * SIZE * 3);
  for (const i of pixels) {
    const left = (Math.floor(i / SIZE) * SIZE * 2 + (i % SIZE)) * 3;
    input[left] = normal[i * 3];
    input[left + 1] = normal[i * 3 + 1];
    input[left + 2] = byte(values[i] - value + 0.5);
    input.fill(byte(roughs[i] - roughness + 0.5), left + SIZE * 3, left + SIZE * 3 + 3);
  }
  return { input, raw: { width: SIZE * 2, height: SIZE, channels: 3 }, left: 0, top: index * SIZE };
}

const rows = await Promise.all(LAYERS.map(row));
await sharp({ create: { width: SIZE * 2, height: SIZE * LAYERS.length, channels: 3, background: '#808080' } })
  .composite(rows)
  .webp({ quality: 70, smartSubsample: true, effort: 6 })
  .toFile(out);
console.log(`${out}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
