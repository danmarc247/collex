import { afterEach, describe, expect, test, vi } from 'vitest';
import { createMusicPlayer } from '../../../src/engine/audio/musicPlayer';

interface MockGainParam {
  value: number;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  setTargetAtTime: ReturnType<typeof vi.fn>;
}

interface MockGainNode {
  gain: MockGainParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

interface MockSourceNode {
  buffer: AudioBuffer | null;
  loop: boolean;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

function createMockAudioContext() {
  const gains: MockGainNode[] = [];
  const sources: MockSourceNode[] = [];

  const ctx = {
    state: 'suspended' as AudioContextState,
    currentTime: 10,
    destination: { id: 'dest' },
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    close: vi.fn(async () => {
      ctx.state = 'closed';
    }),
    createGain: vi.fn(() => {
      const node: MockGainNode = {
        gain: {
          value: 1,
          cancelScheduledValues: vi.fn(),
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      gains.push(node);
      return node;
    }),
    createBufferSource: vi.fn(() => {
      const node: MockSourceNode = {
        buffer: null,
        loop: false,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      sources.push(node);
      return node;
    }),
    decodeAudioData: vi.fn(async (buf: ArrayBuffer) => ({ duration: buf.byteLength || 1 }) as AudioBuffer),
  };

  return { ctx: ctx as unknown as AudioContext, raw: ctx, gains, sources };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('createMusicPlayer', () => {
  test('is headless-safe when window and AudioContext are unavailable', async () => {
    vi.stubGlobal('window', undefined);
    const player = createMusicPlayer();

    expect(player.currentTrack()).toBe('none (drop .mp3 into public/music/)');
    await expect(player.playFor('hub', 'white_void')).resolves.toBe(false);
    expect(() => player.setVolume(0.4)).not.toThrow();
    expect(() => player.stop()).not.toThrow();
    expect(() => player.dispose()).not.toThrow();

    const fakeFile = { name: 'loop.mp3', arrayBuffer: async () => new ArrayBuffer(8) } as File;
    await expect(player.loadLocalFile(fakeFile)).rejects.toThrow('Web Audio unavailable');
  });

  test('selects track by priority (tileset -> scene -> default), ignores HTML fallbacks, and caches', async () => {
    const { ctx, raw, sources } = createMockAudioContext();
    vi.stubGlobal('window', { AudioContext: vi.fn(() => ctx) });

    const fetchMock = vi.fn(async (url: string) => {
      if (url === './music/white_void.mp3') {
        return { ok: false, headers: new Headers(), arrayBuffer: async () => new ArrayBuffer(0) };
      }
      if (url === './music/tenement.mp3') {
        // SPA HTML fallback should be rejected
        return {
          ok: true,
          headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
          arrayBuffer: async () => new ArrayBuffer(4),
        };
      }
      if (url === './music/default.mp3') {
        return {
          ok: true,
          headers: new Headers({ 'content-type': 'audio/mpeg' }),
          arrayBuffer: async () => new ArrayBuffer(16),
        };
      }
      return { ok: false, headers: new Headers(), arrayBuffer: async () => new ArrayBuffer(0) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const player = createMusicPlayer(ctx);
    const started = await player.playFor('tenement', 'white_void');
    expect(started).toBe(true);
    expect(player.currentTrack()).toBe('default.mp3');
    expect(sources).toHaveLength(1);
    expect(sources[0]?.loop).toBe(true);
    expect(sources[0]?.start).toHaveBeenCalledWith(10);
    expect(raw.resume).toHaveBeenCalled();

    // Calling playFor again when default.mp3 is already active returns true without re-fetching
    const callsBefore = fetchMock.mock.calls.length;
    await expect(player.playFor('unknown_scene')).resolves.toBe(true);
    expect(fetchMock.mock.calls.length).toBe(callsBefore + 1); // checked unknown_scene.mp3, then matched active default.mp3
    expect(sources).toHaveLength(1);

    player.dispose();
  });

  test('clamps volume transitions, crossfades between tracks, supports local files, and stops cleanly', async () => {
    vi.useFakeTimers();
    const { ctx, raw, gains, sources } = createMockAudioContext();
    vi.stubGlobal('window', { AudioContext: vi.fn(() => ctx) });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => ({
        ok: url === './music/hub.mp3',
        headers: new Headers({ 'content-type': 'audio/mpeg' }),
        arrayBuffer: async () => new ArrayBuffer(12),
      })),
    );

    const player = createMusicPlayer(ctx);
    await expect(player.playFor('hub')).resolves.toBe(true);
    expect(player.currentTrack()).toBe('hub.mp3');

    // Volume clamping to [0, 1]
    const masterGain = gains[0];
    expect(masterGain).toBeDefined();
    player.setVolume(2.5);
    expect(masterGain?.gain.setTargetAtTime).toHaveBeenLastCalledWith(1, 10, 0.08);
    player.setVolume(-0.5);
    expect(masterGain?.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 10, 0.08);

    // Local file crossfade stops previous source after fade window
    const localFile = { name: 'boss_theme.mp3', arrayBuffer: async () => new ArrayBuffer(24) } as File;
    const label = await player.loadLocalFile(localFile);
    expect(label).toBe('boss_theme.mp3 (local loop)');
    expect(player.currentTrack()).toBe('boss_theme.mp3 (local loop)');
    expect(sources).toHaveLength(2);
    vi.advanceTimersByTime(1300);
    expect(sources[0]?.stop).toHaveBeenCalledTimes(1);

    // Stop fades out active track and updates track label
    player.stop();
    expect(player.currentTrack()).toBe('stopped');
    vi.advanceTimersByTime(500);
    expect(sources[1]?.stop).toHaveBeenCalledTimes(1);

    // Dispose does not close an externally injected AudioContext
    player.dispose();
    expect(raw.close).not.toHaveBeenCalled();
  });
});
