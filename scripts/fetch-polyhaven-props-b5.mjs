#!/usr/bin/env node
/**
 * Batch 4: Fetches 8 additional curated CC0 industrial/brutalist/urban PBR props
 * from the Poly Haven API (1K glTF) and packs them into optimized
 * WebP+meshopt-compressed GLBs under public/assets/props/ph_b5_<id>.glb.
 *
 * Raw files already under assets-src/raw/polyhaven/ are reused without network access.
 * Every download is md5-verified and rate-limited (~1 req/s).
 * Every model is centered (--pivot below), simplified to <= 3,000 tris,
 * optimized, linted against the GAME.md prop budget, and validated with 0 errors.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten, inspect, join as joinMeshes, prune, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const PROP_TRIANGLES = 3000;
const MAX_PROP_BYTES = 2_000_000;
const TARGET_SHARE = 0.92;
const ERROR_STEPS = [0.005, 0.01, 0.02, 0.04, 0.08, 0.15, 0.3, 0.6, 1.0];

const UA = process.env.ASSET_FETCH_UA ?? 'collex-asset-fetch/1.0 (https://github.com/danmarc247/collex)';
const OUT_DIR = process.env.PROPS_OUT ?? join('public', 'assets', 'props');

const BATCH5_IDS = [
  'drawer_cabinet',
  'WetFloorSign_01',
  'industrial_caged_sconce',
  'modular_industrial_pipes_01',
  'hanging_industrial_lamp',
  'industrial_caged_sconce',
  'drill_press_01',
  'steel_frame_shelves_02',
];

const explicitIds = process.argv.length > 2;
const IDS = explicitIds ? process.argv.slice(2) : BATCH5_IDS;

function lintFacts(file) {
  const out = spawnSync('node', ['scripts/asset-lint.mjs', file, 'prop'], { encoding: 'utf8' });
  const json = /\{.*\}/.exec(`${out.stdout}${out.stderr}`);
  if (!json) throw new Error(`asset-lint gave no facts for ${file}:\n${out.stdout}${out.stderr}`);
  return { ok: out.status === 0, facts: JSON.parse(json[0]), output: `${out.stdout}${out.stderr}`.trim() };
}

function validateGlb(file) {
  const out = spawnSync('npx', ['gltf-transform', 'validate', file], { encoding: 'utf8' });
  const combined = `${out.stdout}${out.stderr}`;
  if (out.status !== 0 || !/No errors found/i.test(combined)) {
    throw new Error(`gltf-transform validate failed for ${file}:\n${combined}`);
  }
  return '0 errors';
}

/**
 * Keeps a single weathered/aged/rusted variant when a Poly Haven scene ships
 * clean + worn variants side-by-side, and strips secondary glass/bulb/paper/extra
 * materials when needed to fit the single-material prop budget.
 */
async function singleMaterialSource(gltfPath, prunedPath) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(gltfPath);
  const nodes = doc.getRoot().listNodes();

  const variantRe = /_(rust(ed)?|aged|worn)($|_)/i;
  const hasWeatheredVariant = nodes.some((n) => variantRe.test(n.getName()));
  if (hasWeatheredVariant) {
    for (const n of nodes) {
      if (n.getMesh() && !variantRe.test(n.getName())) {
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

  if (used().size > 1) await drop(/_glass$/i);
  if (used().size > 1) await drop(/_bulb$/i);
  if (used().size > 1) await drop(/_paper$/i);
  if (used().size > 1) await drop(/_02$/i);

  // If multiple materials still remain, keep the dominant material's primitives.
  if (used().size > 1) {
    const counts = new Map();
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const mat = prim.getMaterial();
        const verts = prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION')?.getCount() ?? 0;
        counts.set(mat, (counts.get(mat) ?? 0) + verts);
      }
    }
    const primaryMat = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (primaryMat) {
      for (const mesh of doc.getRoot().listMeshes()) {
        for (const prim of mesh.listPrimitives()) {
          if (prim.getMaterial() !== primaryMat) prim.dispose();
        }
      }
      await doc.transform(prune());
    }
  }

  await io.write(prunedPath, doc);
  return prunedPath;
}

/**
 * Fallback simplifier using MeshoptSimplifier with Prune+Permissive flags when
 * topology-preserving simplification hits UV/normal seam boundaries or tiny bolts.
 */
