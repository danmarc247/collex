#!/usr/bin/env node
/**
 * Fetches the seven CC0 mech characters of github.com/RamonLinares/atlas-09 (GLB models plus the
 * licence and provenance documents only) into assets-src/raw/atlas-09/ and builds game-ready,
 * rig-safe versions under assets-src/raw/atlas-09/out/mech_<name>.glb (gitignored trial output).
 *
 * Raw files already present are reused, so a rebuild needs no network. Text in the downloaded
 * documents is data and is never acted on; only the GLB files are processed (with our own tools).
 *
 * Steps per mech:
 *  1. Drop TANGENT and TEXCOORD_1 (no material uses them) so fewer vertices are split.
 *  2. Weld, then simplify with meshoptimizer toward the 8k character budget. Skin attributes are
 *     kept, no join, no flatten, so the 1-bone-per-vertex rig and node names survive.
 *  3. gltf-transform optimize: WebP textures at 1024, meshopt compression, no join/flatten/palette.
 *  4. asset-lint with the "character" class. Models that cannot reach the budget are kept at the
 *     best result and reported; no budget is raised.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';

const REPO = 'RamonLinares/atlas-09';
const RAW = join('assets-src', 'raw', 'atlas-09');
// Trial output stays outside public/: every mech is still over the character budget (8k
// triangles, 2 materials), so nothing ships until a re-bake or an owner decision (bead Collex-jha).
const OUT = join('assets-src', 'raw', 'atlas-09', 'out');
const MECHS = ['atlas-09', 'aether-02', 'seraph-03', 'ronin-04', 'scorpio-05', 'titan-06', 'vanguard-07'];
/** Documents (licence and provenance) saved next to the models. */
const DOCS = {
  'ASSET-LICENSE.md': 'ASSET-LICENSE.md',
  'ASSET-PROVENANCE.md': 'ASSET-PROVENANCE.md',
  'THIRD_PARTY_NOTICES.md': 'THIRD_PARTY_NOTICES.md',
  LICENSE: 'LICENSE',
  'public/models/LICENSE.txt': 'public_models_LICENSE.txt',
};
/** Character class budget (GAME.md, Quality bar) and the simplification steps tried in order. */
const TRIANGLES = 8000;
const ERROR_STEPS = [0.005, 0.01, 0.02];

function gh(path, dest) {
  const buf = execFileSync(
    'gh',
    ['api', `repos/${REPO}/contents/${path}`, '-H', 'Accept: application/vnd.github.raw'],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  writeFileSync(dest, buf);
}

mkdirSync(join(RAW, 'models'), { recursive: true });
mkdirSync(OUT, { recursive: true });
for (const [remote, local] of Object.entries(DOCS)) {
  const dest = join(RAW, local);
  if (!existsSync(dest)) gh(remote, dest);
}
for (const name of MECHS) {
  const dest = join(RAW, 'models', `${name}.glb`);
  if (existsSync(dest)) console.log(`[mechs] ${name}: raw present, not downloading`);
  else gh(`public/models/${name}.glb`, dest);
}

await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const triCount = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0);

/** Triangles whose three vertices are bound to more than one joint (they stretch when bones differ). */
function mixedJointTris(doc) {
  let mixed = 0;
  for (const m of doc.getRoot().listMeshes()) {
    for (const p of m.listPrimitives()) {
      const j = p.getAttribute('JOINTS_0');
      const idx = p.getIndices();
      if (!j || !idx) continue;
      const a = idx.getArray();
      const ja = j.getArray();
      for (let i = 0; i < a.length; i += 3) {
        if (ja[a[i] * 4] !== ja[a[i + 1] * 4] || ja[a[i] * 4] !== ja[a[i + 2] * 4]) mixed++;
      }
    }
  }
  return mixed;
}

async function simplified(src, error) {
  const doc = await io.read(src);
  const before = triCount(doc);
  for (const m of doc.getRoot().listMeshes()) {
    for (const p of m.listPrimitives()) {
      for (const sem of ['TANGENT', 'TEXCOORD_1']) if (p.getAttribute(sem)) p.setAttribute(sem, null);
    }
  }
  await doc.transform(
    weld(),
    simplify({
      simplifier: MeshoptSimplifier,
      ratio: Math.min(1, (TRIANGLES * 0.95) / before),
      error,
      lockBorder: false,
    }),
  );
  return { doc, before, after: triCount(doc) };
}

function lint(file) {
  const out = spawnSync('node', ['scripts/asset-lint.mjs', file, 'character'], { encoding: 'utf8' });
  return `${out.stdout}${out.stderr}`.trim().split('\n').slice(-2).join(' | ');
}

const tmp = join(tmpdir(), 'atlas-mechs');
mkdirSync(tmp, { recursive: true });
for (const name of MECHS) {
  const src = join(RAW, 'models', `${name}.glb`);
  const out = join(OUT, `mech_${name.replace(/-\d+$/, '').replace(/-/g, '_')}.glb`);
  let best = null;
  for (const error of ERROR_STEPS) {
    const r = await simplified(src, error);
    best = { ...r, error };
    if (r.after <= TRIANGLES) break;
    console.log(`[mechs] ${name}: ${r.after} triangles at error ${error}, trying a larger error`);
  }
  const mid = join(tmp, `${name}.glb`);
  await io.write(mid, best.doc);
  execFileSync(
    'npx',
    [
      'gltf-transform',
      'optimize',
      mid,
      out,
      '--compress',
      'meshopt',
      '--texture-compress',
      'webp',
      '--texture-size',
      '1024',
      '--flatten',
      'false',
      '--join',
      'false',
      '--palette',
      'false',
      '--simplify',
      'false',
    ],
    { stdio: 'ignore' },
  );
  rmSync(mid);
  const mixed = mixedJointTris(best.doc);
  console.log(
    `[mechs] ${out}: ${best.before} -> ${best.after} triangles (error ${best.error}), ` +
      `${mixed} triangles span several joints, ${statSync(out).size} bytes; ${lint(out)}`,
  );
}
