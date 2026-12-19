#!/usr/bin/env node
/**
 * Fetches CC0 PBR texture sets from the Poly Haven API (1K Diffuse + ARM + OpenGL Normal)
 * and encodes them as WebP maps matching Collex's naming (`<id>_color/orm/normal.webp`).
 *
 * Sets whose three files already exist in public/assets/textures are skipped, so re-running
 * only fetches new picks. Every download is checked against the md5 the API lists.
 * One request at a time, about 1 s apart (skill assets-sourcing).
 *
 * Only ids listed in assets-src/manifest.json are fetched.
 *
 * Usage: node scripts/fetch-polyhaven-textures.mjs [localId ...]   (no ids: all picks)
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const UA = 'collex-asset-fetch/1.0 (https://github.com/danmarc247/collex)';
/** [local id, Poly Haven id], from assets-src/manifest.json (`polyhavenTextures`). */
const manifest = JSON.parse(readFileSync(join('assets-src', 'manifest.json'), 'utf8'));
const PICKS = Object.entries(manifest.polyhavenTextures ?? {});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = join('public', 'assets', 'textures');
mkdirSync(outDir, { recursive: true });

async function fetchBuf(entry) {
  const res = await fetch(entry.url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${entry.url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (entry.md5) {
    const md5 = createHash('md5').update(buf).digest('hex');
    if (md5 !== entry.md5) throw new Error(`md5 mismatch for ${entry.url}`);
  }
  await sleep(1050);
  return buf;
}

const only = new Set(process.argv.slice(2));
const pick = (map) => map?.['1k']?.jpg ?? map?.['1k']?.png;

for (const [localId, phId] of PICKS) {
  if (only.size > 0 && !only.has(localId)) continue;
  const names = ['color', 'orm', 'normal'].map((k) => join(outDir, `${localId}_${k}.webp`));
  if (only.size === 0 && names.every((n) => existsSync(n))) {
    console.log(`[ph-tex] ${localId} present, skipping`);
    continue;
  }
  console.log(`[ph-tex] fetching ${phId} -> ${localId}...`);
  const res = await fetch(`https://api.polyhaven.com/files/${phId}`, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`files API failed for ${phId}: ${res.status}`);
  const meta = await res.json();
  await sleep(1050);
  const diff = pick(meta.Diffuse);
  const arm = pick(meta.arm);
  const nor = pick(meta.nor_gl);
  if (!diff || !arm || !nor) {
    console.warn(`[ph-tex] missing maps for ${phId}, skipping`);
    continue;
  }
  const diffBuf = await fetchBuf(diff);
  const armBuf = await fetchBuf(arm);
  const norBuf = await fetchBuf(nor);
  await Promise.all([
    sharp(diffBuf).resize(1024, 1024).webp({ quality: 84 }).toFile(names[0]),
    sharp(armBuf).resize(1024, 1024).webp({ quality: 82 }).toFile(names[1]),
    sharp(norBuf).resize(1024, 1024).webp({ quality: 88 }).toFile(names[2]),
  ]);
  console.log(`[ph-tex] wrote ${localId}_{color,orm,normal}.webp`);
}
console.log('[ph-tex] done.');
