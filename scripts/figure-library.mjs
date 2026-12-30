/**
 * Packs the materials of assets-src/materials/ into the sheet that all textured figures share
 * (src/game/view/actors/skin/library.ts explains its layout). A material counts once materials.json lists it.
 *
 *   node scripts/figure-library.mjs <out.webp> [stand-ins.png]
 *
 * A layer without a material comes from the sheet of stand-ins if one is given, else from its nearest relative.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const FROM = path.join(ROOT, 'assets-src/materials');
const SIZE = 512;
/** Hollows of the tile darken its value and roughen it, bare spots do the opposite. */
const CAVITY = { value: 0.45, rough: 0.12 };
const WEAR = { value: 0.2, rough: 0.16 };
const RELATIVE = {
  brushed: 'forged',
  oxide: 'forged',
  slag: 'forged',
  ceramic: 'painted',
  bone: 'painted',
  rubber: 'painted',
  cloth: 'painted',
};

const [out, standins] = process.argv.slice(2);
if (!out) throw new Error('usage: figure-library.mjs <out.webp> [stand-ins.png]');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const { layers } = read(path.join(ROOT, 'scripts/blender/figure_materials.json'));
const ready = new Set(read(path.join(FROM, 'materials.json')).materials.map((m) => m.name));

const plane = async (name, map, channels) =>
  sharp(path.join(FROM, name, `${map}.webp`))
    .resize(SIZE, SIZE, { kernel: 'lanczos3' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer()
    .then((data) => (channels === 3 ? data : data.filter((_, i) => i % 3 === 0)));
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));

/**
 * The crowd version of a body reads one texel of the library, the first. The tile repeats, so it may start
 * anywhere: it starts at its calmest spot, flat and of middle value.
 */
function calmest(normal, values, middle) {
  let best = { row: 0, column: 0, off: Number.POSITIVE_INFINITY };
  for (let row = 0; row < SIZE; row += 2)
    for (let column = 0; column < SIZE; column += 2) {
      let off = 0;
      for (const [y, x] of [
        [0, 0],
        [0, 2],
        [2, 0],
        [-2, 0],
        [0, -2],
      ]) {
        const i = ((row + y + SIZE) % SIZE) * SIZE + ((column + x + SIZE) % SIZE);
        off +=
          Math.abs(normal[i * 3] / 255 - 0.5) +
          Math.abs(normal[i * 3 + 1] / 255 - 0.5) +
          Math.abs(values[i] - middle);
      }
      if (off < best.off) best = { row, column, off };
    }
  return best;
}

/** Left: normal and value, right: roughness. Both vary around one half. */
async function tile(name) {
  const [normal, grey, rough, cavity, wear] = await Promise.all([
    plane(name, 'normal', 3),
    plane(name, 'grey', 1),
    plane(name, 'roughness', 1),
    plane(name, 'cavity', 1),
    plane(name, 'wear', 1),
  ]);
  const values = new Float64Array(SIZE * SIZE);
  const roughs = new Float64Array(SIZE * SIZE);
  for (let i = 0; i < values.length; i++) {
    const hollow = cavity[i] / 255;
    const bare = wear[i] / 255;
    values[i] = (grey[i] / 255) * (1 - CAVITY.value * hollow) + WEAR.value * bare;
    roughs[i] = rough[i] / 255 + CAVITY.rough * hollow - WEAR.rough * bare;
  }
  const middle = [mean(values), mean(roughs)];
  const first = calmest(normal, values, middle[0]);
  const data = Buffer.alloc(SIZE * 2 * SIZE * 3);
  for (let to = 0; to < values.length; to++) {
    const row = (Math.floor(to / SIZE) + first.row) % SIZE;
    const i = row * SIZE + ((to + first.column) % SIZE);
    const left = (Math.floor(to / SIZE) * SIZE * 2 + (to % SIZE)) * 3;
    data[left] = normal[i * 3];
    data[left + 1] = normal[i * 3 + 1];
    data[left + 2] = byte(values[i] - middle[0] + 0.5);
    data.fill(byte(roughs[i] - middle[1] + 0.5), left + SIZE * 3, left + SIZE * 3 + 3);
  }
  return data;
}

const rows = [];
for (const [row, name] of layers.entries()) {
  const top = row * SIZE;
  const from = ready.has(name)
    ? name
    : standins
      ? null
      : ready.has(RELATIVE[name])
        ? RELATIVE[name]
        : 'forged';
  const input = from
    ? await tile(from)
    : await sharp(standins)
        .extract({ left: 0, top, width: SIZE * 2, height: SIZE })
        .removeAlpha()
        .raw()
        .toBuffer();
  rows.push({ input, raw: { width: SIZE * 2, height: SIZE, channels: 3 }, left: 0, top });
  console.log(`${name}: ${from ?? 'stand-in'}`);
}
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
await sharp({ create: { width: SIZE * 2, height: SIZE * layers.length, channels: 3, background: '#808080' } })
  .composite(rows)
  .webp({ quality: 84, smartSubsample: true, effort: 5 })
  .toFile(out);
console.log(`${out}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
