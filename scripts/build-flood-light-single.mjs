#!/usr/bin/env node
/**
 * Cuts one standing lamp out of the Poly Haven scene `flood_lights` (CC0), which
 * holds a dozen lamps side by side and is therefore too wide for one cell.
 * Input: assets-src/raw/polyhaven/flood_lights/ (1K glTF, see fetch-polyhaven-props-b5.mjs).
 * Output: public/assets/props/ph_flood_light_single.glb
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';

const RAW = join('assets-src', 'raw', 'polyhaven', 'flood_lights');
const OUT = join('public', 'assets', 'props', 'ph_flood_light_single.glb');
/** The cable lies on the floor beside the lamp and would double its depth. */
const PARTS = /^flood_lights_standing_single_(bar|light|stand|support)$/;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(join(RAW, 'flood_lights.gltf'));
for (const node of doc.getRoot().listNodes()) {
  if (node.getMesh() && !PARTS.test(node.getName())) node.dispose();
}
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    if (/_glass$/.test(prim.getMaterial()?.getName() ?? '')) prim.dispose();
  }
}
await doc.transform(prune());
const cut = join(RAW, 'flood_light_single.glb');
await io.write(cut, doc);

const cli = (...args) => execFileSync('npx', ['gltf-transform', ...args], { stdio: 'inherit' });
cli('center', cut, cut, '--pivot', 'below');
cli(
  ...['optimize', cut, OUT, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024'],
  ...['--simplify', 'true', '--simplify-ratio', '0.45', '--simplify-error', '0.02'],
);
cli('validate', OUT);
execFileSync('node', ['scripts/asset-lint.mjs', OUT, 'prop'], { stdio: 'inherit' });
