/** Models the views build for themselves leave GPU memory two places later, like all other assets. */
import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { activateLevelAssets } from '../../src/engine/assets/loader';
import { residencyTracker } from '../../src/engine/assets/residency';
import { disposeBossModelCache, loadBossModel } from '../../src/game/view/actors/bossModels';
import { BOSS_MODELS } from '../../src/game/view/actors/bossSpecs';
import { loadMergedLandmarkTemplate } from '../../src/game/view/level/stations/landmarkAnchor';
import { loadHubOperatorTemplate } from '../../src/game/view/level/stations/operatorModel';
import { loadHubStationTemplate } from '../../src/game/view/level/stations/stationModels';

test('low tier bosses retain the shared finish map until the last material is disposed', async () => {
  const [a, b] = [BOSS_MODELS[1], BOSS_MODELS[2]];
  expect(a.id).not.toBe(b.id);
  const loads = vi.spyOn(THREE.TextureLoader.prototype, 'load');
  try {
    // With dedicated masks the finish sheet is unnecessary. The same models
    // on low share it, and both resolutions can coexist in the template cache.
    const detailed = await Promise.all([loadBossModel(a), loadBossModel(b)]);
    expect(detailed.every(Boolean)).toBe(true);
    expect(loads.mock.calls.some(([url]) => url.endsWith('field/press.webp'))).toBe(false);
    const first = await loadBossModel(a, false);
    const second = await loadBossModel(b, false);
    expect(first).not.toBe(detailed[0]);
    expect(second).not.toBe(detailed[1]);
    expect(first && second).toBeTruthy();
    const maps = loads.mock.calls.flatMap(([url], i) =>
      /field\/press\.webp$/.test(url) ? [loads.mock.results[i]?.value as THREE.Texture] : [],
    );
    // Two bosses, one map: the wear that the minor enemies carry too.
    expect(maps).toHaveLength(1);
    const released = maps.map((map) => {
      const gone = vi.fn();
      map.addEventListener('dispose', gone);
      return gone;
    });
    first?.dispose();
    for (const gone of released) expect(gone).not.toHaveBeenCalled();
    disposeBossModelCache();
    await vi.waitFor(() => {
      for (const gone of released) expect(gone).toHaveBeenCalledOnce();
    });
  } finally {
    loads.mockRestore();
    disposeBossModelCache();
  }
});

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
