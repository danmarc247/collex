import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadModules } from '../../../src/game/boot/registry';

const audio = vi.hoisted(() => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { gate, release: () => release() };
});

vi.mock('../../../src/engine/audio', () => ({
  createAudioEngine: async () => {
    await audio.gate;
    return {};
  },
}));
vi.mock('../../../src/game/view/level', () => ({ createLevelView: () => ({}) }));
vi.mock('../../../src/game/view/actors', () => ({ createActorsView: () => ({}) }));
vi.mock('../../../src/game/story/narrator', () => ({ createNarrator: () => ({}) }));

afterEach(() => vi.unstubAllGlobals());

describe('loadModules', () => {
  it('fetches the story while earlier modules are still loading', async () => {
    const fetched = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', fetched);
    const pending = loadModules({ testMode: true, seed: 1, story: null, base: '/', warn: () => {} });
    // The audio engine has not finished, yet the story request is already out.
    await vi.waitFor(() => expect(fetched).toHaveBeenCalledWith('/story/collex.json'));
    audio.release();
    const modules = await pending;
    expect(modules.views).toHaveLength(2);
    expect(modules.narrator).not.toBeNull();
  });
});
