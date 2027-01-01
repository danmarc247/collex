/** Spec generated-media: origin, Zone hues, saturation, loop seam, silence, provenance and size budgets. */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { TELEGRAPH } from '../../../src/game/view/fx/fx-tuning';
import { chromaOf } from '../../../src/game/view/level/harmony/colour';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { LIGHT_WALLS } from '../../../src/game/view/level/stations/lightWallTuning';
import { TILESET_IDS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { wallReel } from '../../../src/game/view/level/transmissions';
import type { Tier } from '../../../src/sim/items';
import { TIER_COLORS } from '../../../src/sim/items/tuning';

const ROOT = resolve(import.meta.dirname, '../../..');
const MURALS_DIR = join(ROOT, 'public/assets/murals');
const FILMS_DIR = join(ROOT, 'public/assets/transmissions');
const SOURCES_PATH = join(ROOT, 'assets-src/SOURCES.md');
const CREDITS_PATH = join(ROOT, 'src/game/hud/menus/credits.ts');

const WALL_PLACES = TILESET_IDS.filter((id) => LIGHT_WALLS[id].kind !== 'none');

/** Least saturated of attack warnings and coloured loot tiers (OKLab chroma). */
const LOUDEST = Math.min(
  ...[TELEGRAPH.color, ...[2, 3, 4, 5, 6].map((t) => TIER_COLORS[t as Tier])].map((c) =>
    chromaOf(new THREE.Color(c)),
  ),
);

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function hexToHueAndChroma(hex: number): { hue: number; chroma: number } {
  const [, a, b] = rgbToLab(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
  return { hue: Math.atan2(b, a), chroma: Math.hypot(a, b) };
}

function angleDeg(a: number, b: number): number {
  let d = Math.abs(a - b);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return (d * 180) / Math.PI;
}

function checkZonePixels(rgb: Uint8Array | Buffer, place: TilesetId) {
  const pal = ZONE_PALETTES[place];
  const targets = [pal.light, pal.accent].map(hexToHueAndChroma).filter((h) => h.chroma > 0.015);
  const n = rgb.length / 3;
  let coloured = 0;
  let near = 0;
  const chromas: number[] = [];
  for (let i = 0; i < n; i++) {
    const [L, a, b] = rgbToLab(
      (rgb[i * 3] as number) / 255,
      (rgb[i * 3 + 1] as number) / 255,
      (rgb[i * 3 + 2] as number) / 255,
    );
    const c = Math.hypot(a, b);
    chromas.push(c);
    // Low-chroma or near-black pixels have undefined/quantized hue in 8-bit lossy sRGB/YUV.
    if (c <= 0.05 || L < 0.25) continue;
    coloured++;
    const h = Math.atan2(b, a);
    if (targets.some((t) => angleDeg(h, t.hue) <= 18)) near++;
  }
  chromas.sort((x, y) => x - y);
  const p995 = chromas[Math.floor(chromas.length * 0.995)] ?? 0;
  return { share: coloured === 0 ? 1 : near / coloured, coloured, p995 };
}

function probeVideo(file: string) {
  const raw = execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file], {
    encoding: 'utf8',
  });
  return JSON.parse(raw) as {
    streams: Array<{ codec_type: string; codec_name: string; width?: number; height?: number }>;
    format: { duration?: string; tags?: Record<string, string> };
  };
}

function decodeFrames(file: string, w = 256, h = 128): Buffer[] {
  const buf = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      file,
      '-vf',
      `scale=${w}:${h}:flags=area`,
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ],
    { maxBuffer: 1 << 27 },
  );
  const frameBytes = w * h * 3;
  const count = Math.floor(buf.length / frameBytes);
  const frames: Buffer[] = [];
  for (let i = 0; i < count; i++) frames.push(buf.subarray(i * frameBytes, (i + 1) * frameBytes));
  return frames;
}

function frameMae(a: Buffer, b: Buffer): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs((a[i] as number) - (b[i] as number));
  return sum / a.length;
}

function filmedPlaces(): Array<{ place: TilesetId; reel: string; file: string }> {
  const out: Array<{ place: TilesetId; reel: string; file: string }> = [];
  for (const place of TILESET_IDS) {
    const reel = wallReel(place);
    if (reel) out.push({ place, reel, file: join(FILMS_DIR, `${reel}.webm`) });
  }
  return out;
}

