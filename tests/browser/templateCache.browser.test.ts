/** Models the views build for themselves leave GPU memory two places later, like all other assets. */
import type * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { activateLevelAssets } from '../../src/engine/assets/loader';
import { residencyTracker } from '../../src/engine/assets/residency';
import { disposeBossModelCache, loadBossModel } from '../../src/game/view/actors/bossModels';
import { BOSS_MODELS } from '../../src/game/view/actors/bossSpecs';
import { loadMergedLandmarkTemplate } from '../../src/game/view/level/stations/landmarkAnchor';
import { loadHubOperatorTemplate } from '../../src/game/view/level/stations/operatorModel';
import { loadHubStationTemplate } from '../../src/game/view/level/stations/stationModels';

test.each([
  ['landmark', () => loadMergedLandmarkTemplate('/assets/landmarks/biome_corroded_pylon.glb')],
  ['station', () => loadHubStationTemplate('grit_station_workbench')],
  ['operator', () => loadHubOperatorTemplate('op_optics_tech')],
] as const)('%s: shared while its place is near, released after two more', async (_name, load) => {
  activateLevelAssets('sector-1', 'low');
  residencyTracker.enterPlace('a');
  const first = await load();
  expect(first).not.toBeNull();
  expect(await load()).toBe(first);
  const gone = vi.fn();
  first?.geometry.addEventListener('dispose', gone);
  residencyTracker.enterPlace('b');
  residencyTracker.evictOldPlaces();
  expect(gone).not.toHaveBeenCalled();
  residencyTracker.enterPlace('c');
  residencyTracker.evictOldPlaces();
  expect(gone).toHaveBeenCalledOnce();
  expect(await load()).not.toBe(first);
});

test('a boss takes its pictures along', async () => {
  const spec = Object.values(BOSS_MODELS)[0];
  if (!spec) throw new Error('no boss');
  const model = await loadBossModel(spec);
  const maps = new Set<THREE.Texture>();
  model?.root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardNodeMaterial | undefined;
    if (m?.map) maps.add(m.map);
    if (m?.normalMap) maps.add(m.normalMap);
  });
  expect(maps.size).toBeGreaterThan(0);
  const gone = vi.fn();
  for (const map of maps) map.addEventListener('dispose', gone);
  disposeBossModelCache();
  await vi.waitFor(() => expect(gone).toHaveBeenCalledTimes(maps.size));
});
