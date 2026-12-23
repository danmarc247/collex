#!/usr/bin/env node
/**
 * Fetches curated CC0 photorealistic industrial PBR props from Poly Haven API (1K glTF)
 * and packs them into optimized WebP+meshopt-compressed GLBs under public/assets/props/.
 *
 * Raw files already under assets-src/raw/polyhaven/ are reused, so a rebuild needs no network.
 * Every download is md5-verified and rate-limited (~1 req/s).
 * Every model is simplified to the prop triangle budget of GAME.md, linted, and validated.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';

/** Prop class budget (GAME.md, Content) and the share of it the simplifier aims for. */
const PROP_TRIANGLES = 3000;
const MAX_PROP_BYTES = 1_500_000;
const TARGET_SHARE = 0.95;
/** Simplification error steps (fraction of mesh extent), tried in order until the budget fits. */
const ERROR_STEPS = [0.005, 0.01, 0.02, 0.04, 0.08, 0.15, 0.3, 0.6, 1.0];

/** Facts asset-lint reports for a file (it prints them as JSON whether or not the file passes). */
function lintFacts(file) {
  const out = spawnSync('node', ['scripts/asset-lint.mjs', file, 'prop'], { encoding: 'utf8' });
  const json = /\{.*\}/.exec(`${out.stdout}${out.stderr}`);
  if (!json) throw new Error(`asset-lint gave no facts for ${file}`);
  return { ok: out.status === 0, facts: JSON.parse(json[0]), output: `${out.stdout}${out.stderr}`.trim() };
}

function validateGlb(file) {
  const out = spawnSync('npx', ['gltf-transform', 'validate', file], { encoding: 'utf8' });
  const combined = `${out.stdout}${out.stderr}`;
  if (out.status !== 0 || !/No errors found/i.test(combined)) {
    throw new Error(`gltf-transform validate failed for ${file}:\n${combined}`);
  }
}

const UA = process.env.ASSET_FETCH_UA ?? 'collex-asset-fetch/1.0 (https://github.com/danmarc247/collex)';
/** Output folder; set PROPS_OUT to build trial candidates somewhere else. */
const OUT_DIR = process.env.PROPS_OUT ?? join('public', 'assets', 'props');
const manifest = JSON.parse(readFileSync(join('assets-src', 'manifest.json'), 'utf8'));
const DEFAULT_IDS = manifest.polyhavenProps ?? [];
/** Ids on the command line replace the default list (used to trial or rebuild specific candidates). */
const explicitIds = process.argv.length > 2;
const IDS = explicitIds ? process.argv.slice(2) : DEFAULT_IDS;

/**
 * A prop may use one material (GAME.md). Poly Haven models often carry extra glass or bulb parts with their own
 * material: drop the glass parts, and the bulb parts too when that is still needed to reach a single material.
 * Seen from the camera distance of this game the lost parts are not visible. Returns the file to optimize.
 */
async function singleMaterialSource(gltfPath, prunedPath) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(gltfPath);
  const nodes = doc.getRoot().listNodes();
  // Some Poly Haven models ship clean and rusted variants side-by-side in one scene: keep only the rusted variant.
  const hasRustedVariant = nodes.some((n) => /_rust(ed)?($|_)/i.test(n.getName()));
  if (hasRustedVariant) {
    for (const n of nodes) {
      if (n.getMesh() && !/_rust(ed)?($|_)/i.test(n.getName())) {
        n.dispose();
      }
    }
    await doc.transform(prune());
  }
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
  if (used().size > 1) await drop(/_paper$/i);
  if (used().size > 1) await drop(/_02$/i);
  await io.write(prunedPath, doc);
  return prunedPath;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function downloadFile(url, dest, expectedMd5) {
  mkdirSync(dirname(dest), { recursive: true });
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (expectedMd5) {
    const md5 = createHash('md5').update(buf).digest('hex');
    if (md5 !== expectedMd5) {
      throw new Error(`md5 mismatch for ${url}: expected ${expectedMd5}, got ${md5}`);
    }
  }
  writeFileSync(dest, buf);
  await sleep(1050);
}

const failures = [];
const built = [];

