import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten, inspect, join as joinMeshes, prune, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const PROP_TRIANGLES = 3000;
const TARGET_SHARE = 0.92;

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
  throw new Error(`simplifyPermissive could not reduce ${sourcePath}`);
}

async function main() {
  const source = 'assets-src/raw/polyhaven/plastic_crate_03/plastic_crate_03.b8.single.glb';
  const simplifiedPath = 'assets-src/raw/polyhaven/plastic_crate_03/plastic_crate_03.b8.simplified.glb';
  const outGlb = 'public/assets/props/ph_b8_plastic_crate_03.glb';

  const simpTris = await simplifyPermissive(source, simplifiedPath, PROP_TRIANGLES * TARGET_SHARE);
  console.log('Simplified tris:', simpTris);

  execFileSync('npx', ['gltf-transform', 'center', simplifiedPath, simplifiedPath, '--pivot', 'below'], {
    stdio: 'inherit',
  });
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
      '1024',
      '--simplify',
      'false',
    ],
    { stdio: 'inherit' },
  );
  console.log('Done optimizing plastic_crate_03');
}

main();
