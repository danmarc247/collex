/**
 * Packs the weapons that scripts/blender/weapons/forge.py has built and baked: all meshes in one file that the game
 * reads at once, all maps on one sheet, so that every weapon shares one material.
 *   node scripts/forge-arsenal.mjs
 * Writes src/game/view/actors/arsenal/arsenal.kit and public/assets/field/arsenal_{color,relief}[_mid].webp.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const FROM = `${process.env.HOME}/.cache/collex/arsenal`;
const KIT = 'src/game/view/actors/arsenal/arsenal.kit';
const FIELD = 'public/assets/field';
const OIIO_BIN = '/usr/bin/oiiotool';
/** Place of every recipe on the sheet, in tiles. `held` holds what enemies carry, `rig` the machines of support enemies, `marks` the marks of rank. */
const TILE = 768;
const MID_TILE = 512;
const SHEET = {
  rifle: [0, 0],
  shotgun: [1, 0],
  halberd: [2, 0],
  baton: [0, 1],
  proptool: [1, 1],
  held: [2, 1],
  rig: [3, 0],
  marks: [3, 1],
};
const [WIDE, HIGH] = [4, 2];

// Readers: src/game/view/actors/arsenal/unpack.ts. All high bytes before all low bytes, numbers as steps: packs best.
const halves = (numbers) => Buffer.from([...numbers.map((n) => n >> 8), ...numbers.map((n) => n & 255)]);
const steps8 = (numbers) => Buffer.from(numbers.map((n, i) => (n - (numbers[i - 1] ?? 0)) & 255));
const steps16 = (numbers) =>
  halves(
    numbers.map((n, i) => {
      const step = ((n - (numbers[i - 1] ?? 0)) << 16) >> 16;
      return ((step << 1) ^ (step >> 31)) & 0xffff;
    }),
  );

/** One table for all recipes, by name: a recipe baked earlier may know fewer paints. */
const paints = new Map();
const models = {};
const tiles = { color: [], relief: [] };
const tilesMid = { color: [], relief: [] };
let triangles = 0;
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-arsenal-'));
const resizeTile = (src, size, tag) => {
  const dst = path.join(tmpDir, `${tag}_${size}.png`);
  execFileSync(OIIO_BIN, [src, '--resize:filter=blackman-harris', `${size}x${size}`, '-o', dst], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return sharp(dst).removeAlpha().raw().toBuffer();
};
try {
  for (const [recipe, [left, top]] of Object.entries(SHEET)) {
    const dir = `${FROM}/${recipe}`;
    if (!fs.existsSync(`${dir}/game.json`)) {
      console.warn(`${recipe} is not built yet`);
      continue;
    }
    const game = JSON.parse(fs.readFileSync(`${dir}/game.json`, 'utf8'));
    for (const [name, ...of] of game.paints) paints.set(name, of);
    const names = [...paints.keys()];
    const paintOf = game.paints.map(([name]) => names.indexOf(name));
    for (const [key, { corners, faces }] of Object.entries(game.models)) {
      // Corners in the order of their first use, so that a triangle needs only small numbers.
      const order = [...new Set(faces)];
      const rank = new Map(order.map((corner, i) => [corner, i]));
      const column = (read) => order.map((i) => read(corners[i]));
      const onSheet = (v, tile, tiles) => Math.min(Math.round(((v / 65535 + tile) / tiles) * 8192), 8191);
      const rows = [
        ...[0, 1, 2].map((k) => steps16(column((c) => c[k]))), // place in tenths of a millimetre
        ...[3, 4, 5, 8].map((k) => steps8(column((c) => (k === 8 ? paintOf[c[8]] : c[k])))), // normal, paint
        steps16(column((c) => onSheet(c[6], left, WIDE))),
        steps16(column((c) => onSheet(c[7], top, HIGH))),
      ];
      let next = 0;
      const back = faces.map((corner) => {
        const own = rank.get(corner);
        const distance = next - own;
        if (own === next) next++;
        return distance;
      });
      models[key] = [Buffer.concat(rows).toString('base64'), halves(back).toString('base64')];
      triangles += faces.length / 3;
      console.log(`${key}: ${faces.length / 3} triangles, ${corners.length} corners`);
    }
    for (const [target, size] of [
      [tiles, TILE],
      [tilesMid, MID_TILE],
    ]) {
      const at = { left: left * size, top: top * size };
      const [color, relief, rough] = await Promise.all(
        ['color', 'relief', 'rough'].map((f) => resizeTile(`${dir}/${f}.png`, size, `${recipe}_${f}`)),
      );
      // Red and green: tangent normal, blue: roughness.
      for (let i = 2; i < relief.length; i += 3) relief[i] = rough[i];
      target.color.push({ input: color, raw: { width: size, height: size, channels: 3 }, ...at });
      target.relief.push({ input: relief, raw: { width: size, height: size, channels: 3 }, ...at });
    }
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
const plain = { color: { r: 40, g: 44, b: 48 }, relief: { r: 128, g: 128, b: 128 } };
for (const [suffix, size, set, qualities] of [
  ['', TILE, tiles, { color: 55, relief: 40 }],
  ['_mid', MID_TILE, tilesMid, { color: 50, relief: 36 }],
]) {
  for (const kind of ['color', 'relief']) {
    const file = `${FIELD}/arsenal_${kind}${suffix}.webp`;
    await sharp({
      create: { width: WIDE * size, height: HIGH * size, channels: 3, background: plain[kind] },
    })
      .composite(set[kind])
      .removeAlpha() // composite adds one
      .webp({ quality: qualities[kind], effort: 6, smartSubsample: true })
      .toFile(file);
    console.log(file, `${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
  }
}
fs.mkdirSync('src/game/view/actors/arsenal', { recursive: true });
const kitText = `${JSON.stringify({ paints: [...paints].map(([name, of]) => [name, ...of]), models })}\n`;
if (!fs.existsSync(KIT) || fs.readFileSync(KIT, 'utf8') !== kitText) {
  fs.writeFileSync(KIT, kitText);
}
console.log(KIT, `${(fs.statSync(KIT).size / 1024).toFixed(0)} KB, ${triangles} triangles`);
