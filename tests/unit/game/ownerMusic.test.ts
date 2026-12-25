import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AudioEngine, AudioMix } from '../../../src/engine/audio/api';
import type { CollapsePhase } from '../../../src/game/collapse';
import { ownerMusic } from '../../../src/game/game/ownerMusic';
import { createSim, destroySim } from '../../../src/sim/create';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import type { Sim } from '../../../src/sim/world/sim';
import { createMockAudioContext } from '../audio/mockMusicContext';

const quiet: AudioMix = { zones: {}, combat: 0, compliance: 0, friction: 0, menu: false };
let sim: Sim;
let fetched: string[];

async function flushMicrotasks(turns = 5): Promise<void> {
  for (let i = 0; i < turns; i++) await Promise.resolve();
}

function start(files: string[], hud = { querySelector: () => null as unknown }) {
  vi.stubGlobal('__OWNER_MUSIC__', files);
  const { ctx } = createMockAudioContext();
  const audio = { unlocked: true, musicInput: { context: ctx } } as unknown as AudioEngine;
  const music = ownerMusic(audio, sim, hud as unknown as HTMLElement);
  if (!music) throw new Error('no music');
  const frame = (
    o: {
      title?: boolean;
      collapse?: CollapsePhase;
      volume?: { master?: number; music?: number; muted?: boolean };
      mix?: AudioMix;
    } = {},
  ) =>
    music.update(
      o.mix ?? quiet,
      { master: 1, muted: false, music: 0.7, ...o.volume },
      o.title ?? false,
      false,
      o.collapse ?? 'idle',
    );
  return { music, frame };
}

beforeEach(() => {
  sim = createSim({ seed: 7, scene: 'hub' });
  fetched = [];
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      fetched.push(url);
      return new Response(new ArrayBuffer(8));
    }),
  );
});
afterEach(() => {
  destroySim(sim);
  vi.unstubAllGlobals();
});

describe('owner music in the game', () => {
  test('an empty folder requests nothing and still names the slot', async () => {
    const { music, frame } = start([]);
    for (let i = 0; i < 5; i++) {
      frame();
      await Promise.resolve();
    }
    await flushMicrotasks();
    expect(fetched).toEqual([]);
    expect(music.status()).toBe('hub_1.mp3 · missing');
  });

  test('old file names are ignored', async () => {
    const { frame } = start(['default.mp3', 'hub.mp3', 'projection_sanctuary.calm.mp3']);
    for (let i = 0; i < 5; i++) {
      frame();
      await Promise.resolve();
    }
    await flushMicrotasks();
    expect(fetched).toEqual([]);
  });

  test('menu, credits and hub each request only their own file', async () => {
    let open = false;
    const { frame } = start(['menu.mp3', 'credits.mp3', 'hub_1.mp3', 'hub_2.mp3'], {
      querySelector: () => (open ? {} : null),
    });
    const settle = (title: boolean, count: number) =>
      vi.waitFor(() => {
        frame({ title });
        expect(fetched).toHaveLength(count);
      });
    await settle(true, 1);
    open = true;
    await settle(true, 2);
    await settle(false, 3);
    expect(fetched).toEqual(['./music/menu.mp3', './music/credits.mp3', './music/hub_1.mp3']);
  });

  test.each([{ music: 0 }, { master: 0 }, { muted: true }])('%o requests nothing', async (volume) => {
    const { frame } = start(['hub_1.mp3']);
    for (let i = 0; i < 5; i++) {
      frame({ volume });
      await Promise.resolve();
    }
    await flushMicrotasks();
    expect(fetched).toEqual([]);
  });

  test('the finale plays its boss loop in the fight, then the won loop; a refusal has its own', () => {
    enterFinale(sim, { freeRoam: false, chapterTold: false, sovereignRisen: false });
    const finale = finaleRuntime(sim)?.finale;
    if (!finale) throw new Error('no finale');
    const { music, frame } = start([]);
    const heard = (o?: Parameters<typeof frame>[0]) => {
      frame(o);
      return music.status().split(' ')[0];
    };
    expect(heard()).toBe('zone_wet_room_finale.mp3');
    finale.phase = 'ensemble';
    expect(heard()).toBe('boss_wet_room_finale.mp3');
    finale.phase = 'sovereign';
    expect(heard()).toBe('boss_wet_room_finale.mp3');
    finale.phase = 'silence';
    finale.silenceFrom = 'sovereign';
    expect(heard()).toBe('silent');
    finale.silenceFrom = 'ensemble';
    expect(heard()).toBe('silent');
    finale.silenceFrom = 'pivot';
    expect(heard()).toBe('silent');
    finale.phase = 'sovereign';
    finale.silenceFrom = null;
    expect(heard()).toBe('boss_wet_room_finale.mp3');
    finale.phase = 'ending';
    finale.ending = 'quiet';
    // Under the last words, silent while the Collapse runs, back at the prompt.
    expect(heard()).toBe('refused.mp3');
    expect(heard({ collapse: 'running' })).toBe('silent');
    expect(heard({ collapse: 'hold' })).toBe('silent');
    expect(heard({ collapse: 'prompt' })).toBe('refused.mp3');
    finale.ending = 'renewal';
    finale.defeated = true;
    expect(heard()).toBe('won.mp3');
  });
});
