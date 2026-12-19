#!/usr/bin/env node
/**
 * Fetches curated CC0 photorealistic industrial PBR props from Poly Haven API (1K glTF)
 * and packs them into optimized WebP-compressed GLBs under public/assets/props/.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const UA = 'collex-asset-fetch/1.0 (https://github.com/danmarc247/collex)';
const IDS = [
  'barrel_03',
  'old_military_crate',
  'utility_box_01',
  'portable_generator',
  'flood_lights',
  'concrete_road_barrier_02',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function downloadFile(url, dest) {
  mkdirSync(dirname(dest), { recursive: true });
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
}

for (const id of IDS) {
  console.log(`[polyhaven] fetching metadata for ${id}...`);
  const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`files API failed for ${id}: ${res.status}`);
  const meta = await res.json();
  const gltfSpec = meta.gltf?.['1k']?.gltf ?? meta.gltf?.['2k']?.gltf;
  if (!gltfSpec?.url) {
    console.warn(`[polyhaven] no gltf entry for ${id}, skipping`);
    continue;
  }
  const rawDir = join('assets-src', 'raw', 'polyhaven', id);
  const gltfPath = join(rawDir, `${id}.gltf`);
  await downloadFile(gltfSpec.url, gltfPath);
  for (const [rel, info] of Object.entries(gltfSpec.include ?? {})) {
    if (info?.url) await downloadFile(info.url, join(rawDir, rel));
  }
  const outGlb = join('public', 'assets', 'props', `ph_${id}.glb`);
  mkdirSync(dirname(outGlb), { recursive: true });
  execFileSync(
    'npx',
    [
      'gltf-transform',
      'optimize',
      gltfPath,
      outGlb,
      '--texture-compress',
      'webp',
      '--texture-size',
      '512',
      '--simplify',
      'true',
      '--simplify-ratio',
      '0.45',
      '--simplify-error',
      '0.005',
    ],
    { stdio: 'inherit' },
  );
  console.log(`[polyhaven] built ${outGlb}`);
  await sleep(1050);
}
console.log('[polyhaven] all props built successfully.');
