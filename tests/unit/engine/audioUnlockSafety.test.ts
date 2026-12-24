import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioEngineCore } from '../../../src/engine/audio/engine';
import { createMusicPlayer } from '../../../src/engine/audio/musicPlayer';
import { createMockAudioContext } from '../audio/mockMusicContext';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AudioEngineCore.unlock() safety', () => {
  it('swallows ctx.resume() rejections without throwing and stays unlocked=false until resume succeeds', async () => {
    let shouldFail = true;
    const ctx = {
      state: 'suspended',
      suspend: vi.fn(() => Promise.resolve()),
      close: vi.fn(() => Promise.resolve()),
      resume: vi.fn(() => {
        if (shouldFail) return Promise.reject(new DOMException('Autoplay blocked', 'NotAllowedError'));
        ctx.state = 'running';
        return Promise.resolve();
      }),
    };
    const fakeEngine = Object.assign(Object.create(AudioEngineCore.prototype) as Record<string, unknown>, {
      context: ctx,
      disposed: false,
      paused: false,
      _unlocked: false,
      unlocking: null,
    }) as unknown as AudioEngineCore;

    await expect(fakeEngine.unlock()).resolves.toBeUndefined();
    expect(fakeEngine.unlocked).toBe(false);

    shouldFail = false;
    await expect(fakeEngine.unlock()).resolves.toBeUndefined();
    expect(fakeEngine.unlocked).toBe(true);
  });

  it('musicPlayer does not emit unhandled rejection when ctx.resume() rejects', async () => {
    const { ctx } = createMockAudioContext();
    (ctx as unknown as { state: string }).state = 'suspended';
    (ctx as unknown as { resume: () => Promise<void> }).resume = vi.fn(() =>
      Promise.reject(new DOMException('Autoplay blocked', 'NotAllowedError')),
    );
    vi.stubGlobal('window', { AudioContext: vi.fn(() => ctx) });

    const player = createMusicPlayer(ctx);
    const file = { name: 'hub.mp3', arrayBuffer: async () => new ArrayBuffer(12) } as File;
    await expect(player.loadLocalFile(file)).resolves.toBe('hub.mp3 (local loop)');
    player.dispose();
  });
});
