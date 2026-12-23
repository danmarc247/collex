#!/usr/bin/env node
/**
 * Fetches 6 harsh, weathered, gritty CC0 1K-JPG PBR surface texture sets from ambientCG API v3
 * (Batch 4: `acg_b4_*.webp` — corroded steel, stained concrete, cracked asphalt, dark brick/masonry,
 * industrial metal, weathered plaster) and packs them into 1024px WebP.
 *
 * CRITICAL: Missing AmbientOcclusion defaults to 255 (white / no occlusion), NEVER 0!
 *
 * Usage: node scripts/fetch-ambientcg-b4.mjs [--force] [id ...]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const UA = 'collex-asset-fetch/1.0 (https://github.com/danmarc247/collex)';
const DELAY_MS = 1050;
const RES = '1K-JPG';
const SIZE = 1024;
const MAPS = ['Color', 'NormalGL', 'AmbientOcclusion', 'Roughness', 'Metalness'];

export const B4_AMBIENTCG_IDS = [
  'Metal035',
  'Concrete038',
  'Asphalt030',
  'Bricks039',
  'Metal036',
  'Plaster004',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const rawRoot = join('assets-src', 'raw', 'ambientcg');
const outDir = join('public', 'assets', 'textures');
mkdirSync(rawRoot, { recursive: true });
mkdirSync(outDir, { recursive: true });

async function getResponse(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res;
}

async function fetchJson(url) {
  const res = await getResponse(url);
  const data = await res.json();
  await sleep(DELAY_MS);
  return data;
}

async function fetchBuffer(url) {
  const res = await getResponse(url);
  const buf = Buffer.from(await res.arrayBuffer());
  await sleep(DELAY_MS);
  return buf;
}

const rawArgs = process.argv.slice(2);
const force = rawArgs.includes('--force');
const only = new Set(rawArgs.filter((a) => !a.startsWith('--')));
const targets = B4_AMBIENTCG_IDS.filter((id) => only.size === 0 || only.has(id));

if (targets.length === 0) {
  console.error('[acg-b4] No matching texture IDs selected.');
  process.exit(1);
}

for (const id of targets) {
  const outPaths = {
    color: join(outDir, `acg_b4_${id.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()}_color.webp`),
    orm: join(outDir, `acg_b4_${id.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()}_orm.webp`),
    normal: join(outDir, `acg_b4_${id.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()}_normal.webp`),
  };

  if (!force && only.size === 0 && Object.values(outPaths).every((p) => existsSync(p))) {
    console.log(`[acg-b4] ${id} already present, skipping`);
    continue;
  }

  const rawDir = join(rawRoot, id);
  const mapPath = (m) => join(rawDir, `${id}_${RES}_${m}.jpg`);

  if (force || !existsSync(join(rawDir, '.done'))) {
    console.log(`[acg-b4] querying metadata for ${id}...`);
    const meta = await fetchJson(`https://ambientcg.com/api/v3/assets?id=${id}&include=downloads`);
    const dl = meta.assets?.[0]?.downloads?.find((d) => d.attributes === RES);
    if (!dl?.url) {
      throw new Error(`${id}: no ${RES} download available`);
    }

    console.log(`[acg-b4] downloading ${dl.url}...`);
    const zipBuf = await fetchBuffer(dl.url);
    mkdirSync(rawDir, { recursive: true });
    const zipPath = join(rawDir, `${id}_${RES}.zip`);
    writeFileSync(zipPath, zipBuf);

    try {
      execFileSync('unzip', ['-o', '-q', zipPath, ...MAPS.map((m) => `*_${m}.jpg`), '-d', rawDir], {
        stdio: 'inherit',
      });
    } catch (e) {
      if (e.status !== 11) throw e;
    } finally {
      rmSync(zipPath, { force: true });
    }

    if (!existsSync(mapPath('Color')) || !existsSync(mapPath('NormalGL'))) {
      throw new Error(`${id}: required Color or NormalGL map missing after extract`);
    }
    writeFileSync(join(rawDir, '.done'), `${new Date().toISOString()}\n`);
  } else {
    console.log(`[acg-b4] using cached raw maps for ${id}`);
  }

  const hasAo = existsSync(mapPath('AmbientOcclusion'));
  const hasRough = existsSync(mapPath('Roughness'));
  const hasMetal = existsSync(mapPath('Metalness'));

  const readGrey = async (_mapName, fallbackFill) =>
    existsSync(mapPath(_mapName))
      ? sharp(mapPath(_mapName)).resize(SIZE, SIZE).extractChannel(0).raw().toBuffer()
      : Buffer.alloc(SIZE * SIZE, fallbackFill);

  const [ao, rough, metal] = await Promise.all([
    readGrey('AmbientOcclusion', 255), // CRITICAL: AmbientOcclusion defaults to 255 (white / no occlusion), never 0
    readGrey('Roughness', 255),
    readGrey('Metalness', 0),
  ]);

  const ormRaw = Buffer.alloc(SIZE * SIZE * 3);
  for (let i = 0; i < SIZE * SIZE; i++) {
    ormRaw[i * 3] = ao[i];
    ormRaw[i * 3 + 1] = rough[i];
    ormRaw[i * 3 + 2] = metal[i];
  }

  await Promise.all([
    sharp(mapPath('Color')).resize(SIZE, SIZE).webp({ quality: 82 }).toFile(outPaths.color),
    sharp(ormRaw, { raw: { width: SIZE, height: SIZE, channels: 3 } })
      .webp({ quality: 90 })
      .toFile(outPaths.orm),
    sharp(mapPath('NormalGL')).resize(SIZE, SIZE).webp({ quality: 90 }).toFile(outPaths.normal),
  ]);

  const sizes = Object.entries(outPaths)
    .map(([k, p]) => `${k}=${statSync(p).size}B`)
    .join(', ');
  console.log(`[acg-b4] packed ${id} (AO=${hasAo}, Rough=${hasRough}, Metal=${hasMetal}): ${sizes}`);
}

console.log('[acg-b4] done.');
