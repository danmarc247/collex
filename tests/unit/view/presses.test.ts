import { expect, it } from 'vitest';
import { presses } from '../../../src/game/view/level/props/presses';

const sites = Array.from({ length: 12 }, (_, i) => ({ x: i * 6, z: 0, yaw: 0, variant: i % 2 }));
it('keeps archive machinery clear of the service pipes, in one batch per floor', () => {
  expect(presses('amber_dew', sites)).toBeUndefined();
  for (const zone of ['corroded_noir', 'projection_sanctuary', 'subdeck_media', 'cyanotype_vault'] as const) {
    const batch = presses(zone, sites);
    if (!batch) throw new Error(zone);
    const { geometry, count } = batch.mesh;
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(4);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox?.min.y).toBeGreaterThan(1.38);
    expect(geometry.boundingBox?.max.y).toBeLessThan(2.65);
    expect(geometry.boundingBox?.max.z).toBeLessThan(0.25);
    expect(geometry.getAttribute('position').count / 3).toBeLessThan(2200);
    batch.dispose();
    batch.mesh.dispose();
  }
});
