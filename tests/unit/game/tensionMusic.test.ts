import { expect, test, vi } from 'vitest';
import { createTensionMusic } from '../../../src/game/game/tensionMusic';

test('zone tension without a driver schedules no audio or network work over ten minutes', () => {
  const network = vi.fn();
  const audio = vi.fn();
  vi.stubGlobal('fetch', network);
  vi.stubGlobal('AudioContext', audio);
  vi.stubGlobal('window', { AudioContext: audio, webkitAudioContext: audio });
  try {
    const music = createTensionMusic(null);
    const input = { floorIndex: 1, totalFloors: 3, bossPhase: 1 } as const;
    const start = performance.now();
    for (let i = 0; i < 36000; i++) {
      music.update({ band: i < 18000 ? 'recon' : 'escalating', tension: (i % 100) / 100 }, input, true);
    }
    const perStep = (performance.now() - start) / 36000;
    expect(music.state).toBe('tension');
    expect(music.transitions).toHaveLength(1);
    expect(audio).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
    expect(perStep).toBeLessThan(0.05);
    music.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});
