import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { PROP_BAND, PropDetail } from '../../../src/game/view/level/props/propDetail';
import { createProps } from '../../../src/game/view/level/props/propsView';
import { type Level, PROP_KINDS } from '../../../src/sim/level/schema';

const KINDS = PROP_KINDS.filter((k) => k !== 'rubble');

function field(compact: boolean) {
  const props = [...KINDS, ...KINDS].map((kind, i) => ({ kind, x: i * 0.5, z: 0, rot: 0 }));
  const level = { seed: 1, depth: 0, props, tiles: [], w: 0, h: 0 } as unknown as Level;
  const material = new THREE.MeshStandardNodeMaterial();
  const part = createProps(level, material, {}, compact, ZONE_PALETTES.corroded_noir);
  const batch = part.meshes.find((m) => m.name === 'props-kit-batched') as THREE.BatchedMesh;
  return { part, batch, material, count: props.length };
}

describe('plain bodies of far props', () => {
  test('every kind of prop has one in the same batch, and only tiers with detail pay for it', () => {
    const rich = field(false);
    expect(rich.batch.instanceCount).toBe(rich.count * 2);
    expect(rich.batch.material).not.toBe(rich.material);
    const poor = field(true);
    expect(poor.batch.instanceCount).toBe(poor.count);
    expect(poor.batch.material).toBe(poor.material);
    rich.part.dispose();
    poor.part.dispose();
  });

  test('near one body, in the band both, behind it the plain one', () => {
    const box = new THREE.BoxGeometry();
    const detail = new PropDetail(1, new THREE.MeshStandardNodeMaterial());
    const batch = new THREE.BatchedMesh(2, 48, 72, detail.material);
    const shape = batch.addGeometry(box);
    const near = Int32Array.of(batch.addInstance(shape));
    batch.setMatrixAt(0, new THREE.Matrix4().makeTranslation(3, 0, 4));
    detail.mount(batch, near, Int32Array.of(batch.addGeometry(box)));
    const seen = (metres: number) => {
      detail.show(0, true, metres);
      return [batch.getVisibleAt(0), batch.getVisibleAt(1)];
    };
    expect(seen(PROP_BAND.start)).toEqual([true, false]);
    expect(seen((PROP_BAND.start + PROP_BAND.end) / 2)).toEqual([true, true]);
    expect(seen(PROP_BAND.end)).toEqual([false, true]);
    detail.show(0, false, PROP_BAND.end);
    expect([batch.getVisibleAt(0), batch.getVisibleAt(1)]).toEqual([false, false]);
    expect(batch.getMatrixAt(1, new THREE.Matrix4()).elements[12]).toBe(3);
    batch.dispose();
    detail.dispose();
  });
});
