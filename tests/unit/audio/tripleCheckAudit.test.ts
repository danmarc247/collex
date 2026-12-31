/**
 * Independent third-check audit of all generated combat and world sound recordings (task 3.4).
 * Verifies container headers, size budgets, zero pre-title fetches, review-only demotions,
 * ITU-R BS.1770-4 loudness, 4x true peak, DC offset, edge silence, and weather candidate seams.
 */
import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, test } from 'vitest';
import { LAYERS } from '../../../src/engine/audio/layers';
import { createSampleBank } from '../../../src/engine/audio/samples/bank';
import { COMBAT_SAMPLES } from '../../../src/engine/audio/samples/combat.data';
import {
  SAMPLES,
  type SampleDef,
  type SampleScope,
  sampleFile,
  sampleFiles,
} from '../../../src/engine/audio/samples/manifest';
import { WORLD_SAMPLES } from '../../../src/engine/audio/samples/world.data';
import { SOUNDS } from '../../../src/engine/audio/sounds';
import { WORLD_REVIEW_CANDIDATES } from '../../../src/game/overlays/soundComparison';

const execFileAsync = promisify(execFile);
const RATE = 48000;
const SOUNDS_ROOT = 'public/assets/sounds';
const WORLD_GROUPS = new Set(['enemy', 'machine', 'weather', 'room']);

function walkOgg(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkOgg(full));
    else if (entry.name.endsWith('.ogg')) out.push(full);
  }
  return out.sort();
}

/** Recordings with a room of their own have two sides, all others one. */
const channelsOf = (def: SampleDef): number => (def.stereo ? 2 : 1);

function split(x: Float32Array, channels: number): Float32Array[] {
  return Array.from({ length: channels }, (_, c) =>
    Float32Array.from({ length: x.length / channels }, (_, i) => x[i * channels + c] as number),
  );
}

function parseOpusHead(buf: Buffer) {
  if (buf.subarray(0, 4).toString('ascii') !== 'OggS') return null;
  const idx = buf.indexOf(Buffer.from('OpusHead', 'ascii'));
  if (idx < 0 || idx + 19 > buf.length) return null;
  return {
    version: buf.readUInt8(idx + 8),
    channels: buf.readUInt8(idx + 9),
    preSkip: buf.readUInt16LE(idx + 10),
    inputRate: buf.readUInt32LE(idx + 12),
  };
}

/** K-weighted samples at 48 kHz: two cascaded biquads. */
function weighted(x: Float32Array, len: number): Float64Array {
  const y = new Float64Array(len);
  // Stage 1: pre-filter high shelf (48 kHz coefficients)
  let s1x1 = 0;
  let s1x2 = 0;
  let s1y1 = 0;
  let s1y2 = 0;
  // Stage 2: RLB high-pass (48 kHz coefficients)
  let s2x1 = 0;
  let s2x2 = 0;
  let s2y1 = 0;
  let s2y2 = 0;
  for (let i = 0; i < len; i++) {
    const s0 = i < x.length ? (x[i] as number) : 0;
    const w1 =
      1.53512485958697 * s0 -
      2.69169618940638 * s1x1 +
      1.19839281085285 * s1x2 +
      1.69065929318241 * s1y1 -
      0.73248077421585 * s1y2;
    s1x2 = s1x1;
    s1x1 = s0;
    s1y2 = s1y1;
    s1y1 = w1;
    const w2 = w1 - 2.0 * s2x1 + s2x2 + 1.99004745483398 * s2y1 - 0.99007225036621 * s2y2;
    s2x2 = s2x1;
    s2x1 = w1;
    s2y2 = s2y1;
    s2y1 = w2;
    y[i] = w2;
  }
  return y;
}

/** Exact ITU-R BS.1770-4: the power of both sides added, gated 400 ms blocks. */
function measureLufs(channels: readonly Float32Array[]): number {
  const len = Math.max(19200, channels[0]?.length ?? 0);
  const sides = channels.map((x) => weighted(x, len));
  const cum = new Float64Array(len + 1);
  for (let i = 0; i < len; i++) {
    let power = 0;
    for (const y of sides) power += (y[i] as number) ** 2;
    cum[i + 1] = (cum[i] as number) + power;
  }
  const blocks: number[] = [];
  for (let start = 0; start + 19200 <= len; start += 4800) {
    const meanSq = ((cum[start + 19200] as number) - (cum[start] as number)) / 19200;
    if (10 * Math.log10(Math.max(1e-16, meanSq)) - 0.691 > -70) blocks.push(meanSq);
  }
  if (blocks.length === 0) return Number.NEGATIVE_INFINITY;
  const prelim = blocks.reduce((a, b) => a + b, 0) / blocks.length;
  const gated = blocks.filter((b) => b >= prelim * 0.1);
  const finalMean = gated.reduce((a, b) => a + b, 0) / gated.length;
  return 10 * Math.log10(Math.max(1e-16, finalMean)) - 0.691;
}

