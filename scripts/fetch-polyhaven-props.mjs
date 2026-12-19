#!/usr/bin/env node
/**
 * Fetches curated CC0 photorealistic industrial PBR props from Poly Haven API (1K glTF)
 * and packs them into optimized WebP-compressed GLBs under public/assets/props/.
 *
 * Raw files already under assets-src/raw/polyhaven/ are reused, so a rebuild needs no network.
 * Every model is simplified until it fits the prop triangle budget of GAME.md (asset-lint).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';

/** Prop class budget (GAME.md, Content) and the share of it the simplifier aims for. */
const PROP_TRIANGLES = 3000;
const TARGET_SHARE = 0.95;
/** Simplification error steps (fraction of mesh extent), tried in order until the budget fits. */
const ERROR_STEPS = [0.005, 0.01, 0.02, 0.04, 0.08, 0.15, 0.3];

/** Facts asset-lint reports for a file (it prints them as JSON whether or not the file passes). */
function lintFacts(file) {
  const out = spawnSync('node', ['scripts/asset-lint.mjs', file, 'prop'], { encoding: 'utf8' });
  const json = /\{.*\}/.exec(`${out.stdout}${out.stderr}`);
  if (!json) throw new Error(`asset-lint gave no facts for ${file}`);
  return JSON.parse(json[0]);
}

/** Generic client name: requests to outside services carry no personal or project names. */
const UA = process.env.ASSET_FETCH_UA ?? 'gameasset-fetch/1.0';
/** Output folder; set PROPS_OUT to build trial candidates somewhere else. */
const OUT_DIR = process.env.PROPS_OUT ?? join('public', 'assets', 'props');
const DEFAULT_IDS = [
  'barrel_03',
  'old_military_crate',
  'utility_box_01',
  'concrete_road_barrier_02',
  // Replacements for portable_generator and flood_lights (over the triangle budget and more than one material).
  'plastic_container',
  'industrial_pipe_lamp',
  // Not yet wired into the level view: candidates for more variety.
  'street_lamp_01',
  'barrel_stove',
  'propane_tank',
  'steel_frame_shelves_01',
  'vintage_spacecraft_instrument',
  'trashbag',
];
/** Ids on the command line replace the default list (used to trial candidates). */
const IDS = process.argv.length > 2 ? process.argv.slice(2) : DEFAULT_IDS;

/**
 * A prop may use one material (GAME.md). Poly Haven models often carry extra glass or bulb parts with their own
 * material: drop the glass parts, and the bulb parts too when that is still needed to reach a single material.
 * Seen from the camera distance of this game the lost parts are not visible. Returns the file to optimize.
 */
async function singleMaterialSource(gltfPath, prunedPath) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(gltfPath);
  const drop = (re) => {
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const name = prim.getMaterial()?.getName() ?? '';
        if (re.test(name)) prim.dispose();
      }
    }
    return doc.transform(prune());
  };
  const used = () =>
    new Set(
      doc
        .getRoot()
        .listMeshes()
        .flatMap((m) => m.listPrimitives().map((p) => p.getMaterial())),
    );
  await drop(/_glass$/i);
  if (used().size > 1) await drop(/_bulb$/i);
  await io.write(prunedPath, doc);
  return prunedPath;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function downloadFile(url, dest) {
  mkdirSync(dirname(dest), { recursive: true });
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
}

const overBudget = [];
for (const id of IDS) {
  const rawDir = join('assets-src', 'raw', 'polyhaven', id);
  const gltfPath = join(rawDir, `${id}.gltf`);
  if (existsSync(gltfPath)) {
    console.log(`[polyhaven] ${id}: raw files present, not downloading`);
  } else {
    console.log(`[polyhaven] fetching metadata for ${id}...`);
    const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`files API failed for ${id}: ${res.status}`);
    const meta = await res.json();
    const gltfSpec = meta.gltf?.['1k']?.gltf ?? meta.gltf?.['2k']?.gltf;
    if (!gltfSpec?.url) {
      console.warn(`[polyhaven] no gltf entry for ${id}, skipping`);
      continue;
    }
    await downloadFile(gltfSpec.url, gltfPath);
    for (const [rel, info] of Object.entries(gltfSpec.include ?? {})) {
      if (info?.url) await downloadFile(info.url, join(rawDir, rel));
    }
    await sleep(1050);
  }
  const outGlb = join(OUT_DIR, `ph_${id}.glb`);
  mkdirSync(dirname(outGlb), { recursive: true });
  const source = await singleMaterialSource(gltfPath, join(rawDir, `${id}.single.glb`));
  // Ground-centre pivot: centred on x and z, lowest point at y = 0.
  execFileSync('npx', ['gltf-transform', 'center', source, source, '--pivot', 'below'], { stdio: 'inherit' });
  const rawTris = lintFacts(source).tris;
  // Keep at most 45 % of the vertices, and fewer when that still exceeds the prop budget.
  const ratio = Math.min(0.45, (PROP_TRIANGLES * TARGET_SHARE) / rawTris);
  let tris = Number.POSITIVE_INFINITY;
  for (const error of ERROR_STEPS) {
    execFileSync(
      'npx',
      [
        'gltf-transform',
        'optimize',
        source,
        outGlb,
        '--texture-compress',
        'webp',
        '--texture-size',
        '512',
        '--simplify',
        'true',
        '--simplify-ratio',
        ratio.toFixed(4),
        '--simplify-error',
        String(error),
      ],
      { stdio: 'inherit' },
    );
    tris = lintFacts(outGlb).tris;
    if (tris <= PROP_TRIANGLES) break;
    console.log(`[polyhaven] ${id}: ${tris} triangles at error ${error}, simplifying further`);
  }
  // Models made of many separate small parts stop shrinking early: report them, build the rest.
  if (tris > PROP_TRIANGLES) overBudget.push(`${id} (${tris} triangles)`);
  console.log(`[polyhaven] built ${outGlb} (${rawTris} -> ${tris} triangles)`);
}
if (overBudget.length > 0) {
  console.error(`[polyhaven] over the ${PROP_TRIANGLES} triangle prop budget: ${overBudget.join(', ')}`);
  process.exitCode = 1;
} else {
  console.log('[polyhaven] all props built successfully.');
}
