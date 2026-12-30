/**
 * Packs the weapons that scripts/blender/weapons/forge.py has built and baked: all meshes in one file that the game
 * reads at once, all maps on one sheet, so that every weapon shares one material.
 *   node scripts/forge-arsenal.mjs
 * Writes src/game/view/actors/arsenal/arsenal.kit and public/assets/field/arsenal_{color,relief}[_mid].webp.
 */
import fs from 'node:fs';
import sharp from 'sharp';

const FROM = `${process.env.HOME}/.cache/collex/arsenal`;
const KIT = 'src/game/view/actors/arsenal/arsenal.kit';
const FIELD = 'public/assets/field';
/** Place of every recipe on the sheet, in tiles. `held` holds what enemies carry, `rig` the machines of support enemies, `marks` the marks of rank. */
const TILE = 448;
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
let triangles = 0;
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
  const at = { left: left * TILE, top: top * TILE };
  const small = (file) => sharp(`${dir}/${file}.png`).resize(TILE, TILE, { kernel: 'cubic' }).removeAlpha();
  // Marks of rank are never seen from close up. Half the detail costs a third of the download.
  const plainer = async (file) =>
    recipe === 'marks'
      ? sharp(
          await sharp(`${dir}/${file}.png`)
            .resize(TILE / 2)
            .toBuffer(),
        )
          .resize(TILE, TILE)
          .removeAlpha()
      : small(file);
  tiles.color.push({ input: await (await plainer('color')).png().toBuffer(), ...at });
  const [relief, rough] = await Promise.all(
    ['relief', 'rough'].map(async (f) => (await plainer(f)).raw().toBuffer()),
  );
  // Red and green: tangent normal, blue: roughness.
  for (let i = 2; i < relief.length; i += 3) relief[i] = rough[i];
  tiles.relief.push({ input: relief, raw: { width: TILE, height: TILE, channels: 3 }, ...at });
}
const plain = { color: { r: 40, g: 44, b: 48 }, relief: { r: 128, g: 128, b: 128 } };
for (const [kind, input] of Object.entries(tiles)) {
  const sheet = await sharp({
    create: { width: WIDE * TILE, height: HIGH * TILE, channels: 3, background: plain[kind] },
  })
    .composite(input)
    .removeAlpha() // composite adds one
    .raw()
    .toBuffer();
  for (const [suffix, share] of [
    ['', 1],
    ['_mid', 0.5],
  ]) {
    const file = `${FIELD}/arsenal_${kind}${suffix}.webp`;
    await sharp(sheet, { raw: { width: WIDE * TILE, height: HIGH * TILE, channels: 3 } })
      .resize(WIDE * TILE * share)
      .webp({ quality: kind === 'color' ? 49 : 34, effort: 6, smartSubsample: true })
      .toFile(file);
    console.log(file, `${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
  }
}
fs.mkdirSync('src/game/view/actors/arsenal', { recursive: true });
fs.writeFileSync(
  KIT,
  `${JSON.stringify({ paints: [...paints].map(([name, of]) => [name, ...of]), models })}\n`,
);
console.log(KIT, `${(fs.statSync(KIT).size / 1024).toFixed(0)} KB, ${triangles} triangles`);
