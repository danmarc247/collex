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
/** Place of every recipe on the sheet, in tiles. `held` holds what enemies carry, `rig` the support machines. */
const TILE = 512;
const SHEET = {
  rifle: [0, 0],
  shotgun: [1, 0],
  halberd: [2, 0],
  baton: [0, 1],
  proptool: [1, 1],
  held: [2, 1],
};
const [WIDE, HIGH] = [3, 2];

const paints = {};
const models = {};
const tiles = { color: [], relief: [] };
let triangles = 0;
for (const [recipe, [column, row]] of Object.entries(SHEET)) {
  const dir = `${FROM}/${recipe}`;
  if (!fs.existsSync(`${dir}/game.json`)) {
    console.warn(`${recipe} is not built yet`);
    continue;
  }
  const game = JSON.parse(fs.readFileSync(`${dir}/game.json`, 'utf8'));
  game.paints.forEach(([name, ...of], i) => {
    paints[i] = [name, ...of];
  });
  for (const [key, { corners, faces }] of Object.entries(game.models)) {
    // 14 bytes per corner: place in tenths of a millimetre, normal, place on the sheet, paint.
    const data = Buffer.alloc(corners.length * 14);
    corners.forEach(([x, y, z, nx, ny, nz, u, v, paint], i) => {
      const o = i * 14;
      for (const [k, n] of [x, y, z].entries()) data.writeInt16LE(n, o + k * 2);
      for (const [k, n] of [nx, ny, nz].entries()) data.writeInt8(n, o + 6 + k);
      data.writeUInt8(paint, o + 9);
      data.writeUInt16LE(Math.round((u + column * 65535) / WIDE), o + 10);
      data.writeUInt16LE(Math.round((v + row * 65535) / HIGH), o + 12);
    });
    const index = Buffer.alloc(faces.length * 2);
    for (const [i, n] of faces.entries()) index.writeUInt16LE(n, i * 2);
    models[key] = [data.toString('base64'), index.toString('base64')];
    triangles += faces.length / 3;
    console.log(`${key}: ${faces.length / 3} triangles, ${corners.length} corners`);
  }
  const at = { left: column * TILE, top: row * TILE };
  const small = (file) => sharp(`${dir}/${file}.png`).resize(TILE, TILE, { kernel: 'cubic' }).removeAlpha();
  tiles.color.push({ input: await small('color').png().toBuffer(), ...at });
  const [relief, rough] = await Promise.all(['relief', 'rough'].map((f) => small(f).raw().toBuffer()));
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
      .webp({ quality: kind === 'color' ? 58 : 44, effort: 6, smartSubsample: true })
      .toFile(file);
    console.log(file, `${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
  }
}
fs.mkdirSync('src/game/view/actors/arsenal', { recursive: true });
fs.writeFileSync(KIT, `${JSON.stringify({ paints: Object.values(paints), models })}\n`);
console.log(KIT, `${(fs.statSync(KIT).size / 1024).toFixed(0)} KB, ${triangles} triangles`);
