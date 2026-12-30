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
import { BUDGET, budgetFailures, missingBones } from '../src/game/view/actors/modelBar.ts';

export { BUDGET, budgetFailures, missingBones };

/** A reader for the project's compressed files. */
export async function modelReader() {
  await MeshoptDecoder.ready;
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
}

/** Measures one file and compares it with its class. `fails` is empty when it passes. */
export async function lintModel(io, file, cls) {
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
  const names = joints ? root.listSkins()[0].listJoints() : [];
  const bones = missingBones(
    cls,
    names.map((j) => j.getName()),
  );
  if (bones.length) fails.push(`missing bones: ${bones.join(', ')}`);

  // Bounding boxes of skinned models come from the bind pose and are not reliable.
  if (joints === 0 && cls !== 'parts' && cls !== 'figure' && scene && Math.abs(scene.bboxMin[1]) > 0.05) {
    fails.push(`pivot not on the ground (lowest point y = ${scene.bboxMin[1].toFixed(3)})`);
  }
  return { doc, facts, fails };
}

if (import.meta.main) {
  const [file, cls] = process.argv.slice(2);
  if (!file || !Object.hasOwn(BUDGET, cls)) {
    console.error(`usage: asset-lint.mjs <file.glb> <${Object.keys(BUDGET).join('|')}>`);
    process.exit(2);
  }
  const { facts, fails } = await lintModel(await modelReader(), file, cls);
  console.log(`${file} [${cls}] ${JSON.stringify(facts)}`);
  if (fails.length) {
    console.log(`FAIL: ${fails.join('; ')}`);
    process.exit(1);
  }
  console.log('OK');
}
