/** Lossless production transport. Authoring GLBs remain usable in ordinary tools. */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

// Four machines use the same embedded WebP atlas. Share the contiguous byte range,
// including alignment padding. The browser restores the original GLB before parsing.
function splitAtlas(bytes, dir) {
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString('utf8', 20, end));
  const images = doc.images.map((i) => doc.bufferViews[i.bufferView]);
  const start = end + 8 + Math.min(...images.map((v) => v.byteOffset ?? 0));
  const stop = end + 8 + Math.max(...images.map((v) => (v.byteOffset ?? 0) + v.byteLength));
  const block = bytes.subarray(start, stop);
  const id = createHash('sha256').update(block).digest('hex').slice(0, 16);
  writeFileSync(join(dir, `station-${id}.bin`), block);
  const header = Buffer.alloc(24);
  header.write(`STN1${id}`);
  header.writeUInt32LE(start, 20);
  return Buffer.concat([header, bytes.subarray(0, start), bytes.subarray(stop)]);
}

/** @param {string} outDir */
export function packAnims(outDir) {
  const dir = join(outDir, 'assets');
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir, { recursive: true })) {
    if (!name.endsWith('.glb')) continue;
    const file = join(dir, name);
    const bytes = readFileSync(file);
    if (bytes.toString('ascii', 0, 4) !== 'glTF') continue;
    const station = name.includes('grit_station_');
    const packed = gzipSync(station ? splitAtlas(bytes, join(dir, 'props')) : bytes, { level: 9 });
    // Avoid starting a decompressor for negligible savings on texture-heavy models.
    if (station || packed.length < bytes.length * 0.96) writeFileSync(file, packed);
  }
}

/** @returns {import('vite').Plugin} */
export function packAnimsPlugin() {
  let outDir = '';
  return {
    name: 'pack-anims',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.write ? resolve(config.root, config.build.outDir) : '';
    },
    closeBundle: {
      // After vite-devdata.mjs has copied `public`.
      order: 'post',
      sequential: true,
      handler() {
        if (outDir) packAnims(outDir);
      },
    },
  };
}
