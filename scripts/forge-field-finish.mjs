/** Make a linear wear mask. R = solvent and toner, G = chips, B = transfer numbers and registration. */
import sharp from 'sharp';

const path = process.argv[2],
  size = 1024;
const mono = (name) => sharp(`${path}/${name}.png`).greyscale().resize(size, size).raw().toBuffer();
const grit = await mono('12401'),
  cloth = await mono('12407');
const stencil = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
<rect width="100%" height="100%" fill="black"/><g fill="white" font-family="DejaVu Sans Mono">
<text x="54" y="185" font-weight="bold" font-size="90">04</text><text x="62" y="220" font-size="25">K / 7.04</text>
<path d="M56 74h130v10H56zM56 238h130v3H56zM56 246h84v6H56z"/>
<g transform="translate(740 315) rotate(90)"><text font-size="29">IV / Ø 417</text><path d="M0 10h183v3H0zM0 20h113v8H0z"/></g>
<g fill="none" stroke="white"><path stroke-width="8" d="M655 812l42-72 42 72z"/><path stroke-width="3" d="M622 823h153M472 690h36m-18 -18v36"/><circle cx="697" cy="790" r="13" stroke-width="5"/><path d="M820 25v159M824 25v159M891 295v316M898 290v30M221 663v280M216 712v231" stroke-width="2"/></g>
${Array.from({ length: 28 }, (_, i) => `<rect x="${302 + 6 * i}" y="370" width="${((7 * i) % 4) + 1}" height="31"/>`).join('')}
<path d="M326 407h80v6h-80zM321 418h124v2H321z"/>
</g></svg>`);
const letters = await sharp(stencil).removeAlpha().greyscale().raw().toBuffer();
const data = Buffer.alloc(size * size * 3);
for (let i = 0; i < grit.length; i++) {
  const x = i % size,
    y = Math.floor(i / size),
    u = Math.min(x, y, size - x, size - y);
  const f = Math.min(1, u / 28),
    c = cloth[i];
  data[3 * i] = Math.max(0, Math.min(255, 123 + f * ((grit[i] - 122) * 1.6 + (c - 42) * 0.75)));
  data[3 * i + 1] = Math.min(255, c * 1.6);
  data[3 * i + 2] = letters[i] * (c < 27 ? 0.15 : 0.85);
}
await sharp(data, { raw: { width: size, height: size, channels: 3 } })
  .webp({ quality: 92, smartSubsample: true })
  .toFile('public/assets/field/press.webp');
