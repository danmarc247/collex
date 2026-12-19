#!/usr/bin/env node
/**
 * Fetches 6 additional CC0 1K PBR surface texture sets from the Poly Haven API
 * (`Diffuse` + `arm` + `nor_gl`) aligned with MOOD.md (`Collex-2hx`:
 * corroded iron, weathered concrete, stained brick/masonry, rough industrial asphalt,
 * rusted steel plate, damp stone) and packs them into
 * `public/assets/textures/ph_b4_<id>_{color,orm,normal}.webp`.
 *
 * Follows `.agents/skills/assets-sourcing/SKILL.md`:
 * - Sends `User-Agent: collex-asset-fetch/1.0`
 * - Queries `https://api.polyhaven.com/assets?t=textures`
 * - One request at a time, ~1 s apart
 * - Verifies every downloaded map against the md5 listed in `/files/<id>`
 *
 * Usage: node scripts/fetch-polyhaven-textures-b4.mjs [--force] [id ...]
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const UA = 'collex-asset-fetch/1.0';
const DELAY_MS = 1050;

/**
 * 6 NEW Poly Haven texture IDs not already present:
 * 1. rusty_corrugated_iron (corroded iron / rusted steel plate)
 * 2. factory_brick (stained brick / masonry)
 * 3. asphalt_03 (rough industrial asphalt)
 * 4. concrete_brick_wall_001 (weathered concrete / masonry)
 * 5. rusty_metal_02 (rusted steel plate)
 * 6. stone_brick_wall_001 (damp stone / masonry)
 */
export const B4_TEXTURE_IDS = [
  'rusty_corrugated_iron',
  'factory_brick',
  'asphalt_03',
  'concrete_brick_wall_001',
  'rusty_metal_02',
  'stone_brick_wall_001',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const outDir = join('public', 'assets', 'textures');
mkdirSync(outDir, { recursive: true });

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const data = await res.json();
  await sleep(DELAY_MS);
  return data;
}

async function fetchVerifiedBuffer(entry, label) {
  if (!entry?.url) throw new Error(`Missing download URL for ${label}`);
  const res = await fetch(entry.url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${entry.url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!entry.md5) throw new Error(`Missing expected md5 for ${label} (${entry.url})`);
  const actualMd5 = createHash('md5').update(buf).digest('hex');
  if (actualMd5 !== entry.md5) {
    throw new Error(`md5 mismatch for ${label}: expected ${entry.md5}, got ${actualMd5}`);
  }
  await sleep(DELAY_MS);
  return buf;
}

const pick1k = (map) => map?.['1k']?.jpg ?? map?.['1k']?.png;

const rawArgs = process.argv.slice(2);
const force = rawArgs.includes('--force');
const only = new Set(rawArgs.filter((a) => !a.startsWith('--')));
const targets = B4_TEXTURE_IDS.filter((id) => only.size === 0 || only.has(id));

if (targets.length === 0) {
  console.error('[ph-b4] No matching texture IDs selected.');
  process.exit(1);
}

const allAssets = await fetchJson('https://api.polyhaven.com/assets?t=textures');

for (const id of targets) {
  const assetInfo = allAssets[id];
  if (!assetInfo) {
    throw new Error(`Texture "${id}" not found in https://api.polyhaven.com/assets?t=textures`);
  }

  const outPaths = ['color', 'orm', 'normal'].map((suffix) => join(outDir, `ph_b4_${id}_${suffix}.webp`));
  if (!force && only.size === 0 && outPaths.every((p) => existsSync(p))) {
    console.log(`[ph-b4] ${id} already present, skipping`);
    continue;
  }

  console.log(`[ph-b4] fetching metadata for ${id}...`);
  const meta = await fetchJson(`https://api.polyhaven.com/files/${id}`);
  const diff = pick1k(meta.Diffuse);
  const arm = pick1k(meta.arm);
  const nor = pick1k(meta.nor_gl);
  if (!diff || !arm || !nor) {
    throw new Error(`Missing required 1k maps (Diffuse/arm/nor_gl) for ${id}`);
  }

  const diffBuf = await fetchVerifiedBuffer(diff, `${id}.Diffuse`);
  const armBuf = await fetchVerifiedBuffer(arm, `${id}.arm`);
  const norBuf = await fetchVerifiedBuffer(nor, `${id}.nor_gl`);

  await Promise.all([
    sharp(diffBuf).resize(1024, 1024).webp({ quality: 84 }).toFile(outPaths[0]),
    sharp(armBuf).resize(1024, 1024).webp({ quality: 82 }).toFile(outPaths[1]),
    sharp(norBuf).resize(1024, 1024).webp({ quality: 88 }).toFile(outPaths[2]),
  ]);

  const sizes = outPaths.map((p) => `${p} (${statSync(p).size} B)`).join(', ');
  console.log(`[ph-b4] packed ${id}: ${sizes}`);
}

console.log('[ph-b4] done.');
