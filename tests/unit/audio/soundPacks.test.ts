import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { packEffects } from '../../../scripts/vite-soundPacks';
import { sampleDownloads, sampleFiles } from '../../../src/engine/audio/samples/manifest';
import { createSampleReader } from '../../../src/engine/audio/samples/packs';

it('shares a single download, preserving every recording even after decode takes ownership', async () => {
  const paths = sampleFiles('core');
  const bytes = packEffects(paths);
  const read = vi.fn(async (_path: string) => Uint8Array.from(bytes).buffer);
  const packs = { core: 'core.bin', 'sector-1': 'one.bin' };
  const get = createSampleReader(read, packs);
  expect(read).not.toHaveBeenCalled();
  expect(sampleDownloads('sector-1', packs)).toEqual(['one.bin']);
  const sounds = await Promise.all(paths.map(get));
  for (const [i, sound] of sounds.entries()) {
    expect(Buffer.from(sound).equals(readFileSync(`public/${paths[i]}`))).toBe(true);
  }
  const first = sounds[0];
  const path = paths[0];
  if (!first || !path) throw Error('No recordings');
  structuredClone(first, { transfer: [first] });
  expect((await get(path)).byteLength).toBeGreaterThan(0);
  expect(read.mock.calls).toEqual([['core.bin']]);
});

it.each(['missing', 'truncated'])('falls back to individual recordings on a %s pack', async (failure) => {
  const read = vi.fn(async (path: string) => {
    if (path === 'bad' && failure === 'missing') throw Error('404');
    return new ArrayBuffer(3);
  });
  const get = createSampleReader(read, { core: 'bad' });
  const paths = sampleFiles('core').slice(0, 2);
  await Promise.all(paths.map(get));
  expect(read.mock.calls).toEqual([['bad'], ...paths.map((path) => [path])]);
});

it('keeps development and review-only playback on loose files', async () => {
  expect(sampleDownloads('core', {})).toEqual(sampleFiles('core'));
  const read = vi.fn(async (_path: string) => new ArrayBuffer(1));
  await createSampleReader(read, { core: 'core.bin' })('review.ogg');
  expect(read.mock.calls).toEqual([['review.ogg']]);
});