for (const id of IDS) {
  const outGlb = join(OUT_DIR, `ph_${id.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()}.glb`);
  if (!explicitIds && existsSync(outGlb)) {
    console.log(`[polyhaven] ${id}: ${outGlb} present, skipping`);
    continue;
  }

  const rawDir = join('assets-src', 'raw', 'polyhaven', id);
  const gltfPath = join(rawDir, `${id}.gltf`);
  if (existsSync(gltfPath)) {
    console.log(`[polyhaven] ${id}: raw files present, not downloading`);
  } else {
    console.log(`[polyhaven] fetching metadata for ${id}...`);
    const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`files API failed for ${id}: ${res.status}`);
    const meta = await res.json();
    await sleep(1050);
    const gltfSpec = meta.gltf?.['1k']?.gltf ?? meta.gltf?.['2k']?.gltf;
    if (!gltfSpec?.url) {
      console.warn(`[polyhaven] no gltf entry for ${id}, skipping`);
      failures.push(`${id} (no gltf entry)`);
      continue;
    }
    await downloadFile(gltfSpec.url, gltfPath, gltfSpec.md5);
    for (const [rel, info] of Object.entries(gltfSpec.include ?? {})) {
      if (info?.url) await downloadFile(info.url, join(rawDir, rel), info.md5);
    }
  }

  mkdirSync(dirname(outGlb), { recursive: true });
  const source = await singleMaterialSource(gltfPath, join(rawDir, `${id}.single.glb`));
  // Ground-centre pivot: centred on x and z, lowest point at y = 0.
  execFileSync('npx', ['gltf-transform', 'center', source, source, '--pivot', 'below'], { stdio: 'inherit' });
  const rawTris = lintFacts(source).facts.tris;
  // Keep at most 45 % of the vertices, and fewer when that still exceeds the prop budget.
  const baseRatio = Math.min(0.45, (PROP_TRIANGLES * TARGET_SHARE) / Math.max(1, rawTris));

  let lintResult = null;
  for (const texSize of [1024, 512]) {
    const attempts = [
      ...ERROR_STEPS.map((error) => ({ ratio: baseRatio, error, lockBorder: true })),
      { ratio: baseRatio * 0.75, error: 1.0, lockBorder: false },
      { ratio: baseRatio * 0.5, error: 1.0, lockBorder: false },
      { ratio: baseRatio * 0.35, error: 1.0, lockBorder: false },
    ];
    for (const { ratio, error, lockBorder } of attempts) {
      execFileSync(
        'npx',
        [
          'gltf-transform',
          'optimize',
          source,
          outGlb,
          '--compress',
          'meshopt',
          '--texture-compress',
          'webp',
          '--texture-size',
          String(texSize),
          '--simplify',
          'true',
          '--simplify-ratio',
          Math.max(0.01, ratio).toFixed(4),
          '--simplify-error',
          String(error),
          '--simplify-lock-border',
          String(lockBorder),
        ],
        { stdio: 'inherit' },
      );
      lintResult = lintFacts(outGlb);
      if (lintResult.facts.tris <= PROP_TRIANGLES) break;
      console.log(
        `[polyhaven] ${id}: ${lintResult.facts.tris} triangles at ratio ${ratio.toFixed(4)} error ${error} (tex ${texSize}), simplifying further`,
      );
    }
    if (statSync(outGlb).size <= MAX_PROP_BYTES) break;
    console.log(`[polyhaven] ${id}: ${statSync(outGlb).size} bytes > ${MAX_PROP_BYTES}, retrying at 512px`);
  }

  validateGlb(outGlb);
  const bytes = statSync(outGlb).size;
  if (!lintResult.ok || bytes > MAX_PROP_BYTES) {
    failures.push(`${id} (${lintResult.output}, ${bytes} bytes)`);
  } else {
    built.push({ id, outGlb, tris: lintResult.facts.tris, bytes });
  }
  console.log(`[polyhaven] built ${outGlb} (${rawTris} -> ${lintResult.facts.tris} tris, ${bytes} bytes)`);
}

if (built.length > 0) {
  console.log('[polyhaven] summary of built props:');
  for (const b of built) {
    console.log(`  ${b.outGlb}: ${b.tris} tris, ${b.bytes} bytes`);
  }
}

if (failures.length > 0) {
  console.error(`[polyhaven] failed budget/lint:\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log('[polyhaven] all props built and validated successfully.');
}
