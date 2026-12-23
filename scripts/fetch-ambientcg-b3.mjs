#!/usr/bin/env node
/**
 * Fetches 6 harsh, weathered, gritty CC0 1K-JPG PBR surface texture sets from ambientCG API v3
 * (`_Color`, `_NormalGL`, `_AmbientOcclusion`, `_Roughness`, `_Metalness`) fitting Collex's
 * brutalist/industrial palette (`MOOD.md` & `Collex-2hx`: corroded iron, oil-stained cracked concrete,
 * rusted metal grating, raw brutalist plaster, scorched asphalt, weathered dark slate) and packs them
 * into `public/assets/textures/acg_b3_<id>_{color,orm,normal}.webp` (1024x1024 WebP via sharp).
 *
 * Follows `.agents/skills/assets-sourcing/SKILL.md` and `assets-pipeline/SKILL.md`:
 * - Sends `User-Agent: collex-asset-fetch/1.0 (https://github.com/danmarc247/collex)`
 * - Queries `https://ambientcg.com/api/v3/assets?id=<id>&include=downloads`
 * - One request at a time, ~1 s apart
 * - Extracts only Color, NormalGL, AmbientOcclusion, Roughness, Metalness (never NormalDX)
 * - Packs ORM (R=AO, G=Roughness, B=Metalness) using 0-fill if Metalness/AO is absent
 *
 * Usage: node scripts/fetch-ambientcg-b3.mjs [--force] [id ...]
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

/**
 * Six CC0 ambientCG 1K-JPG materials chosen to match `MOOD.md` and `Collex-2hx`:
 * - Metal025: corroded / rusted iron
 * - Concrete041A: oil-stained cracked concrete with exposed mesh/damage
 * - Grate002: rusted metal grating / gutter plate
 * - Plaster001: raw brutalist plaster / stucco wall
 * - Asphalt022: scorched / cracked dark asphalt
 * - Rock038: weathered dark slate / rock terrain
 */
export const B3_AMBIENTCG_IDS = [
  'Metal025',
  'Concrete041A',
  'Grate002',
  'Plaster001',
  'Asphalt022',
  'Rock038',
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
const targets = B3_AMBIENTCG_IDS.filter((id) => only.size === 0 || only.has(id));

if (targets.length === 0) {
  console.error('[acg-b3] No matching texture IDs selected.');
  process.exit(1);
}

for (const id of targets) {
  const outPaths = {
    color: join(outDir, `acg_b3_${id.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()}_color.webp`),
    orm: join(outDir, `acg_b3_${id.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()}_orm.webp`),
    normal: join(outDir, `acg_b3_${id.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()}_normal.webp`),
  };

  if (!force && only.size === 0 && Object.values(outPaths).every((p) => existsSync(p))) {
    console.log(`[acg-b3] ${id} already present, skipping`);
    continue;
  }

  const rawDir = join(rawRoot, id);
  const mapPath = (m) => join(rawDir, `${id}_${RES}_${m}.jpg`);

  if (force || !existsSync(join(rawDir, '.done'))) {
    console.log(`[acg-b3] querying metadata for ${id}...`);
    const meta = await fetchJson(`https://ambientcg.com/api/v3/assets?id=${id}&include=downloads`);
    const dl = meta.assets?.[0]?.downloads?.find((d) => d.attributes === RES);
    if (!dl?.url) {
      throw new Error(`${id}: no ${RES} download available`);
    }

    console.log(`[acg-b3] downloading ${dl.url}...`);
    const zipBuf = await fetchBuffer(dl.url);
    mkdirSync(rawDir, { recursive: true });
    const zipPath = join(rawDir, `${id}_${RES}.zip`);
    writeFileSync(zipPath, zipBuf);

    try {
      execFileSync('unzip', ['-o', '-q', zipPath, ...MAPS.map((m) => `*_${m}.jpg`), '-d', rawDir], {
        stdio: 'inherit',
      });
    } catch (e) {
      // unzip exits 11 when an optional map pattern (e.g. Metalness) is absent from the archive.
      if (e.status !== 11) throw e;
    } finally {
      rmSync(zipPath, { force: true });
    }

    if (!existsSync(mapPath('Color')) || !existsSync(mapPath('NormalGL'))) {
      throw new Error(`${id}: required Color or NormalGL map missing after extract`);
    }
    writeFileSync(join(rawDir, '.done'), `${new Date().toISOString()}\n`);
  } else {
    console.log(`[acg-b3] using cached raw maps for ${id}`);
  }

  const hasAo = existsSync(mapPath('AmbientOcclusion'));
  const hasRough = existsSync(mapPath('Roughness'));
  const hasMetal = existsSync(mapPath('Metalness'));

  const readGrey = async (_mapName, fallbackFill) =>
    existsSync(mapPath(_mapName))
      ? sharp(mapPath(_mapName)).resize(SIZE, SIZE).extractChannel(0).raw().toBuffer()
      : Buffer.alloc(SIZE * SIZE, fallbackFill);

  const [ao, rough, metal] = await Promise.all([
    readGrey('AmbientOcclusion', 0),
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
  console.log(`[acg-b3] packed ${id} (AO=${hasAo}, Rough=${hasRough}, Metal=${hasMetal}): ${sizes}`);
}

console.log('[acg-b3] done.');
