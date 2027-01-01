import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test, vi } from 'vitest';
import { packAnims } from '../../../scripts/vite-packAnims.mjs';
import { unpack } from '../../../src/engine/assets/packedGltf';
import { load } from '../../../src/game/view/actors/kits/load';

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
    const model = buffer(join(dir, 'assets/characters/rig_medium.glb'));
    expect(Buffer.from(await unpack(model))).toEqual(readFileSync('public/assets/characters/rig_medium.glb'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('enemy kits read the same hound clips from production and development banks', async () => {
  const file = 'characters/anim_hound.glb';
  const plain = buffer(`public/assets/${file}`);
  const packed = new Uint8Array(gzipSync(plain));
  const fetchBank = vi
    .fn()
    .mockResolvedValueOnce(new Response(packed))
    .mockResolvedValueOnce(new Response(plain));
  vi.stubEnv('BASE_URL', 'http://localhost/');
  vi.stubGlobal('fetch', fetchBank);
  try {
    const production = await load(file);
    const development = await load(file);
    expect(production.animations.length).toBeGreaterThan(0);
    expect(production.animations.map((clip) => clip.name)).toEqual(
      development.animations.map((clip) => clip.name),
    );
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

test('all shipping GLBs return byte for byte with no redundant station atlas split', async () => {
  const { readdirSync } = await import('node:fs');
  const { restoreModel } = await import('../../../src/engine/assets/packedGltf');
  const dir = mkdtempSync(join(tmpdir(), 'collex-glbs-'));
  const files = readdirSync('public/assets', { recursive: true, encoding: 'utf8' }).filter((f) =>
    f.endsWith('.glb'),
  );
  const getAtlas = vi.fn(async (url: string) => new Response(buffer(url)));
  vi.stubGlobal('fetch', getAtlas);
  try {
    cpSync('public/assets', join(dir, 'assets'), { recursive: true, filter: (f) => !f.includes('audio') });
    packAnims(dir);
    for (const file of files) {
      const url = join(dir, 'assets', file);
      expect(
        Buffer.from(await restoreModel(buffer(url), url)).equals(readFileSync(join('public/assets', file))),
        file,
      ).toBe(true);
    }
    expect(getAtlas).toHaveBeenCalledTimes(0);
  } finally {
    vi.unstubAllGlobals();
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
