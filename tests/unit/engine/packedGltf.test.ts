import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { packAnims } from '../../../scripts/vite-packAnims.mjs';
import { unpack } from '../../../src/engine/assets/packedGltf';

const buffer = (path: string) => new Uint8Array(readFileSync(path)).buffer;

test('the build packs the animation banks, and they unpack to the same bytes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'collex-pack-'));
  try {
    cpSync('public/assets/characters', join(dir, 'assets/characters'), { recursive: true });
    packAnims(dir);
    packAnims(dir); // a second run leaves packed files alone
    for (const name of ['anim_medium.glb', 'anim_hound.glb']) {
      const plain = buffer(`public/assets/characters/${name}`);
      const packed = buffer(join(dir, 'assets/characters', name));
      expect(packed.byteLength).toBeLessThan(plain.byteLength * 0.7);
      expect(Buffer.from(await unpack(packed)).equals(Buffer.from(plain))).toBe(true);
    }
    const model = buffer(join(dir, 'assets/characters/auditor.glb'));
    expect(await unpack(model)).toBe(model);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
