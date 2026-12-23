#!/usr/bin/env node
// Checks one GLB against the budget of its asset class.
// Usage: node scripts/asset-lint.mjs <file.glb> <class>
// Needs: @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions, meshoptimizer
//        (installed with @gltf-transform/cli; list them as devDependencies as well).
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { inspect } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';

// Keep identical to the Content table in GAME.md.
export const BUDGET = {
  grunt: { tris: 6000, materials: 2, maxTexture: 1024, bytes: 1.5e6, joints: 41 },
  heavy: { tris: 8000, materials: 2, maxTexture: 1024, bytes: 2.5e6, joints: 41 },
  drone: { tris: 3000, materials: 1, maxTexture: 512, bytes: 1e6, joints: 12 },
  swarm: { tris: 800, materials: 1, maxTexture: 256, bytes: 0.4e6, joints: 8 },
  boss: { tris: 8000, materials: 2, maxTexture: 1024, bytes: 3e6, joints: 80 },
  npc: { tris: 8000, materials: 2, maxTexture: 1024, bytes: 3e6, joints: 41 },
  hero: { tris: 15000, materials: 2, maxTexture: 1024, bytes: 4e6, joints: 80 },
  character: { tris: 8000, materials: 2, maxTexture: 1024, bytes: 3e6, joints: 80 },
  prop: { tris: 3000, materials: 1, maxTexture: 1024, bytes: 2e6, joints: 0 },
  kit: { tris: 2000, materials: 1, maxTexture: 1024, bytes: 1e6, joints: 0 },
};

const MIN_JOINTS = { grunt: 41, heavy: 41, drone: 3, swarm: 2, boss: 41, npc: 41 };

export function budgetFailures(cls, facts) {
  const budget = BUDGET[cls];
  const fails = Object.keys(budget)
    .filter((k) => facts[k] > budget[k])
    .map((k) => `${k} ${facts[k]} > ${budget[k]}`);
  const min = MIN_JOINTS[cls] ?? 0;
  if (facts.joints < min) fails.push(`joints ${facts.joints} < ${min}`);
  return fails;
}

if (import.meta.main) {
  const [file, cls] = process.argv.slice(2);
  if (!file || !Object.hasOwn(BUDGET, cls)) {
    console.error(`usage: asset-lint.mjs <file.glb> <${Object.keys(BUDGET).join('|')}>`);
    process.exit(2);
  }

  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(file);
  const report = inspect(doc);
  const root = doc.getRoot();

  const scene = report.scenes.properties[0];
  const joints = Math.max(0, ...root.listSkins().map((s) => s.listJoints().length));
  const facts = {
    tris: Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0)),
    materials: report.materials.properties.length,
    maxTexture: Math.max(
      0,
      ...report.textures.properties.map((t) => Math.max(...t.resolution.split('x').map(Number))),
    ),
    bytes: fs.statSync(file).size,
    joints,
    clips: report.animations.properties.length,
    gpuTextureBytes: report.textures.properties.reduce((sum, t) => sum + t.gpuSize, 0),
  };

  const fails = budgetFailures(cls, facts);

  // Bounding boxes of skinned models come from the bind pose and are not reliable.
  if (joints === 0 && scene && Math.abs(scene.bboxMin[1]) > 0.05) {
    fails.push(`pivot not on the ground (lowest point y = ${scene.bboxMin[1].toFixed(3)})`);
  }

  console.log(`${file} [${cls}] ${JSON.stringify(facts)}`);
  if (fails.length) {
    console.log(`FAIL: ${fails.join('; ')}`);
    process.exit(1);
  }
  console.log('OK');
}
