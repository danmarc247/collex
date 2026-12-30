/**
 * Puts the outlines on one board with their ideas, and measures how much any two weapons cover each other.
 *   node scripts/blender/impossible/board.mjs <folder of sheet.py> <picture>
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [folder, target] = process.argv.slice(2);
const facts = Object.assign(
  {},
  ...fs
    .readdirSync(folder)
    .filter((f) => /^shapes-.*json$/.test(f))
    .map((f) => JSON.parse(fs.readFileSync(path.join(folder, f), 'utf8'))),
);
const KINDS = {
  halberd: 'HAMMER',
  baton: 'BATON',
  proptool: 'LAMP AND HORN',
  shotgun: 'SHOTGUN',
  rifle: 'RIFLE',
};
const weapons = Object.keys(facts).filter((i) => facts[i].kind in KINDS);
const file = (id, view = '') => path.join(folder, `${id}${view}.png`);

/** Outline at 6 mm a pixel around the palm, on 320 x 320. */
async function outline(id) {
  const { data, info } = await sharp(file(id)).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  let [x0, x1, y0, y1] = [w, 0, h, 0];
  for (let i = 0; i < w * h; i++)
    if (data[i * c] < 60) {
      const [x, y] = [i % w, Math.floor(i / w)];
      [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
    }
  const { low, high } = facts[id];
  const mm = (high[0] - low[0]) / (x1 - x0 + 1);
  const out = new Uint8Array(320 * 320);
  for (let v = 0; v < 320; v++)
    for (let u = 0; u < 320; u++) {
      const x = Math.round(x0 + ((u - 80) * 6 - low[0]) / mm);
      const y = Math.round(y0 + (high[2] - (240 - v) * 6) / mm);
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && data[(y * w + x) * c] < 60) out[v * 320 + u] = 1;
    }
  return out;
}
const masks = Object.fromEntries(await Promise.all(weapons.map(async (i) => [i, await outline(i)])));
const pairs = [];
weapons.forEach((a, k) => {
  for (const b of weapons.slice(k + 1)) {
    let [both, one, two] = [0, 0, 0];
    masks[a].forEach((v, i) => {
      both += v & masks[b][i];
      one += v;
      two += masks[b][i];
    });
    pairs.push([both / Math.min(one, two), both / (one + two - both), a, b]);
  }
});
pairs.sort((p, q) => q[0] - p[0]);
for (const [small, all, a, b] of pairs.slice(0, 8))
  console.log(
    `${a} / ${b}: ${(small * 100).toFixed(0)} % of the smaller one, ${(all * 100).toFixed(0)} % of both`,
  );

const W = 3000;
const layers = [];
const words = [];
const say = (x, y, text, size, bold = false) =>
  words.push(
    `<text x="${x}" y="${y}" font-family="DejaVu Sans" font-size="${size}" ${bold ? 'font-weight="bold"' : ''}>${text.replace(/&/g, '&amp;')}</text>`,
  );
const wrap = (x, y, text, size, chars) => {
  let line = '';
  let at = y;
  for (const word of `${text} \n`.split(' ')) {
    if (word === '\n' || (line + word).length > chars) {
      say(x, at, line, size);
      at += size * 1.35;
      line = '';
    }
    line += `${word} `;
  }
  return at;
};
const put = async (id, view, x, y, w, h) =>
  layers.push({ input: await sharp(file(id, view)).resize(w, h).toBuffer(), left: x, top: y });
let y = 30;
for (const [kind, title] of Object.entries(KINDS)) {
  const tall = !['shotgun', 'rifle'].includes(kind);
  say(40, y + 34, title, 34, true);
  const cells = weapons.filter((i) => facts[i].kind === kind).sort((a, b) => facts[a].tier - facts[b].tier);
  const h = tall ? 580 : 680;
  for (const [n, id] of cells.entries()) {
    const x = 40 + n * 740;
    if (tall) {
      await put(id, '', x, y + 54, 333, h);
      await put(id, '-lit', x + 345, y + 54, 333, h);
    } else {
      await put(id, '', x, y + 54, 700, 322);
      await put(id, '-lit', x, y + 388, 700, 322);
    }
    say(x, y + h + 90, `${facts[id].tier === 5 ? 'LEGENDARY' : 'ARTIFACT'}  ${id}`, 21, true);
    wrap(x, y + h + 120, facts[id].idea, 20, 58);
  }
  y += h + 230;
}
for (const [n, set] of ['legendary', 'artifact'].entries()) {
  const x = 40 + n * 1480;
  say(x, y + 34, `ARMOUR, ${set.toUpperCase()}: added parts over a plain figure`, 32, true);
  await put(`set_${set}`, '', x, y + 54, 400, 696);
  await put(`set_${set}`, '-lit', x + 412, y + 54, 400, 696);
  let at = y + 90;
  for (const id of Object.keys(facts).filter((i) => i.startsWith(set) && facts[i].idea)) {
    say(x + 840, at, facts[id].kind.toUpperCase(), 22, true);
    at = wrap(x + 840, at + 30, facts[id].idea, 21, 44) + 24;
  }
}
y += 790;
fs.mkdirSync(path.dirname(target), { recursive: true });
await sharp({ create: { width: W, height: y, channels: 3, background: '#8f8f95' } })
  .composite([
    ...layers,
    {
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}">${words.join('')}</svg>`,
      ),
    },
  ])
  .png()
  .toFile(target);
