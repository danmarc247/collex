/** Packs the animation banks of a finished build with gzip, under the same name (src/engine/assets/packedGltf.ts). */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

/** @param {string} outDir */
export function packAnims(outDir) {
  const dir = join(outDir, 'assets/characters');
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (!/^anim_.*\.glb$/.test(name)) continue;
    const file = join(dir, name);
    const bytes = readFileSync(file);
    if (bytes[0] !== 0x1f) writeFileSync(file, gzipSync(bytes, { level: 9 }));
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
