import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { SAMPLES, sampleFiles } from '../src/engine/audio/samples/manifest.ts';

// Manifest order, one little-endian byte length followed by each original Ogg.
export function packEffects(paths: string[]) {
  return Buffer.concat(
    paths.flatMap((path) => {
      const clip = readFileSync(`public/${path}`);
      const length = Buffer.alloc(4);
      length.writeUInt32LE(clip.length);
      return [length, clip];
    }),
  );
}

export function soundPacksPlugin(): Plugin {
  const files = new Map<string, Buffer>();
  return {
    name: 'sound-packs',
    apply: 'build',
    config() {
      const urls: Record<string, string> = {};
      const scopes = new Set(Object.values(SAMPLES).map((def) => def.scope));
      for (const scope of scopes) {
        const bytes = packEffects(sampleFiles(scope));
        const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
        const name = `assets/sounds/${scope}-${hash}.bin`;
        urls[scope] = name;
        files.set(name, bytes);
      }
      return { define: { __SOUND_PACKS__: JSON.stringify(urls) } };
    },
    generateBundle() {
      for (const [fileName, source] of files) this.emitFile({ type: 'asset', fileName, source });
    },
  };
}