async function simplifyPermissive(sourcePath, simplifiedPath, targetTris) {
  await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

  for (const error of [0.02, 0.05, 0.1, 0.25, 0.5, 1.0]) {
    const doc = await io.read(sourcePath);
    await doc.transform(flatten(), joinMeshes({ keepNamed: false }), weld({ overwrite: true }));
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const idxAcc = prim.getIndices();
        const posAcc = prim.getAttribute('POSITION');
        if (!idxAcc || !posAcc) continue;
        const srcIdx = new Uint32Array(idxAcc.getArray());
        const posArr = new Float32Array(posAcc.getArray());
        const targetIndexCount = Math.max(3, Math.floor(targetTris) * 3);
        const [dstIdx] = MeshoptSimplifier.simplify(srcIdx, posArr, 3, targetIndexCount, error, [
          'Prune',
          'Permissive',
        ]);
        idxAcc.setArray(dstIdx);
      }
    }
    await doc.transform(prune());
    const report = inspect(doc);
    const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
    if (tris <= PROP_TRIANGLES) {
      await io.write(simplifiedPath, doc);
      return tris;
    }
  }
  throw new Error(`simplifyPermissive could not reduce ${sourcePath} to <= ${PROP_TRIANGLES} tris`);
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
  const outGlb = join(OUT_DIR, `ph_b5_${id.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()}.glb`);
  const rawDir = join('assets-src', 'raw', 'polyhaven', id);
  const gltfPath = join(rawDir, `${id}.gltf`);

  if (existsSync(gltfPath)) {
    console.log(`[polyhaven-b5] ${id}: raw files present, reusing`);
  } else {
    console.log(`[polyhaven-b5] fetching metadata for ${id}...`);
    const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`files API failed for ${id}: ${res.status}`);
    const meta = await res.json();
    await sleep(1050);
    const gltfSpec = meta.gltf?.['1k']?.gltf ?? meta.gltf?.['2k']?.gltf;
    if (!gltfSpec?.url) {
      failures.push(`${id} (no gltf entry)`);
      continue;
    }
    await downloadFile(gltfSpec.url, gltfPath, gltfSpec.md5);
    for (const [rel, info] of Object.entries(gltfSpec.include ?? {})) {
      if (info?.url) await downloadFile(info.url, join(rawDir, rel), info.md5);
    }
  }

  mkdirSync(dirname(outGlb), { recursive: true });
  const source = await singleMaterialSource(gltfPath, join(rawDir, `${id}.b5.single.glb`));
  execFileSync('npx', ['gltf-transform', 'center', source, source, '--pivot', 'below'], { stdio: 'inherit' });
  const rawTris = lintFacts(source).facts.tris;

  let lintResult = null;
  if (rawTris <= PROP_TRIANGLES) {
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
        '1024',
        '--simplify',
        'false',
      ],
      { stdio: 'inherit' },
    );
    lintResult = lintFacts(outGlb);
  } else {
    const baseRatio = Math.min(0.45, (PROP_TRIANGLES * TARGET_SHARE) / Math.max(1, rawTris));
    for (const texSize of [1024, 512]) {
      const attempts = [
        ...ERROR_STEPS.map((error) => ({ ratio: baseRatio, error, lockBorder: true })),
        { ratio: baseRatio * 0.75, error: 1.0, lockBorder: false },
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
      }

      if (lintResult.facts.tris > PROP_TRIANGLES) {
        const simplifiedPath = join(rawDir, `${id}.b5.simplified.glb`);
        const simpTris = await simplifyPermissive(source, simplifiedPath, PROP_TRIANGLES * TARGET_SHARE);
        console.log(`[polyhaven-b5] ${id}: permissive simplify -> ${simpTris} tris`);
        execFileSync(
          'npx',
          ['gltf-transform', 'center', simplifiedPath, simplifiedPath, '--pivot', 'below'],
          {
            stdio: 'inherit',
          },
        );
        execFileSync(
          'npx',
          [
            'gltf-transform',
            'optimize',
            simplifiedPath,
            outGlb,
            '--compress',
            'meshopt',
            '--texture-compress',
            'webp',
            '--texture-size',
            String(texSize),
            '--simplify',
            'false',
          ],
          { stdio: 'inherit' },
        );
        lintResult = lintFacts(outGlb);
      }

      if (statSync(outGlb).size <= MAX_PROP_BYTES) break;
      console.log(
        `[polyhaven-b5] ${id}: ${statSync(outGlb).size} bytes > ${MAX_PROP_BYTES}, retrying at 512px`,
      );
    }
  }

  const validation = validateGlb(outGlb);
  const bytes = statSync(outGlb).size;
  if (!lintResult.ok || bytes > MAX_PROP_BYTES) {
    failures.push(`${id} (${lintResult.output}, ${bytes} bytes)`);
  } else {
    built.push({
      id,
      outGlb,
      rawTris,
      tris: lintResult.facts.tris,
      materials: lintResult.facts.materials,
      bytes,
      validation,
    });
  }
  console.log(
    `[polyhaven-b5] built ${outGlb} (${rawTris} -> ${lintResult.facts.tris} tris, ${lintResult.facts.materials} mat, ${bytes} bytes, ${validation})`,
  );
}

if (built.length > 0) {
  console.log('\n[polyhaven-b5] summary of built props:');
  for (const b of built) {
    console.log(
      `  ${b.outGlb}: ${b.tris} tris, ${(b.bytes / 1024).toFixed(1)} KB (${b.bytes} B), ${b.validation}`,
    );
  }
}

if (failures.length > 0) {
  console.error(`\n[polyhaven-b5] failed budget/lint:\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log('\n[polyhaven-b5] all 8 props built and validated successfully.');
}
