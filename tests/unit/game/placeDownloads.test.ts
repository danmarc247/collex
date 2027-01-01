import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createPlaceDownloads } from '../../../src/game/game/placeDownloads';
import { createSim, destroySim } from '../../../src/sim/create';
import { earlyFloor } from '../../../src/sim/systems';
import { deploySector1Zone } from '../../../src/sim/systems/flow';
import type { Sim } from '../../../src/sim/world/sim';

let sim: Sim;
const title = { onTitle: true, hasProgress: true };

async function flushMicrotasks(turns = 6): Promise<void> {
  for (let i = 0; i < turns; i++) await Promise.resolve();
}
beforeEach(() => {
  sim = createSim({ scene: 'hub', seed: 7 });
});
afterEach(() => {
  destroySim(sim);
  vi.unstubAllGlobals();
});

test('data saver stops speculative sector imports as well as file transfers', () => {
  vi.stubGlobal('navigator', { connection: { saveData: true } });
  const list = vi.fn(async () => ['test.glb']);
  const downloads = createPlaceDownloads(list, 'mid', { base: '/', fetchFile: vi.fn() });
  downloads.shown(sim, title);
  downloads.dispose();
  expect(list).not.toHaveBeenCalled();
});

test.each(['pause', 'dispose', 'supersede'] as const)(
  'delayed sector imports cannot restart old downloads after %s',
  async (action) => {
    let finish!: (files: string[]) => void;
    const delayed = new Promise<string[]>((resolve) => {
      finish = resolve;
    });
    const list = vi.fn(async () => ['new.glb']).mockReturnValueOnce(delayed);
    const fetchFile = vi.fn(async (_url: string) => new Response('ok'));
    const downloads = createPlaceDownloads(list, 'mid', { base: '/game/', fetchFile });
    downloads.shown(sim, title);
    expect(list).toHaveBeenCalledOnce();
    if (action === 'supersede') downloads.shown(sim, title);
    else downloads[action]();
    finish(['old.glb']);
    await flushMicrotasks();
    expect(fetchFile.mock.calls.map(([url]) => url)).toEqual(action === 'supersede' ? ['/game/new.glb'] : []);
    downloads.dispose();
  },
);

test('a missing tutorial chunk leaves the other title prefetch available', async () => {
  const list = vi.fn(async () => ['hub.glb']).mockRejectedValueOnce(new Error('offline'));
  const fetchFile = vi.fn(async (_url: string) => new Response('ok'));
  const downloads = createPlaceDownloads(list, 'mid', { base: '/', fetchFile });
  downloads.shown(sim, { onTitle: true, hasProgress: false });
  await flushMicrotasks();
  expect(fetchFile.mock.calls.map(([url]) => url)).toEqual(['/hub.glb']);
  downloads.dispose();
});

test('startup downloads the shared rig once alongside the possible starting places', async () => {
  const list = vi.fn(async (place: string, _tier: string, phase?: string) =>
    phase === 'title' ? ['player.glb'] : [`${place}.glb`],
  );
  const fetchFile = vi.fn(async (_url: string) => new Response('ok'));
  const downloads = createPlaceDownloads(list, 'mid', { base: '/game/', fetchFile });
  await downloads.prepare(sim, false, (step) => {
    if (step === 'models') downloads.pause();
  });
  const urls = fetchFile.mock.calls.map(([url]) => url);
  expect(urls.filter((url) => url === '/game/player.glb')).toHaveLength(1);
  expect(urls.length).toBeGreaterThan(1);
  downloads.dispose();
});

test('later Sector I files wait for the outpost instead of competing with the title', async () => {
  const list = vi.fn(async (place: string) => [`${place}.glb`]);
  const downloads = createPlaceDownloads(list, 'mid', {
    base: '/',
    fetchFile: async () => new Response('ok'),
  });
  await downloads.prepare(sim, false, (step) => {
    if (step === 'models') downloads.pause();
  });
  list.mockClear();
  downloads.shown(sim, { onTitle: true, hasProgress: false });
  expect(list.mock.calls.map(([id]) => id)).not.toContain('subdeck_media');
  downloads.shown(sim, { onTitle: false, hasProgress: true });
  expect(list.mock.calls.map(([id]) => id)).toContain('subdeck_media');
  downloads.dispose();
});

test('outpost and descent prefetch the forecast floor without reopening the zone', () => {
  const list = vi.fn(async () => []);
  const downloads = createPlaceDownloads(list, 'high', { base: '/', fetchFile: vi.fn() });
  const zone = 'corroded_noir';
  const first = earlyFloor(sim, zone);
  downloads.shown(sim, { onTitle: false, hasProgress: true });
  expect(list).toHaveBeenCalledWith(zone, 'high', 'level', { seed: first?.seed, depth: 1 });
  expect(deploySector1Zone(sim, zone).ok).toBe(true);
  list.mockClear();
  const second = earlyFloor(sim, zone);
  downloads.shown(sim, { onTitle: false, hasProgress: true });
  expect(list).toHaveBeenCalledWith(zone, 'high', 'landmark', { seed: second?.seed, depth: 2 });
  downloads.dispose();
});

test('a late title download cannot overwrite the next stage or begin warming models', async () => {
  vi.useFakeTimers();
  let resolve!: (response: Response) => void;
  const response = new Promise<Response>((done) => {
    resolve = done;
  });
  const downloads = createPlaceDownloads(async () => ['slow.glb'], 'mid', {
    base: '/',
    fetchFile: () => response,
  });
  const report = vi.fn();
  try {
    const prepared = downloads.prepare(sim, false, report);
    await vi.advanceTimersByTimeAsync(45001);
    await prepared;
    expect(report).toHaveBeenCalledWith('files', 0);
    report.mockClear();
    resolve(new Response('late'));
    await vi.advanceTimersByTimeAsync(100);
    expect(report).not.toHaveBeenCalled();
  } finally {
    downloads.dispose();
    vi.useRealTimers();
  }
});
