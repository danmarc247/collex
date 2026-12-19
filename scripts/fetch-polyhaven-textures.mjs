#!/usr/bin/env node
/**
 * Fetches 4 high-detail CC0 PBR texture sets from Poly Haven API (1K Diffuse + ARM + OpenGL Normal)
 * and encodes them as crisp WebP maps matching Collex's manifest naming (`<id>_color/orm/normal.webp`).
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const UA = 'collex-asset-fetch/1.0 (https://github.com/danmarc247/collex)';
const PICKS = [
  ['ph_antiskid', 'anti_skid_tiles'],
  ['ph_metal_plate', 'blue_metal_plate'],
  ['ph_concrete_damaged', 'concrete_floor_damaged_01'],
  ['ph_concrete_tiles', 'concrete_tiles_02'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = join('public', 'assets', 'textures');
mkdirSync(outDir, { recursive: true });

async function fetchBuf(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

for (const [localId, phId] of PICKS) {
  console.log(`[ph-tex] fetching ${phId} -> ${localId}...`);
  const res = await fetch(`https://api.polyhaven.com/files/${phId}`, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`files API failed for ${phId}: ${res.status}`);
  const meta = await res.json();
  const diffUrl = meta.Diffuse?.['1k']?.jpg?.url ?? meta.Diffuse?.['1k']?.png?.url;
  const armUrl = meta.arm?.['1k']?.jpg?.url ?? meta.arm?.['1k']?.png?.url;
  const norUrl = meta.nor_gl?.['1k']?.jpg?.url ?? meta.nor_gl?.['1k']?.png?.url;
  if (!diffUrl || !armUrl || !norUrl) {
    console.warn(`[ph-tex] missing maps for ${phId}, skipping`);
    continue;
  }
  const [diffBuf, armBuf, norBuf] = await Promise.all([
    fetchBuf(diffUrl),
    fetchBuf(armUrl),
    fetchBuf(norUrl),
  ]);
  await Promise.all([
    sharp(diffBuf)
      .resize(1024, 1024)
      .webp({ quality: 84 })
      .toFile(join(outDir, `${localId}_color.webp`)),
    sharp(armBuf)
      .resize(1024, 1024)
      .webp({ quality: 82 })
      .toFile(join(outDir, `${localId}_orm.webp`)),
    sharp(norBuf)
      .resize(1024, 1024)
      .webp({ quality: 88 })
      .toFile(join(outDir, `${localId}_normal.webp`)),
  ]);
  console.log(`[ph-tex] wrote ${localId}_{color,orm,normal}.webp`);
  await sleep(1050);
}
console.log('[ph-tex] done.');
