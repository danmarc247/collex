import { afterEach, describe, expect, test, vi } from 'vitest';
import { createMusicPlayer } from '../../../src/engine/audio/musicPlayer';

import { createMockAudioContext } from './mockMusicContext';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('createMusicPlayer', () => {
  test('is headless-safe when window and AudioContext are unavailable', async () => {
    vi.stubGlobal('window', undefined);
    const player = createMusicPlayer();

    expect(player.currentTrack()).toBe('none (drop .mp3 into public/music/)');
    expect(() => player.setVolume(0.4)).not.toThrow();
    expect(() => player.stop()).not.toThrow();
    expect(() => player.dispose()).not.toThrow();

    const fakeFile = { name: 'loop.mp3', arrayBuffer: async () => new ArrayBuffer(8) } as File;
    await expect(player.loadLocalFile(fakeFile)).rejects.toThrow('Web Audio unavailable');
  });

  // Scenario: Not audio
  test('clamps volume transitions, crossfades between tracks, supports local files, and stops cleanly', async () => {
    vi.useFakeTimers();
    const { ctx, raw, gains, sources } = createMockAudioContext();
    vi.stubGlobal('window', { AudioContext: vi.fn(() => ctx) });
    const file = (name: string) => ({ name, arrayBuffer: async () => new ArrayBuffer(12) }) as File;
    const player = createMusicPlayer(ctx);
    await player.loadLocalFile(file('hub.mp3'));
    expect(player.currentTrack()).toBe('hub.mp3 (local loop)');
    expect(sources[0]?.loop).toBe(true);

    // Volume clamping to [0, 1]
    const masterGain = gains[0];
    expect(masterGain).toBeDefined();
    player.setVolume(2.5);
    expect(masterGain?.gain.setTargetAtTime).toHaveBeenLastCalledWith(1, 10, 0.08);
    player.setVolume(-0.5);
    expect(masterGain?.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 10, 0.08);

    // Local file crossfade stops previous source after fade window
    const label = await player.loadLocalFile(file('boss_theme.mp3'));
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

    raw.decodeAudioData.mockRejectedValueOnce(new Error('not audio'));
    await expect(player.loadLocalFile(file('notes.txt'))).rejects.toThrow('not audio');
    expect(player.currentTrack()).toBe('stopped');

    // Dispose does not close an externally injected AudioContext
    player.dispose();
    expect(raw.close).not.toHaveBeenCalled();
  });
});

test('stopping an audition while the file is being decoded prevents late playback', async () => {
  vi.stubGlobal('window', {});
  const { ctx, sources } = createMockAudioContext();
  const player = createMusicPlayer(ctx);
  const pending = player.loadLocalFile({
    name: 'late.mp3',
    arrayBuffer: async () => new ArrayBuffer(24),
  } as File);
  player.stop();
  await pending;
  expect(sources).toHaveLength(0);
  player.dispose();
});

test('dispose lets go of the output of a borrowed context', async () => {
  vi.stubGlobal('window', {});
  const { ctx, gains } = createMockAudioContext();
  const player = createMusicPlayer(ctx);
  await player.loadLocalFile({ name: 'a.mp3', arrayBuffer: async () => new ArrayBuffer(8) } as File);
  player.dispose();
  expect(gains[0]?.disconnect).toHaveBeenCalled();
});

test('a context that refuses to close raises no unhandled rejection', async () => {
  const { ctx, raw } = createMockAudioContext();
  const refused = Promise.reject(new Error('already closed'));
  const caught = vi.spyOn(refused, 'catch');
  raw.close.mockReturnValueOnce(refused);
  // A constructor that returns the mock.
  class Borrowed {
    constructor() {
      // biome-ignore lint/correctness/noConstructorReturn: the mock stands in for the context
      return ctx;
    }
  }
  vi.stubGlobal('window', { AudioContext: Borrowed });
  const player = createMusicPlayer();
  await player.loadLocalFile({ name: 'a.mp3', arrayBuffer: async () => new ArrayBuffer(8) } as File);
  player.dispose();
  expect(caught).toHaveBeenCalled();
  refused.catch(() => {});
});

test('setVolume ignores NaN/Infinity without throwing or writing non-finite AudioParam targets', async () => {
  const { ctx, gains } = createMockAudioContext();
  vi.stubGlobal('window', { AudioContext: vi.fn(() => ctx) });
  const player = createMusicPlayer(ctx);
  await player.loadLocalFile({ name: 'a.mp3', arrayBuffer: async () => new ArrayBuffer(8) } as File);
  const masterGain = gains[0];
  expect(masterGain).toBeDefined();
  masterGain?.gain.setTargetAtTime.mockClear();

  expect(() => player.setVolume(Number.NaN)).not.toThrow();
  expect(() => player.setVolume(Number.POSITIVE_INFINITY)).not.toThrow();
  expect(() => player.setVolume(Number.NEGATIVE_INFINITY)).not.toThrow();
  expect(masterGain?.gain.setTargetAtTime).not.toHaveBeenCalled();

  player.setVolume(0.5);
  expect(masterGain?.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.5, 10, 0.08);
  player.dispose();
});

test('dispose clears pending fade/stop timers, stops activeSource immediately, and blocks post-dispose AudioContext creation', async () => {
  vi.useFakeTimers();
  const { ctx, sources } = createMockAudioContext();
  const audioCtxCtor = vi.fn(function MockAudioContext() {
    return ctx;
  });
  vi.stubGlobal('window', { AudioContext: audioCtxCtor });

  const file = (name: string) => ({ name, arrayBuffer: async () => new ArrayBuffer(8) }) as File;
  const player = createMusicPlayer();
  await player.loadLocalFile(file('first.mp3'));
  await player.loadLocalFile(file('second.mp3'));
  expect(audioCtxCtor).toHaveBeenCalledTimes(1);
  // Crossfade scheduled a timer for first.mp3; second.mp3 is currently active.
  expect(vi.getTimerCount()).toBeGreaterThan(0);

  player.dispose();
  // Active source and fading source stopped IMMEDIATELY, and all pending timers cleared!
  expect(sources[0]?.stop).toHaveBeenCalledTimes(1);
  expect(sources[1]?.stop).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);

  // Post-dispose loadLocalFile must NOT allocate a new AudioContext!
  await expect(player.loadLocalFile(file('after.mp3'))).rejects.toThrow();
  expect(audioCtxCtor).toHaveBeenCalledTimes(1);
});
