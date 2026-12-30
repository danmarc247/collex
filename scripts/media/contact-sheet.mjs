/**
 * Builds a labelled grid contact sheet PNG from a JSON manifest of { label, file } entries.
 *   node scripts/media/contact-sheet.mjs <manifest.json> <out.png> [cols=4] [tileW=480] [tileH=240]
 */
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const [manifestPath, outPath, colsArg = '4', wArg = '480', hArg = '240'] = process.argv.slice(2);
if (!manifestPath || !outPath) {
  throw new Error('usage: contact-sheet.mjs <manifest.json> <out.png> [cols] [tileW] [tileH]');
}
const items = JSON.parse(readFileSync(manifestPath, 'utf8'));
const cols = Number(colsArg);
const tileW = Number(wArg);
const tileH = Number(hArg);
const labelH = 30;
const pad = 10;
const rows = Math.max(1, Math.ceil(items.length / cols));
const width = cols * (tileW + pad) + pad;
const height = rows * (tileH + labelH + pad) + pad;

const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const composites = [];
for (let i = 0; i < items.length; i++) {
  const { label, file } = items[i];
  const col = i % cols;
  const row = Math.floor(i / cols);
  const left = pad + col * (tileW + pad);
  const top = pad + row * (tileH + labelH + pad);
  const img = await sharp(file).resize(tileW, tileH, { fit: 'cover' }).png().toBuffer();
  composites.push({ input: img, left, top });
  const svg = Buffer.from(
    `<svg width="${tileW}" height="${labelH}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect width="${tileW}" height="${labelH}" fill="#0a0a0c"/>` +
      `<text x="8" y="20" fill="#f5f5f7" font-family="monospace" font-size="13">${esc(label)}</text>` +
      `</svg>`,
  );
  composites.push({ input: svg, left, top: top + tileH });
}

await sharp({
  create: { width, height, channels: 4, background: { r: 8, g: 8, b: 10, alpha: 1 } },
})
  .composite(composites)
  .png({ compressionLevel: 6 })
  .toFile(outPath);

console.log(`sheet ${outPath}: ${items.length} tiles (${width}x${height})`);
