import { afterEach, expect, test, vi } from 'vitest';
import { slots } from '../../../public/music/manifest.json';
import { createStemPlayer } from '../../../src/engine/audio/musicPlayer';
import { initialScore, nextMusicState, slotFor } from '../../../src/game/musicDirector';
import { createMockAudioContext } from './mockMusicContext';

const facts = { scene: 'tenement', combat: 0, unlocked: true, available: true, collapse: false };
const calm = nextMusicState(initialScore, facts, 0);
const combat = nextMusicState(calm, { ...facts, combat: 0.5 }, 0.5);
const sector = slotFor(slots, 'tenement', 'corroded_noir');
const hub = slotFor(slots, 'hub', 'hub_foundry');
const buffer = () => ({ length: 45 * 48000, numberOfChannels: 2, duration: 45 }) as AudioBuffer;
function setup(load: (file: string) => AudioBuffer | null = buffer) {
  const mock = createMockAudioContext();
  const read = vi.fn(async (file: string) => load(file));
  return { ...mock, read, player: createStemPlayer(mock.ctx, read) };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
test('empty folder has no sources, retries or errors on concurrent sector entry', async () => {
  const { ctx, sources } = createMockAudioContext();
  const network = vi.fn(async (_url: string) => new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', network);
  const errors = vi.spyOn(console, 'error');
  const player = createStemPlayer(ctx);
  await Promise.all([player.playSlot(sector, calm), player.playSlot(sector, calm)]);
  await player.playSlot(sector, calm);
  expect(sources).toHaveLength(0);
  const urls = network.mock.calls.map(([url]) => url);
  expect(urls).toContain('./music/corroded_noir.calm.mp3');
  expect(new Set(urls).size).toBe(urls.length);
  expect(errors).not.toHaveBeenCalled();
});
test('only default exists across all slots, combat retains the single loop', async () => {
  const { player, sources, gains } = setup((file) => (file === 'default.mp3' ? buffer() : null));
  for (const name of [
    'title',
    'hub',
    'sector_1',
    'sector_2',
    'sector_3',
    'sector_4',
    'sector_5',
    'boss',
    'finale',
  ]) {
    await player.playSlot(slotFor(slots, name), calm);
    player.setState(combat);
    expect(sources.at(-1)?.loop).toBe(true);
    expect(gains.at(-1)?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(1, expect.any(Number));
  }
  expect(sources.length).toBeGreaterThan(0);
});
test('hub tries its override without combat, crossfades and disconnects on ended', async () => {
  const { player, read, gains, sources } = setup();
  await player.playSlot(hub, calm);
  expect(read.mock.calls).toEqual([['hub_foundry.calm.mp3']]);
  await player.playSlot(sector, calm);
  expect(read.mock.calls[1]).toEqual(['corroded_noir.calm.mp3']);
  expect(gains[1]?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0.0001, 11.1);
  expect(gains[2]?.gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, 11.1);
  expect(sources[0]?.stop).toHaveBeenCalledWith(11.2);
  (sources[0] as unknown as { onended: () => void }).onended();
  expect(sources[0]?.disconnect).toHaveBeenCalled();
  expect(gains[1]?.disconnect).toHaveBeenCalled();
});
test('both stems start together with silent combat, repeated calm schedules nothing', async () => {
  const { player, gains, sources } = setup();
  await player.playSlot(sector, calm);
  expect(sources).toHaveLength(2);
  for (const s of sources) {
    expect(s.start).toHaveBeenCalledWith(10);
    expect(s.loop).toBe(true);
  }
  expect(gains[2]?.gain.value).toBe(0);
  vi.clearAllMocks();
  player.setState(calm);
  await player.playSlot(sector, calm);
  for (const g of gains) {
    expect(g.gain.linearRampToValueAtTime).not.toHaveBeenCalled();
    expect(g.gain.setTargetAtTime).not.toHaveBeenCalled();
  }
});
test('master and music multiply, dialogue wins over menu and recovery takes 0.8 s', () => {
  const { player, gains } = setup();
  const target = gains[0]?.gain.setTargetAtTime;
  player.setVolume(0.8, 0.5);
  expect(target).toHaveBeenLastCalledWith(0.4, 10, expect.any(Number));
  player.setVolume(1, 0.7);
  player.setDuck(true, false);
  expect(target).toHaveBeenLastCalledWith(expect.closeTo(0.28), 10, 0.25);
  player.setDuck(true, true);
  expect(target).toHaveBeenLastCalledWith(expect.closeTo(0.28), 10, 0.25);
  player.setDuck(false, false);
  expect(target).toHaveBeenLastCalledWith(0.7, 10, 0.8);
});
test('zero volume silences the bus and prevents requests', async () => {
  const { player, gains, read } = setup();
  player.setVolume(1, -1);
  await player.playSlot(sector, calm);
  expect(gains[0]?.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 10, expect.any(Number));
  expect(read).not.toHaveBeenCalled();
});
test('two full slots fit, third evicts only oldest idle buffers', async () => {
  const { player, sources, read } = setup();
  const second = slotFor(slots, 'foundry');
  const third = slotFor(slots, 'stacks');
  await player.playSlot(sector, calm);
  expect(player.decodedBytes()).toBe(34560000);
  await player.playSlot(second, calm);
  expect(player.decodedBytes()).toBe(69120000);
  for (const s of sources.slice(0, 2)) (s as unknown as { onended: () => void }).onended();
  await player.playSlot(third, calm);
  expect(player.decodedBytes()).toBe(69120000);
  for (const s of sources.slice(2, 4)) (s as unknown as { onended: () => void }).onended();
  await player.playSlot(second, calm);
  expect(read).toHaveBeenCalledTimes(6);
  for (const s of sources.slice(4, 6)) (s as unknown as { onended: () => void }).onended();
  await player.playSlot(sector, calm);
  expect(read).toHaveBeenCalledTimes(8);
});
test('a third slot cannot evict playing or fading buffers and warns once', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { player, sources } = setup();
  await player.playSlot(sector, calm);
  await player.playSlot(slotFor(slots, 'foundry'), calm);
  await player.playSlot(slotFor(slots, 'stacks'), calm);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(sources).toHaveLength(4);
  expect(sources[2]?.stop).not.toHaveBeenCalled();
  expect(player.decodedBytes()).toBe(69120000);
});
