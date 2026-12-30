/** Fit both sculpture tiers within the zone download budget, keeping desktop colour at 2K. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
for (const size of [2048, 1024]) {
  const doc = await io.read(process.argv[2]);
  if (size === 2048) {
    await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.6, error: 0.003 }));
    await doc.transform(
      textureCompress({
        encoder: sharp,
        slots: /normalTexture|metallicRoughnessTexture/,
        targetFormat: 'webp',
        resize: [1024, 1024],
        quality: 81,
      }),
    );
  } else {
    await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.22, error: 0.009 }));
  }
  await doc.transform(
    textureCompress({
      encoder: sharp,
      slots: size === 2048 ? /baseColorTexture/ : /.*/,
      targetFormat: 'webp',
      resize: [size, size],
      quality: size === 2048 ? 57 : 82,
    }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const target = size === 2048 ? process.argv[3] : process.argv[3].replace(/\.glb$/, '_mid.glb');
  await io.write(target, doc);
}
