import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createProps } from '../../src/game/view/level/props/propsView';
import { buildLevel } from '../../src/sim/level/index';
import { LevelSchema } from '../../src/sim/level/schema';

test('legacy rubble and free yaw share one batch and use their own rotations', () => {
  const prop = { kind: 'rubble', x: 3, z: 4, rot: 1, solid: false, breakable: false };
  const legacy = LevelSchema.parse(
    JSON.parse(JSON.stringify({ ...buildLevel('reference', 7, 0), props: [prop] })),
  );
  const yaw = (3 * Math.PI) / 8;
  const mixed = LevelSchema.parse({
    ...legacy,
    props: [prop, { ...prop, x: 4, yaw }, { ...prop, x: 5, yaw: 0 }],
  });
  const material = new THREE.MeshBasicMaterial();
  const before = createProps(legacy, material);
  const after = createProps(mixed, material);
  try {
    expect(after.meshes.map((m) => m.name)).toEqual(before.meshes.map((m) => m.name));
    for (const [part, angles] of [
      [before, [Math.PI / 2]],
      [after, [Math.PI / 2, yaw, 0]],
    ] as const) {
      const batch = part.meshes.find((m) => m.name === 'prop-rubble');
      if (!batch) throw new Error('Missing rubble batch');
      expect(batch.material).toBe(material);
      expect(batch.count).toBe(angles.length);
      angles.forEach((angle, i) => {
        const matrix = new THREE.Matrix4();
        batch.getMatrixAt(i, matrix);
        const expected = new THREE.Matrix4().makeRotationY(angle).setPosition(3 + i, 0, 4);
        expect(matrix.elements).toEqual(expected.elements.map((n) => expect.closeTo(n, 6)));
      });
    }
  } finally {
    before.dispose();
    after.dispose();
    material.dispose();
  }
});