describe('generated media: known origin', () => {
  // Scenario: Origin of every file
  test('every shipped mural and film has an entry in SOURCES.md, uses allowed models, and credits label model-made films', () => {
    const sources = readFileSync(SOURCES_PATH, 'utf8');
    const credits = readFileSync(CREDITS_PATH, 'utf8');
    const murals = readdirSync(MURALS_DIR).filter((f) => f.endsWith('.webp'));
    const films = readdirSync(FILMS_DIR).filter((f) => f.endsWith('.webm'));

    // Every light-wall place (16 lit + 4 ink = 20) has its own unique mural file.
    const usedMurals = new Set<string>();
    for (const place of WALL_PLACES) {
      const entry = LIGHT_WALLS[place];
      const path = entry.mural ?? entry.plate;
      expect(path, `${place} mural`).toBeTruthy();
      expect(existsSync(join(ROOT, 'public', path as string)), `${place} file exists`).toBe(true);
      usedMurals.add((path as string).replace(/^\/assets\/murals\//, ''));
    }
    expect(usedMurals.size).toBe(WALL_PLACES.length);
    expect(murals.sort()).toEqual([...usedMurals].sort());

    // 6 to 10 silent looping films, no dead unused webm files in public/assets/transmissions/.
    const filmed = filmedPlaces();
    expect(filmed.length).toBeGreaterThanOrEqual(6);
    expect(filmed.length).toBeLessThanOrEqual(10);
    const usedFilms = new Set(filmed.map((f) => `${f.reel}.webm`));
    expect(films.sort()).toEqual([...usedFilms].sort());

    // SOURCES.md records every mural and film with tool/model/licence and never names FLUX.
    expect(sources).not.toMatch(/\bFLUX(?:\.3|\b)/i);
    for (const file of murals) {
      const stem = file.replace(/\.webp$/, '');
      const hasDirect = sources.includes(file) || sources.includes(stem);
      expect(hasDirect, `SOURCES.md mentions mural ${file}`).toBe(true);
    }
    expect(sources).toMatch(/Ming Image 0\.2/i);
    expect(sources).toMatch(/scripts\/media\//);
    for (const file of films) {
      const stem = file.replace(/\.webm$/, '');
      expect(sources.includes(file) || sources.includes(stem), `SOURCES.md mentions film ${file}`).toBe(true);
    }
    expect(sources).toMatch(/model-made|AI-generated/i);
    expect(sources).toMatch(/LTX-2\.5|MiniMax H3/i);

    // Credits disclose model-made films.
    expect(credits).toMatch(/AI-generated|model-made/i);
    if (/MiniMax H3/i.test(sources)) expect(credits).toMatch(/MiniMax H3/i);
    if (/LTX-2\.5/i.test(sources)) expect(credits).toMatch(/LTX-2\.5/i);
  });
});

/** Rows of the table of sources by the shipped files they name, `a/{b,c}.ext` written out. */
function sourceRows(): Map<string, { source: string; licence: string }> {
  const rows = new Map<string, { source: string; licence: string }>();
  for (const line of readFileSync(SOURCES_PATH, 'utf8').split('\n')) {
    const [, files, source = '', , licence = ''] = line.split('|').map((cell) => cell.trim());
    for (const [, head, names, tail] of (files ?? '').matchAll(
      /(public\/assets\/[\w/-]+\/)\{([^}]+)\}(\.\w+)/g,
    ))
      for (const name of (names as string).split(',')) rows.set(`${head}${name}${tail}`, { source, licence });
    for (const [file] of (files ?? '').matchAll(/public\/assets\/[\w/-]+\.\w+/g))
      rows.set(file, { source, licence });
  }
  return rows;
}

describe('generated media: licence of every file', () => {
  // Scenario: Origin of every file
  test('each picture, film and pattern has its own entry with a tool and a licence that leaves its use free', () => {
    const rows = sourceRows();
    for (const folder of ['murals', 'transmissions', 'patterns']) {
      const files = readdirSync(join(ROOT, 'public/assets', folder));
      expect(files.length, folder).toBeGreaterThan(0);
      for (const file of files) {
        const row = rows.get(`public/assets/${folder}/${file}`);
        expect(row, `${folder}/${file} has an entry`).toBeDefined();
        const { source = '', licence = '' } = row ?? {};
        // The tool: what made it, with the script that makes it again.
        const scripts = [...source.matchAll(/`(scripts\/[\w./-]+)`/g)].map(([, path]) => path as string);
        expect(scripts.length, `${file} names its tool`).toBeGreaterThan(0);
        for (const script of scripts) expect(existsSync(join(ROOT, script)), script).toBe(true);
        expect(licence, `${file} has a licence`).toMatch(
          /\b(MIT|AGPL-3\.0|Apache-2\.0|CC0)\b|owner approval/,
        );
        expect(`${source} ${licence}`, file).not.toMatch(
          /non-?commercial|CC[ -]BY[ -]NC|research only|OpenRAIL/i,
        );
      }
    }
  });
});

describe('generated media: Zone palettes', () => {
  // Scenario: Hues of a picture
  test('every generated mural and sample film frames stay within the two hues of their Zone and below warning saturation', async () => {
    for (const place of WALL_PLACES) {
      const rel = LIGHT_WALLS[place].mural ?? LIGHT_WALLS[place].plate;
      expect(rel, place).toBeTruthy();
      const file = join(ROOT, 'public', rel as string);
      const { data } = await sharp(file)
        .removeAlpha()
        .toColourspace('srgb')
        .resize(384, 192, { fit: 'fill' })
        .raw()
        .toBuffer({ resolveWithObject: true });
      const { share, p995 } = checkZonePixels(data, place);
      expect(share, `${place} mural hue match`).toBeGreaterThanOrEqual(0.97);
      expect(p995, `${place} mural chroma < warnings/loot (${LOUDEST.toFixed(3)})`).toBeLessThan(LOUDEST);
    }

    for (const { place, reel, file } of filmedPlaces()) {
      expect(existsSync(file), file).toBe(true);
      const frames = decodeFrames(file, 256, 128);
      expect(frames.length, `${reel} frame count`).toBeGreaterThanOrEqual(48);
      const picks = [
        0,
        Math.floor(frames.length / 3),
        Math.floor((frames.length * 2) / 3),
        frames.length - 1,
      ];
      for (const idx of picks) {
        const { share, p995 } = checkZonePixels(frames[idx] as Buffer, place);
        expect(share, `${place}/${reel} frame ${idx} hue match`).toBeGreaterThanOrEqual(0.97);
        expect(p995, `${place}/${reel} frame ${idx} chroma < warnings/loot`).toBeLessThan(LOUDEST);
      }
    }
  }, 60_000);
});

describe('generated media: loops, silence and budgets', () => {
  // Scenario: Seam of a loop
  test('every film loops without a visible jump, has no audio track, keeps provenance metadata, and fits budgets', () => {
    const filmed = filmedPlaces();
    let totalFilmBytes = 0;
    for (const { reel, file } of filmed) {
      expect(existsSync(file), file).toBe(true);
      const bytes = statSync(file).size;
      totalFilmBytes += bytes;
      expect(bytes, `${reel} size <= 950 KB`).toBeLessThanOrEqual(950 * 1024);

      const info = probeVideo(file);
      const audioStreams = info.streams.filter((s) => s.codec_type === 'audio');
      expect(audioStreams, `${reel} silent (no audio track)`).toHaveLength(0);
      const duration = Number(info.format.duration ?? '0');
      expect(duration, `${reel} duration 1.8..4.5 s`).toBeGreaterThanOrEqual(1.8);
      expect(duration, `${reel} duration 1.8..4.5 s`).toBeLessThanOrEqual(4.5);

      const tags = JSON.stringify(info.format.tags ?? {});
      expect(tags, `${reel} provenance metadata`).toMatch(/LTX-2\.5|MiniMax H3|model-made|AI-generated/i);

      const frames = decodeFrames(file, 256, 128);
      const first = frames[0] as Buffer;
      const last = frames[frames.length - 1] as Buffer;
      const seamDiff = frameMae(last, first);
      const midDiffs: number[] = [];
      const from = Math.floor(frames.length * 0.2);
      const to = Math.floor(frames.length * 0.8);
      for (let i = from; i < to; i++) midDiffs.push(frameMae(frames[i] as Buffer, frames[i + 1] as Buffer));
      midDiffs.sort((a, b) => a - b);
      const maxMid = midDiffs[midDiffs.length - 1] ?? 0;
      const medianMid = midDiffs[Math.floor(midDiffs.length / 2)] ?? 0;
      // The film actually moves in the middle.
      expect(medianMid, `${reel} moves`).toBeGreaterThan(0.15);
      // Seam jump does not exceed neighboring frame differences in the middle.
      expect(
        seamDiff,
        `${reel} seam (${seamDiff.toFixed(2)}) <= middle max (${maxMid.toFixed(2)})`,
      ).toBeLessThanOrEqual(Math.max(maxMid * 1.1, medianMid * 1.5));
    }
    // Smaller than the previous 15 MB folder.
    expect(totalFilmBytes, 'total transmissions folder <= 6 MB').toBeLessThanOrEqual(6 * 1024 * 1024);

    // Murals folder compact as well (19/20 <= 250 KB; densest 1536x768 engraving <= 350 KB).
    for (const file of readdirSync(MURALS_DIR).filter((f) => f.endsWith('.webp'))) {
      expect(statSync(join(MURALS_DIR, file)).size, file).toBeLessThanOrEqual(350 * 1024);
    }
  }, 60_000);
});
