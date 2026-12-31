import { afterEach, expect, it, vi } from 'vitest';
import { loadSkin } from '../../../../src/game/view/actors/skin/maps';

vi.mock('../../../../src/game/view/actors/skin/library', () => ({ loadLibrary: async () => ({}) }));
afterEach(() => vi.unstubAllGlobals());

it('prepares unflipped data maps for upload and releases both bitmaps on disposal', async () => {
  const close = vi.fn();
  const bitmap = vi.fn(async () => ({ close }));
  vi.stubGlobal('createImageBitmap', bitmap);
  vi.stubGlobal('fetch', async () => new Response('map'));
  const skin = await loadSkin('sample');
  expect(bitmap).toHaveBeenCalledTimes(2);
  expect(skin.normal.flipY).toBe(false);
  expect(skin.mask.flipY).toBe(false);
  expect(close).not.toHaveBeenCalled();
  skin.dispose();
  expect(close).toHaveBeenCalledTimes(2);
});

it('releases the other bitmap if one skin texture fails', async () => {
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', async () => ({ close }));
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('mask')) throw Error('missing mask');
    return new Response('map');
  });
  await expect(loadSkin('sample')).rejects.toThrow('missing mask');
  await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
});
