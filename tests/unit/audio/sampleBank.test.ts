import { expect, test, vi } from 'vitest';
import { createSampleBank, type SampleBankOptions } from '../../../src/engine/audio/samples/bank';
import { SAMPLES, type SampleDef, sampleFile, sampleFiles } from '../../../src/engine/audio/samples/manifest';
import { SOUNDS } from '../../../src/engine/audio/sounds';

const RATE = 48000;
/** A decoded file of 100 samples whose first value tells the files apart. */
const audio = (id: number) => {
  const data = new Float32Array(100).fill(0.1);
  data[0] = id;
  return { length: 100, duration: 100 / RATE, sampleRate: RATE, getChannelData: () => data };
};
const context = {
  sampleRate: RATE,
  createBuffer: (_channels: number, length: number, sampleRate: number) => {
    const data = new Float32Array(length);
    return { length, duration: length / sampleRate, sampleRate, getChannelData: () => data };
  },
  decodeAudioData: vi.fn(async (bytes: ArrayBuffer) => {
    const id = new Uint8Array(bytes)[0] ?? 0;
    if (id === 0) throw new DOMException('cannot decode', 'EncodingError');
    return audio(id / 100);
  }),
} as unknown as BaseAudioContext;

const def = (over: Partial<SampleDef> = {}): SampleDef => ({
  scope: 'core',
  group: 'hit',
  variants: 4,
  gain: 0.5,
  ...over,
});
/** `_1.ogg` holds byte 1 and so on; `broken` lists the variants that cannot be decoded. */
const reader = (broken: readonly number[] = []) =>
  vi.fn(async (path: string) => {
    const n = Number(path.match(/_(\d+)\.ogg$/)?.[1]);
    return new Uint8Array([broken.includes(n) ? 0 : n]).buffer;
  });
const bank = (table: Record<string, SampleDef>, over: Partial<SampleBankOptions> = {}) =>
  createSampleBank({ context, table, read: reader(), seed: 5, ...over });
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
const idOf = (take: { buffer: AudioBuffer } | undefined) => take?.buffer.getChannelData(0)[0];

// Scenario: Ten hits in a row
test('ten hits in a row never repeat a variant, use all four, and are the same for one seed', async () => {
  const run = async () => {
    const b = bank({ hit: def() });
    b.open();
    await settled();
    return Array.from({ length: 10 }, () => idOf(b.pick('hit')));
  };
  const ids = await run();
  for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
  expect(new Set(ids).size).toBe(4);
  expect(await run()).toEqual(ids);
});

// Scenario: Missing file
test('nothing is picked before the first click, while loading, when files are missing or broken', async () => {
  const closed = bank({ hit: def() });
  await settled();
  expect(closed.pick('hit')).toBeUndefined();

  const loading = bank({ hit: def() }, { read: () => new Promise(() => {}) });
  loading.open();
  await settled();
  expect(loading.pick('hit')).toBeUndefined();

  const missing = bank({ hit: def() }, { read: async () => Promise.reject(new Error('404')) });
  missing.open();
  await settled();
  expect(missing.pick('hit')).toBeUndefined();

  const broken = bank({ hit: def() }, { read: reader([1, 2, 3, 4]) });
  broken.open();
  await settled();
  expect(broken.pick('hit')).toBeUndefined();
  expect(broken.pick('unknown')).toBeUndefined();
});

test('some broken variants leave the others; a single one left would repeat itself, so none plays', async () => {
  const two = bank({ hit: def() }, { read: reader([1, 3]) });
  two.open();
  await settled();
  expect(new Set(Array.from({ length: 6 }, () => idOf(two.pick('hit'))))).toHaveProperty('size', 2);
  const one = bank({ hit: def() }, { read: reader([1, 3, 4]) });
  one.open();
  await settled();
  expect(one.pick('hit')).toBeUndefined();
  const rare = bank({ level: def({ variants: 1 }) });
  rare.open();
  await settled();
  expect(rare.pick('level')).toBeDefined();
});

test('every file is read and decoded once; a Sector drops the sounds of the one before', async () => {
  const read = reader();
  const table = {
    hit: def({ variants: 2 }),
    a: def({ scope: 'sector-1', variants: 2 }),
    b: def({ scope: 'sector-2', variants: 2 }),
  };
  const b = bank(table, { read });
  b.open();
  await settled();
  b.open();
  b.enter(1, 'corroded_noir');
  await settled();
  expect(read).toHaveBeenCalledTimes(4);
  expect(b.pick('b')).toBeUndefined();
  b.enter(2, 'amber_dew');
  await settled();
  expect(b.pick('a')).toBeUndefined();
  expect(b.pick('b')).toBeDefined();
  expect(b.pick('hit')).toBeDefined();
  expect(read).toHaveBeenCalledTimes(6);
});

