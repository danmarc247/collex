/** Lossless production transport. Authoring GLBs remain usable in ordinary tools. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

/** @param {string} outDir */
export function packAnims(outDir) {
  const dir = join(outDir, 'assets');
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir, { recursive: true })) {
    if (!name.endsWith('.glb')) continue;
    const file = join(dir, name);
    const bytes = readFileSync(file);
    if (bytes.toString('ascii', 0, 4) !== 'glTF') continue;
    const packed = gzipSync(bytes, { level: 9 });
    // Avoid starting a decompressor for negligible savings on texture-heavy models.
    if (packed.length < bytes.length * 0.96) writeFileSync(file, packed);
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
