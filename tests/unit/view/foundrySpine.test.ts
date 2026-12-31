import { expect, it, vi } from 'vitest';
import { createBuildKit } from '../../../src/game/view/level/hubLandmarks/buildKit';
import { buildDistributor } from '../../../src/game/view/level/hubLandmarks/outpost2/distributor';
import { FOUNDRY_CONDUIT_TARGETS } from '../../../src/game/view/level/hubLandmarks/outpost2.data';

it('connects each foundry route to a flush, disposable brass socket', () => {
  const kit = createBuildKit();
  const { geometry, material } = buildDistributor(kit);
  geometry.computeBoundingBox();
  expect(geometry.boundingBox?.max.y).toBeLessThan(0.045);
  expect(geometry.boundingBox?.min.y).toBeGreaterThan(0);
  const lights = geometry.getAttribute('feed');
  expect(Array.from(lights.array).filter((x) => x > 0)).toHaveLength(6 * FOUNDRY_CONDUIT_TARGETS.length);
  const release = vi.spyOn(geometry, 'dispose'),
    finish = vi.spyOn(material, 'dispose');
  kit.disposeTracked();
  expect(release).toHaveBeenCalledOnce();
  expect(finish).toHaveBeenCalledOnce();
});