test('the sound of a boss loads with its own Zone and leaves with it', async () => {
  const read = reader();
  const b = bank(
    {
      boss: def({ scope: 'sector-1', place: 'corroded_noir', variants: 1 }),
      other: def({ scope: 'sector-1' }),
    },
    { read },
  );
  b.open();
  b.enter(1, 'subdeck_media');
  await settled();
  expect(b.pick('boss')).toBeUndefined();
  expect(read).toHaveBeenCalledTimes(4);
  b.enter(1, 'corroded_noir');
  await settled();
  expect(b.pick('boss')).toBeDefined();
  expect(read).toHaveBeenCalledTimes(5);
  b.enter(1, 'cyanotype_vault');
  expect(b.pick('boss')).toBeUndefined();
  expect(b.pick('other')).toBeDefined();
});

test('a file that arrives after its Sector was left is not kept', async () => {
  const waiting: ((bytes: ArrayBuffer) => void)[] = [];
  const b = bank(
    { a: def({ scope: 'sector-1', variants: 1 }) },
    { read: () => new Promise((resolve) => waiting.push(resolve)) },
  );
  b.open();
  b.enter(2, 'amber_dew');
  for (const answer of waiting) answer(new Uint8Array([1]).buffer);
  await settled();
  expect(b.pick('a')).toBeUndefined();
  expect(b.stats().decoded).toBe(0);
});

test('the place answers a recorded hit as it answers a generated one, and a warning stays dry', async () => {
  const b = bank({ hit: def(), telegraph: def({ group: 'warning' }) });
  b.open();
  await settled();
  expect(b.pick('hit')?.buffer.length).toBe(100);
  b.enter(1, 'corroded_noir');
  expect(b.pick('hit')?.buffer.length).toBeGreaterThan(1000);
  expect(b.pick('telegraph')?.buffer.length).toBe(100);
});

test('quiet moments prepare one variant at a time', async () => {
  const b = bank({ hit: def() });
  b.open();
  b.enter(1, 'corroded_noir');
  await settled();
  const steps = [0, 0, 0, 0, 0].map(() => b.warm());
  expect(steps).toEqual([true, true, true, true, false]);
});

test('every recording has a generated sound of the same name to fall back on', () => {
  expect(Object.keys(SAMPLES).filter((name) => !SOUNDS[name])).toEqual([]);
  expect(sampleFile('hit', def(), 2)).toBe('assets/sounds/hit/hit_2.ogg');
  expect(sampleFiles('sector-3', { a: def({ scope: 'sector-3', variants: 1 }), hit: def() })).toEqual([
    'assets/sounds/hit/a_1.ogg',
  ]);
});

test('reviewing a distant cue loads just that cue and leaves the active sector in place', async () => {
  const b = bank({
    here: def({ scope: 'sector-1' }),
    there: def({ scope: 'sector-5' }),
    other: def({ scope: 'sector-5' }),
  });
  b.enter(1, undefined);
  b.open();
  b.preview('there');
  await settled();
  expect(b.variant('there', 0)).toBeDefined();
  expect(b.pick('here')).toBeDefined();
  expect(b.pick('other')).toBeUndefined();
  b.preview('here');
  expect(b.variant('there', 0)).toBeUndefined();
});

test('a rejected warning stays available for comparison but cannot mask its generated fallback', async () => {
  const b = bank({ telegraph_runner: def({ reviewOnly: true }) });
  b.open();
  await settled();
  expect(b.stats().decoded).toBe(0);
  b.preview('telegraph_runner');
  await settled();
  expect(b.variant('telegraph_runner', 0)).toBeDefined();
  expect(b.pick('telegraph_runner')).toBeUndefined();
});

test('the sound of the place itself is read before everything else that waits', async () => {
  const read = reader();
  const b = bank(
    { hit: def(), boss: def({ scope: 'sector-1', place: 'corroded_noir', variants: 1 }) },
    { read },
  );
  b.enter(1, 'corroded_noir');
  b.open();
  await settled();
  expect(read.mock.calls[0]?.[0]).toBe('assets/sounds/hit/boss_1.ogg');
  expect(read).toHaveBeenCalledTimes(5);
});
