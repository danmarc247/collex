/** openspec: art-direction-overhaul, minor-figure-look "Hanging parts follow". The panes of a glass figure trail one by one. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { expect, test } from 'vitest';

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

test.each(['parts', 'crowd'])(
  'gallery_usher (%s): a turn runs through the panes from front to back',
  async (version) => {
    await MeshoptDecoder.ready;
    const doc = await io.read(`public/assets/enemies/${version}/gallery_usher.glb`);
    const swayOf = (name: string) =>
      doc
        .getRoot()
        .listMeshes()
        .find((m) => m.getName() === name)
        ?.listPrimitives()[0];
    const chest = swayOf('chest');
    const sway = chest?.getAttribute('_SWAY');
    const place = chest?.getAttribute('POSITION');
    if (!sway || !place) throw new Error('no written lag');
    const shares = new Map<number, number[]>();
    for (let i = 0; i < sway.getCount(); i++) {
      const value = sway.getScalar(i);
      // Class 1 is a rigid pane of the chest, class 0 a long one that hangs and gives way towards its end.
      expect(value).toBeLessThan(3);
      if (value < 2) continue;
      const share = Math.round((value % 2) * 100);
      shares.set(share, [...(shares.get(share) ?? []), place.getElement(i, [])[2] ?? 0]);
    }
    const depth = [...shares]
      .filter(([share]) => share > 0)
      .sort((a, b) => a[0] - b[0])
      .map(([, z]) => z.reduce((sum, v) => sum + v, 0) / z.length);
    expect(depth.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < depth.length; i++) expect(depth[i]).toBeLessThan(depth[i - 1] ?? 0);
    // Feet and legs hold to their bones, or they would slip on the floor.
    for (const bone of ['upperleg', 'lowerleg', 'foot'])
      for (const side of ['l', 'r']) expect(swayOf(`${bone}.${side}`)?.getAttribute('_SWAY')).toBeNull();
  },
);