/** 4x windowed-sinc true peak evaluated around samples near the sample peak. */
function measureTruePeakDb(x: Float32Array): number {
  let maxSample = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i] as number);
    if (a > maxSample) maxSample = a;
  }
  let maxInterp = maxSample;
  const threshold = maxSample * 0.7;
  const taps = 12;
  for (let i = 0; i < x.length; i++) {
    if (Math.abs(x[i] as number) < threshold) continue;
    for (let sub = 1; sub <= 3; sub++) {
      const frac = sub * 0.25;
      let acc = 0;
      for (let k = -taps + 1; k <= taps; k++) {
        const idx = i + k;
        if (idx < 0 || idx >= x.length) continue;
        const d = k - frac;
        const sinc = Math.sin(Math.PI * d) / (Math.PI * d);
        const win = 0.54 + 0.46 * Math.cos((Math.PI * d) / taps);
        acc += (x[idx] as number) * sinc * win;
      }
      const a = Math.abs(acc);
      if (a > maxInterp) maxInterp = a;
    }
  }
  return 20 * Math.log10(Math.max(1e-12, maxInterp));
}

async function decodeOgg(path: string): Promise<Float32Array> {
  const { stdout } = await execFileAsync('ffmpeg', ['-v', 'error', '-i', path, '-f', 'f32le', '-'], {
    encoding: 'buffer',
    maxBuffer: 8 * 1024 * 1024,
  });
  return new Float32Array(stdout.buffer, stdout.byteOffset, stdout.byteLength / 4);
}

async function mapPool<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const i = cursor++;
        out[i] = await fn(items[i] as T);
      }
    }),
  );
  return out;
}

