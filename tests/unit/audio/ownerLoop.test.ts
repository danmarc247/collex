import { afterEach, describe, expect, test, vi } from 'vitest';
import { createOwnerLoop } from '../../../src/engine/audio/ownerLoop';
import { createMockAudioContext } from './mockMusicContext';

afterEach(() => vi.restoreAllMocks());

function setup(
  files: string[],
  answer: (file: string) => Response = () => new Response(new ArrayBuffer(16)),
) {
  const mock = createMockAudioContext();
  const load = vi.fn(async (file: string) => answer(file));
  const output = { context: mock.ctx } as unknown as AudioNode;
  return { ...mock, load, loop: createOwnerLoop(output, new Set(files), load) };
}

describe('owner loop', () => {
  test('a slot loops one file; asking again starts nothing new', async () => {
    const { loop, load, sources } = setup(['hub_3.mp3']);
    await loop.select('hub_3', 0.7);
    await loop.select('hub_3', 0.7);
    expect(load.mock.calls.map(([file]) => file)).toEqual(['hub_3.mp3']);
    expect(sources).toHaveLength(1);
    expect(sources[0]?.loop).toBe(true);
    expect(loop.status('hub_3')).toBe('hub_3.mp3');
  });

  test('back to the playing slot while another one loads: the loop plays on', async () => {
    const { loop, load, sources } = setup(['menu.mp3', 'credits.mp3']);
    await loop.select('menu', 1);
    const credits = loop.select('credits', 1);
    await loop.select('menu', 1);
    await credits;
    expect(load.mock.calls.map(([file]) => file)).toEqual(['menu.mp3', 'credits.mp3']);
    expect(sources).toHaveLength(1);
    expect(sources[0]?.stop).not.toHaveBeenCalled();
    await loop.select('credits', 1);
    expect(sources).toHaveLength(2);
  });

  test('a slot without a file fades the last loop out over 1.1 s and requests nothing', async () => {
    const { loop, load, gains, sources, raw } = setup(['zone_corroded_noir.mp3', 'default.mp3']);
    await loop.select('zone_corroded_noir', 1);
    raw.currentTime = 20;
    await loop.select('boss_corroded_noir', 1);
    expect(load).toHaveBeenCalledTimes(1);
    expect(gains[1]?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 21.1);
    expect(sources[0]?.stop).toHaveBeenCalledWith(21.1);
    expect(sources).toHaveLength(1);
    expect(loop.status('boss_corroded_noir')).toBe('boss_corroded_noir.mp3 · missing');
  });

  test('silence for the Collapse fades in 0.35 s', async () => {
    const { loop, sources } = setup(['menu.mp3']);
    await loop.select('menu', 1);
    await loop.select(null, 1);
    expect(sources[0]?.stop).toHaveBeenCalledWith(10.35);
  });

  test('volume zero loads nothing; turning it up starts the slot', async () => {
    const { loop, load } = setup(['zone_white_void.mp3']);
    await loop.select('zone_white_void', 0);
    expect(load).not.toHaveBeenCalled();
    await loop.select('zone_white_void', 0.5);
    expect(load).toHaveBeenCalledTimes(1);
  });

  test('at most two decoded loops are held: the oldest is dropped before the next one loads', async () => {
    const { loop, sources } = setup(['menu.mp3', 'hub_1.mp3', 'zone_corroded_noir.mp3']);
    await loop.select('menu', 1);
    await loop.select('hub_1', 1);
    expect(sources[0]?.disconnect).not.toHaveBeenCalled();
    await loop.select('zone_corroded_noir', 1);
    expect(sources[0]?.disconnect).toHaveBeenCalledTimes(1);
    expect(sources[1]?.disconnect).not.toHaveBeenCalled();
  });

  test('a file over 12 MB is skipped with one warning and not requested again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { loop, load, sources } = setup(
      ['zone_white_void.mp3'],
      () => new Response('', { headers: { 'content-length': '13000000' } }),
    );
    await loop.select('zone_white_void', 1);
    await loop.select('menu', 1);
    await loop.select('zone_white_void', 1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('zone_white_void.mp3'));
    expect(load).toHaveBeenCalledTimes(1);
    expect(sources).toHaveLength(0);
    expect(loop.status('zone_white_void')).toContain('unavailable');
  });

  test('an HTML page in place of the file is not played', async () => {
    const { loop, sources } = setup(
      ['menu.mp3'],
      () => new Response('<html>', { headers: { 'content-type': 'text/html' } }),
    );
    await loop.select('menu', 1);
    expect(sources).toHaveLength(0);
  });

  test('mute and unmute leave the loop playing where it is', async () => {
    const { loop, load, sources } = setup(['menu.mp3']);
    await loop.select('menu', 1);
    await loop.select('menu', 0);
    await loop.select('menu', 1);
    expect(load).toHaveBeenCalledTimes(1);
    expect(sources).toHaveLength(1);
    expect(sources[0]?.stop).not.toHaveBeenCalled();
  });

  test('a slot that changes while muted stops the old loop and loads nothing', async () => {
    const { loop, load, sources } = setup(['menu.mp3', 'hub_1.mp3']);
    await loop.select('menu', 1);
    await loop.select('menu', 0);
    await loop.select('hub_1', 0);
    expect(sources[0]?.stop).toHaveBeenCalled();
    expect(load).toHaveBeenCalledTimes(1);
  });

  test('nothing starts after dispose', async () => {
    const { loop, load, sources } = setup(['menu.mp3']);
    loop.dispose();
    await loop.select('menu', 1);
    expect(load).not.toHaveBeenCalled();
    expect(sources).toHaveLength(0);
  });
});
