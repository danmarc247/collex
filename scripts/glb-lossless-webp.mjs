/**
 * Turns the PNG pictures inside GLB files into lossless WebP: the same pixels in fewer bytes. Only the
 * pictures change; meshes and clips are copied byte for byte. A picture that would grow stays as it is.
 *
 *   node scripts/glb-lossless-webp.mjs [--write] <file.glb ...>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const pad4 = (n) => (n + 3) & ~3;

function readGlb(bytes) {
  let at = 12;
  let json;
  let bin = Buffer.alloc(0);
  while (at < bytes.length) {
    const size = bytes.readUInt32LE(at);
    const type = bytes.readUInt32LE(at + 4);
    const body = bytes.subarray(at + 8, at + 8 + size);
    if (type === JSON_CHUNK) json = JSON.parse(body.toString('utf8'));
    else if (type === BIN_CHUNK) bin = body;
    at += 8 + size;
  }
  return { json, bin };
}

function writeGlb(json, bin) {
  const text = Buffer.from(JSON.stringify(json));
  const jsonSize = pad4(text.length);
  const out = Buffer.alloc(12 + 8 + jsonSize + 8 + pad4(bin.length), 0);
  out.write('glTF', 0, 'latin1');
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(jsonSize, 12);
  out.writeUInt32LE(JSON_CHUNK, 16);
  out.fill(0x20, 20, 20 + jsonSize);
  text.copy(out, 20);
  out.writeUInt32LE(pad4(bin.length), 20 + jsonSize);
  out.writeUInt32LE(BIN_CHUNK, 24 + jsonSize);
  bin.copy(out, 28 + jsonSize);
  return out;
}

const pixels = async (picture) => {
  const { data, info } = await sharp(picture)
    .ensureAlpha()
    .raw({ depth: 'uchar' })
    .toBuffer({ resolveWithObject: true });
  return { data, size: `${info.width}x${info.height}` };
};

/** The parts of the stored buffer that views read, wherever a view keeps its offset. */
const stored = (view) => {
  const packed = view.extensions?.EXT_meshopt_compression ?? view.extensions?.KHR_meshopt_compression;
  if (packed) return packed;
  return view.buffer === 0 ? view : null;
};

/** Returns the smaller file, or null when nothing can be gained. */
export async function withLosslessWebp(bytes) {
  const { json, bin } = readGlb(bytes);
  const replaced = new Map();
  for (const image of json.images ?? []) {
    if (image.mimeType !== 'image/png' || image.bufferView === undefined) continue;
    const view = json.bufferViews[image.bufferView];
    const png = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    if ((await sharp(png).metadata()).depth !== 'uchar') continue;
    const webp = await sharp(png).webp({ lossless: true, exact: true, effort: 6 }).toBuffer();
    if (webp.length >= png.length) continue;
    const [a, b] = [await pixels(png), await pixels(webp)];
    if (a.size !== b.size || !a.data.equals(b.data)) throw new Error('lossless WebP changed a pixel');
    replaced.set(image.bufferView, webp);
    image.mimeType = 'image/webp';
  }
  if (replaced.size === 0) return null;

  json.textures.forEach((texture) => {
    if (texture.source === undefined || json.images[texture.source].mimeType !== 'image/webp') return;
    texture.extensions = { ...texture.extensions, EXT_texture_webp: { source: texture.source } };
    delete texture.source;
  });
  for (const list of ['extensionsUsed', 'extensionsRequired'])
    json[list] = [...new Set([...(json[list] ?? []), 'EXT_texture_webp'])];

  const parts = [];
  let end = 0;
  const moved = new Map();
  json.bufferViews.forEach((view, i) => {
    const place = stored(view);
    if (!place) return;
    const from = place.byteOffset ?? 0;
    const key = `${from}:${place.byteLength}`;
    const body = replaced.get(i) ?? bin.subarray(from, from + place.byteLength);
    if (!replaced.has(i) && moved.has(key)) {
      place.byteOffset = moved.get(key);
      return;
    }
    if (!replaced.has(i)) moved.set(key, end);
    place.byteOffset = end;
    place.byteLength = body.length;
    parts.push(body, Buffer.alloc(pad4(body.length) - body.length));
    end += pad4(body.length);
  });
  json.buffers[0].byteLength = end;
  const out = writeGlb(json, Buffer.concat(parts));
  return out.length < bytes.length ? out : null;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  let before = 0;
  let after = 0;
  for (const file of args.filter((a) => a !== '--write')) {
    const bytes = readFileSync(file);
    const out = await withLosslessWebp(bytes);
    if (!out) continue;
    before += bytes.length;
    after += out.length;
    console.log(`${file}: ${bytes.length} -> ${out.length}`);
    if (write) writeFileSync(file, out);
  }
  console.log(`total ${before} -> ${after}${write ? '' : ' (dry run)'}`);
}