describe('independent triple-check audit of all generated recordings', () => {
  test('manifest covers every packaged Ogg Opus file with mono 48 kHz headers (two channels only where the table says stereo), identified takes, and valid fallbacks', () => {
    const expected = new Set<string>();
    for (const [name, def] of Object.entries(SAMPLES)) {
      expect(SOUNDS[name], `missing generated fallback for ${name}`).toBeDefined();
      // Boss entrances and loot signatures have a single recognisable take.
      expect(def.variants, `${name} variants`).toBeGreaterThanOrEqual(
        def.group === 'entrance' || def.group === 'loot' ? 1 : 4,
      );
      const effectiveGain = (SOUNDS[name]?.gain ?? 0) * def.gain;
      expect(effectiveGain, `${name} effective gain`).toBeGreaterThan(0);
      if (/telegraph/.test(name)) {
        expect(effectiveGain, `${name} telegraph gain should stay below clamp01`).toBeLessThanOrEqual(1);
      }
      for (let v = 1; v <= def.variants; v++) {
        const rel = `public/${sampleFile(name, def, v)}`;
        expected.add(rel);
        expect(existsSync(rel), `missing ${rel}`).toBe(true);
        const head = parseOpusHead(readFileSync(rel).subarray(0, 128));
        expect(head, `invalid OpusHead in ${rel}`).not.toBeNull();
        expect(head?.version).toBe(1);
        expect(head?.channels, `${rel} channels`).toBe(channelsOf(def));
        expect(head?.inputRate, `${rel} must be 48 kHz`).toBe(RATE);
      }
    }
    const onDisk = new Set(walkOgg(SOUNDS_ROOT));
    expect([...onDisk].filter((p) => !expected.has(p))).toEqual([]);
    expect([...expected].filter((p) => !onDisk.has(p))).toEqual([]);
    expect(Object.keys(COMBAT_SAMPLES).length).toBe(21);
    expect(Object.keys(WORLD_SAMPLES).length).toBe(107);
    // The 512 of the combat and world tables, and those of the tables added since.
    const files = (table: Readonly<Record<string, SampleDef>>) =>
      Object.values(table).reduce((n, d) => n + d.variants, 0);
    expect(files(COMBAT_SAMPLES) + files(WORLD_SAMPLES)).toBe(512);
    expect(onDisk.size).toBe(files(SAMPLES));
  });

  test('size budgets hold for per-file (<=60 KB), pre-title (0 B <= 300 KB), and core + any Sector (<=1.5 MB)', () => {
    let readsBeforeOpen = 0;
    const bank = createSampleBank({
      context: { sampleRate: RATE } as unknown as BaseAudioContext,
      read: async () => {
        readsBeforeOpen++;
        return new ArrayBuffer(0);
      },
    });
    bank.enter(1, 'corroded_noir');
    expect(readsBeforeOpen).toBe(0);
    bank.dispose();

    const coreBytes = sampleFiles('core').reduce((sum, p) => sum + statSync(`public/${p}`).size, 0);
    for (const sector of [1, 2, 3, 4, 5] as const) {
      const scope: SampleScope = `sector-${sector}`;
      const sectorPaths = sampleFiles(scope);
      let sectorBytes = 0;
      for (const p of sectorPaths) {
        const size = statSync(`public/${p}`).size;
        expect(size, p).toBeLessThanOrEqual(60000);
        sectorBytes += size;
      }
      expect(coreBytes + sectorBytes, `core + ${scope}`).toBeLessThanOrEqual(1500000);
    }
  });

  test('masked runner telegraph stays review-only and world review candidates map to real layers', () => {
    expect(SAMPLES.telegraph_runner?.reviewOnly).toBe(true);
    const layerIds = new Set(LAYERS.map((l) => l.id));
    for (const [name, cand] of Object.entries(WORLD_REVIEW_CANDIDATES)) {
      if (cand.oldLayer !== null) {
        expect(layerIds.has(cand.oldLayer), `${name} oldLayer ${cand.oldLayer}`).toBe(true);
      }
      expect(cand.files.length).toBeGreaterThan(0);
    }
  });

  test('decoded audio audit: all packaged Ogg Opus files pass LUFS, true peak, DC, edge, and duration limits', async () => {
    const entries = Object.entries(SAMPLES).flatMap(([name, def]) =>
      Array.from({ length: def.variants }, (_, i) => ({
        name,
        def,
        path: `public/${sampleFile(name, def, i + 1)}`,
      })),
    );
    const failures: string[] = [];
    await mapPool(entries, 4, async ({ name, def, path }) => {
      const x = await decodeOgg(path);
      const sides = split(x, channelsOf(def));
      const length = sides[0]?.length ?? 0;
      const dur = length / RATE;
      const lufs = measureLufs(sides);
      const tp = Math.max(...sides.map(measureTruePeakDb));
      let sum = 0;
      let finite = true;
      for (let i = 0; i < x.length; i++) {
        const v = x[i] as number;
        if (!Number.isFinite(v)) finite = false;
        sum += v;
      }
      const dc = sum / x.length;
      const edge = Math.max(...sides.flatMap((s) => [Math.abs(s[0] ?? 0), Math.abs(s[length - 1] ?? 0)]));
      const maxDur = WORLD_GROUPS.has(def.group)
        ? 6
        : def.group === 'entrance' || def.group === 'loot'
          ? 3.1
          : 2;
      if (
        !finite ||
        dur < 0.04 ||
        dur > maxDur ||
        Math.abs(lufs + 18) > 1.0 ||
        tp > -1.5 ||
        Math.abs(dc) > 0.001 ||
        edge > 0.002
      ) {
        failures.push(
          `${path} (${name}): dur=${dur.toFixed(3)}s lufs=${lufs.toFixed(2)} tp=${tp.toFixed(2)} dc=${dc.toFixed(5)} edge=${edge.toFixed(5)}`,
        );
      }
    });
    expect(failures).toEqual([]);

    // Also verify local weather review texture loop seams when the review folder is present.
    const texDir = 'review/2026-12-30/media-sound-world/textures';
    if (existsSync(texDir)) {
      const texFiles = walkOgg(texDir);
      expect(texFiles.length).toBe(6);
      await mapPool(texFiles, 4, async (path) => {
        expect(statSync(path).size, path).toBeLessThanOrEqual(60000);
        const x = await decodeOgg(path);
        expect(x.length, path).toBe(6 * RATE);
        expect(measureTruePeakDb(x), path).toBeLessThanOrEqual(-1.5);
        const seam = Math.abs((x[x.length - 1] ?? 0) - (x[0] ?? 0));
        const diffs = new Float32Array(x.length - 1);
        for (let i = 0; i < diffs.length; i++) diffs[i] = Math.abs((x[i + 1] as number) - (x[i] as number));
        diffs.sort();
        const p99 = diffs[Math.floor(diffs.length * 0.99)] ?? 0;
        expect(seam, `${path} seam step exceeds p99`).toBeLessThanOrEqual(p99);
      });
    }
  }, 30000);
});
