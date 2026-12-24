import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  activateLevelAssets,
  enforceAssetMemoryBudget,
  evictInactiveSectorAssets,
  getAssetMemoryStats,
  loadAnim,
  loadCharacter,
  loadPropModel,
  loadSurface,
  setActiveAssetScope,
  setAssetMemoryTier,
} from '../../../src/engine/assets/loader';
import { ANIMS } from '../../../src/engine/assets/manifest';
import {
  createAssetResidencyTracker,
  EVICTION_HIGH_WATERMARK,
  estimateGeometryVramBytes,
  estimateTextureVramBytes,
  getTierVramBudgetMB,
  TIER_VRAM_BUDGET_MB,
} from '../../../src/engine/assets/memoryBudget';

// Node has no server to fetch from: the mocked loader serves the animation banks as well.
vi.mock('../../../src/engine/assets/packedGltf', () => ({
  loadPackedGltf: (loader: GLTFLoader, url: string) => loader.loadAsync(url),
}));

const BYTES_PER_MB = 1024 * 1024;

describe('VRAM estimation & tier budgets', () => {
  test('TIER_VRAM_BUDGET_MB matches GAME.md Quality Bar (256 / 512 / 1024 MB)', () => {
    expect(TIER_VRAM_BUDGET_MB).toEqual({
      low: 256,
      mid: 512,
      high: 1024,
    });
    expect(getTierVramBudgetMB('minimal')).toBe(256);
    expect(getTierVramBudgetMB('low')).toBe(256);
    expect(getTierVramBudgetMB('mid')).toBe(512);
    expect(getTierVramBudgetMB('high')).toBe(1024);
    expect(getTierVramBudgetMB('ultra')).toBe(1024);
    expect(EVICTION_HIGH_WATERMARK).toBe(0.8);
  });

  test('estimateTextureVramBytes computes RGBA8 + mipmaps (~5.59 MB per 1024x1024 map, ~16.78 MB for 3 maps)', () => {
    const singleMapBytes = estimateTextureVramBytes(1024, 1024, true);
    const defaultMapBytes = estimateTextureVramBytes(1024, 1024);
    const fallbackUnloadedBytes = estimateTextureVramBytes(0, 0);
    const noMipBytes = estimateTextureVramBytes(1024, 1024, false);

    expect(defaultMapBytes).toBe(singleMapBytes);
    expect(fallbackUnloadedBytes).toBe(singleMapBytes);
    expect(singleMapBytes).toBe(Math.round(1024 * 1024 * 4 * (4 / 3)));
    expect(singleMapBytes / 1_000_000).toBeCloseTo(5.59, 2);
    expect((singleMapBytes * 3) / 1_000_000).toBeCloseTo(16.78, 2);
    expect(noMipBytes).toBe(1024 * 1024 * 4);
  });

  test('estimateGeometryVramBytes handles valid, zero, and invalid byte lengths', () => {
    expect(estimateGeometryVramBytes(128_000)).toBe(128_000);
    expect(estimateGeometryVramBytes(0)).toBe(0);
    expect(estimateGeometryVramBytes(-42)).toBe(0);
    expect(estimateGeometryVramBytes(Number.NaN)).toBe(0);
  });
});

describe('AssetResidencyTracker', () => {
  test('evictInactiveScopes disposes sector-1 entries once each and preserves core + active scope', () => {
    const tracker = createAssetResidencyTracker('mid');

    const coreDispose = vi.fn();
    const sec1SurfaceDispose = vi.fn();
    const sec1PropDispose = vi.fn();
    const sec2SurfaceDispose = vi.fn();
    const sec3PropDispose = vi.fn();

    tracker.register({
      key: 'surface:concrete_wall',
      kind: 'surface',
      scope: 'core',
      estimatedBytes: 16_000_000,
      dispose: coreDispose,
    });
    tracker.register({
      key: 'surface:asphalt',
      kind: 'surface',
      scope: 'sector-1',
      estimatedBytes: 16_000_000,
      dispose: sec1SurfaceDispose,
    });
    tracker.register({
      key: 'prop:crate:0.62',
      kind: 'prop',
      scope: 'sector-1',
      estimatedBytes: 4_000_000,
      dispose: sec1PropDispose,
    });
    tracker.register({
      key: 'surface:ph_slate',
      kind: 'surface',
      scope: 'sector-2',
      estimatedBytes: 12_000_000,
      dispose: sec2SurfaceDispose,
    });
    tracker.register({
      key: 'prop:beacon:1.5',
      kind: 'prop',
      scope: 'sector-3',
      estimatedBytes: 6_000_000,
      dispose: sec3PropDispose,
    });

    const result = tracker.evictInactiveScopes('sector-2');

    expect(result).toEqual({
      evictedCount: 3,
      freedBytes: 26_000_000,
    });
    expect(sec1SurfaceDispose).toHaveBeenCalledTimes(1);
    expect(sec1PropDispose).toHaveBeenCalledTimes(1);
    expect(sec3PropDispose).toHaveBeenCalledTimes(1);
    expect(coreDispose).not.toHaveBeenCalled();
    expect(sec2SurfaceDispose).not.toHaveBeenCalled();

    expect(tracker.has('surface:concrete_wall')).toBe(true);
    expect(tracker.has('surface:ph_slate')).toBe(true);
    expect(tracker.has('surface:asphalt')).toBe(false);
    expect(tracker.has('prop:crate:0.62')).toBe(false);
    expect(tracker.has('prop:beacon:1.5')).toBe(false);

    // Calling again is a no-op; disposed callbacks are never called a second time.
    const second = tracker.evictInactiveScopes('sector-2');
    expect(second).toEqual({ evictedCount: 0, freedBytes: 0 });
    expect(sec1SurfaceDispose).toHaveBeenCalledTimes(1);
  });

  test('evictScope never evicts core unless forceCore is true', () => {
    const tracker = createAssetResidencyTracker('low');
    const coreDispose = vi.fn();
    tracker.register({
      key: 'surface:rust',
      kind: 'surface',
      scope: 'core',
      estimatedBytes: 10_000_000,
      dispose: coreDispose,
    });

    expect(tracker.evictScope('core')).toEqual({ evictedCount: 0, freedBytes: 0 });
    expect(coreDispose).not.toHaveBeenCalled();
    expect(tracker.has('surface:rust')).toBe(true);

    expect(tracker.evictScope('core', { forceCore: true })).toEqual({
      evictedCount: 1,
      freedBytes: 10_000_000,
    });
    expect(coreDispose).toHaveBeenCalledTimes(1);
    expect(tracker.has('surface:rust')).toBe(false);
  });

  test('enforceBudget stays silent below 80% utilization and evicts inactive scopes at >= 80%', () => {
    const tracker = createAssetResidencyTracker('low');
    const budgetBytes = TIER_VRAM_BUDGET_MB.low * BYTES_PER_MB; // 256 MB

    const coreDispose = vi.fn();
    const sec1Dispose = vi.fn();
    const sec2Dispose = vi.fn();

    // 70% total (< 80% watermark) -> no eviction.
    tracker.register({
      key: 'surface:concrete_wall',
      kind: 'surface',
      scope: 'core',
      estimatedBytes: Math.round(budgetBytes * 0.2),
      dispose: coreDispose,
    });
    tracker.register({
      key: 'surface:sec1_a',
      kind: 'surface',
      scope: 'sector-1',
      estimatedBytes: Math.round(budgetBytes * 0.3),
      dispose: sec1Dispose,
    });
    tracker.register({
      key: 'surface:sec2_a',
      kind: 'surface',
      scope: 'sector-2',
      estimatedBytes: Math.round(budgetBytes * 0.2),
      dispose: sec2Dispose,
    });

    expect(tracker.enforceBudget('sector-2')).toEqual({ evictedCount: 0, freedBytes: 0 });
    expect(sec1Dispose).not.toHaveBeenCalled();

    // Push utilization to 85% (>= 80% watermark).
    const sec1ExtraDispose = vi.fn();
    const sec1ExtraBytes = Math.round(budgetBytes * 0.15);
    tracker.register({
      key: 'prop:sec1_b',
      kind: 'prop',
      scope: 'sector-1',
      estimatedBytes: sec1ExtraBytes,
      dispose: sec1ExtraDispose,
    });

    const statsBefore = tracker.getStats();
    expect(statsBefore.utilizationRatio).toBeGreaterThanOrEqual(EVICTION_HIGH_WATERMARK);

    const evicted = tracker.enforceBudget('sector-2');
    expect(evicted.evictedCount).toBe(2);
    expect(sec1Dispose).toHaveBeenCalledTimes(1);
    expect(sec1ExtraDispose).toHaveBeenCalledTimes(1);
    expect(coreDispose).not.toHaveBeenCalled();
    expect(sec2Dispose).not.toHaveBeenCalled();
  });

  test('enforceBudget falls back to LRU non-core eviction when active scope exceeds 100% budget', () => {
    const tracker = createAssetResidencyTracker('low');
    const budgetBytes = TIER_VRAM_BUDGET_MB.low * BYTES_PER_MB; // 256 MB

    const coreDispose = vi.fn();
    const oldestDispose = vi.fn();
    const touchedDispose = vi.fn();
    const newestDispose = vi.fn();

    tracker.register({
      key: 'surface:core',
      kind: 'surface',
      scope: 'core',
      estimatedBytes: Math.round(budgetBytes * 0.2),
      dispose: coreDispose,
    });
    tracker.register({
      key: 'surface:touched_first',
      kind: 'surface',
      scope: 'sector-2',
      estimatedBytes: Math.round(budgetBytes * 0.35),
      dispose: touchedDispose,
    });
    tracker.register({
      key: 'surface:untouched_second',
      kind: 'surface',
      scope: 'sector-2',
      estimatedBytes: Math.round(budgetBytes * 0.35),
      dispose: oldestDispose,
    });
    tracker.register({
      key: 'prop:newest',
      kind: 'prop',
      scope: 'sector-2',
      estimatedBytes: Math.round(budgetBytes * 0.3),
      dispose: newestDispose,
    });

    // Total = 120% of budget. Touch 'touched_first' so 'untouched_second' becomes LRU.
    expect(tracker.touch('surface:touched_first')).toBe(true);
    expect(tracker.touch('missing:key')).toBe(false);

    const res = tracker.enforceBudget('sector-2');
    expect(res.evictedCount).toBe(1);
    expect(oldestDispose).toHaveBeenCalledTimes(1);
    expect(touchedDispose).not.toHaveBeenCalled();
    expect(newestDispose).not.toHaveBeenCalled();
    expect(coreDispose).not.toHaveBeenCalled();
    expect(tracker.getStats().utilizationRatio).toBeLessThanOrEqual(1);
  });

  test('getStats accurately tracks countsByKind, bytesByScope, totalEvictions, and totalFreedBytes', () => {
    const tracker = createAssetResidencyTracker('high');
    const disposeSurface = vi.fn();
    const disposeChar = vi.fn();

    tracker.register({
      key: 'surface:asphalt',
      kind: 'surface',
      scope: 'sector-1',
      estimatedBytes: 16 * BYTES_PER_MB,
      dispose: disposeSurface,
    });
    tracker.register({
      key: 'prop:crate',
      kind: 'prop',
      scope: 'sector-2',
      estimatedBytes: 8 * BYTES_PER_MB,
      dispose: vi.fn(),
    });
    tracker.register({
      key: 'character:enforcer',
      kind: 'character',
      scope: 'core',
      estimatedBytes: 4 * BYTES_PER_MB,
      dispose: disposeChar,
    });
    tracker.register({
      key: 'anim:medium',
      kind: 'anim',
      scope: 'core',
      estimatedBytes: 2 * BYTES_PER_MB,
      dispose: vi.fn(),
    });

    const before = tracker.getStats();
    expect(before.tier).toBe('high');
    expect(before.budgetMB).toBe(1024);
    expect(before.estimatedVramMB).toBeCloseTo(30, 5);
    expect(before.utilizationRatio).toBeCloseTo(30 / 1024, 5);
    expect(before.entryCount).toBe(4);
    expect(before.countsByKind).toEqual({ surface: 1, prop: 1, character: 1, anim: 1 });
    expect(before.bytesByScope).toEqual({
      core: 6 * BYTES_PER_MB,
      'sector-1': 16 * BYTES_PER_MB,
      'sector-2': 8 * BYTES_PER_MB,
      'sector-3': 0,
      'sector-4': 0,
      'sector-5': 0,
    });
    expect(before.totalEvictions).toBe(0);
    expect(before.totalFreedBytes).toBe(0);

    tracker.evictInactiveScopes('sector-2');

    const after = tracker.getStats();
    expect(after.entryCount).toBe(3);
    expect(after.estimatedVramMB).toBeCloseTo(14, 5);
    expect(after.countsByKind).toEqual({ surface: 0, prop: 1, character: 1, anim: 1 });
    expect(after.bytesByScope['sector-1']).toBe(0);
    expect(after.totalEvictions).toBe(1);
    expect(after.totalFreedBytes).toBe(16 * BYTES_PER_MB);
  });
});

describe('loader integration with Sector residency tracking', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setActiveAssetScope('core');
    setAssetMemoryTier('mid');
    evictInactiveSectorAssets('core');
  });

  test('tags surfaces & props with active scope, pins concrete_wall and rust to core, and disposes on eviction', async () => {
    const createdTextures: THREE.Texture[] = [];
    const disposeSpies: Array<ReturnType<typeof vi.spyOn>> = [];

    vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => {
      const tex = new THREE.Texture<HTMLImageElement>();
      tex.image = { width: 1024, height: 1024 } as unknown as HTMLImageElement;
      tex.generateMipmaps = true;
      disposeSpies.push(vi.spyOn(tex, 'dispose'));
      createdTextures.push(tex);
      return tex;
    });

    const propGeo = new THREE.BoxGeometry(1, 2, 1);
    const propColorMap = new THREE.Texture();
    propColorMap.image = { width: 512, height: 512 };
    const sharedOrmMap = new THREE.Texture();
    sharedOrmMap.image = { width: 512, height: 512 };
    const propColorDispose = vi.spyOn(propColorMap, 'dispose');
    const sharedOrmDispose = vi.spyOn(sharedOrmMap, 'dispose');

    const mat = new THREE.MeshStandardMaterial({
      map: propColorMap,
      roughnessMap: sharedOrmMap,
      metalnessMap: sharedOrmMap,
    });
    const mesh = new THREE.Mesh(propGeo, mat);
    const scene = new THREE.Group();
    scene.add(mesh);

    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue({
      scene,
      scenes: [scene],
      animations: [],
      cameras: [],
      asset: {},
      parser: {} as GLTF['parser'],
      userData: {},
    });

    activateLevelAssets('sector-1', 'low');

    // concrete_wall and rust stay pinned to 'core' even during sector-1.
    const concrete = await loadSurface('concrete_wall');
    const rust = await loadSurface('rust', 'sector-1');
    const asphalt = await loadSurface('asphalt');
    const prop = await loadPropModel('test_crate', 1.2);

    expect(prop).not.toBeNull();
    const propGeoDispose = prop ? vi.spyOn(prop.geometry, 'dispose') : null;

    const statsBefore = getAssetMemoryStats();
    expect(statsBefore.tier).toBe('low');
    expect(statsBefore.budgetMB).toBe(256);
    expect(statsBefore.bytesByScope.core).toBeGreaterThan(0);
    expect(statsBefore.bytesByScope['sector-1']).toBeGreaterThan(0);
    expect(statsBefore.countsByKind.surface).toBe(3);
    expect(statsBefore.countsByKind.prop).toBe(1);

    activateLevelAssets('sector-1', 'high');
    expect(getAssetMemoryStats()).toMatchObject({
      budgetMB: 1024,
      totalEvictions: statsBefore.totalEvictions,
    });
    expect(await loadSurface('asphalt')).toBe(asphalt);
    activateLevelAssets('sector-2', 'minimal');
    expect(getAssetMemoryStats()).toMatchObject({
      tier: 'minimal',
      budgetMB: 256,
      totalEvictions: statsBefore.totalEvictions + 2,
    });

    // asphalt (3 maps) + prop (geometry + unique maps) disposed; core surfaces untouched.
    const concreteSet = new Set([concrete.color, concrete.normal, concrete.orm]);
    const rustSet = new Set([rust.color, rust.normal, rust.orm]);
    const asphaltSet = new Set([asphalt.color, asphalt.normal, asphalt.orm]);

    for (const [idx, tex] of createdTextures.entries()) {
      const spy = disposeSpies[idx];
      if (asphaltSet.has(tex)) {
        expect(spy).toHaveBeenCalledTimes(1);
      } else if (concreteSet.has(tex) || rustSet.has(tex)) {
        expect(spy).not.toHaveBeenCalled();
      }
    }

    expect(propGeoDispose).toHaveBeenCalledTimes(1);
    expect(propColorDispose).toHaveBeenCalledTimes(1);
    // Shared ORM texture assigned to both roughnessMap and metalnessMap is disposed only once.
    expect(sharedOrmDispose).toHaveBeenCalledTimes(1);

    // Reloading asphalt after eviction creates fresh textures instead of returning disposed ones.
    const reloadedAsphalt = await loadSurface('asphalt');
    expect(reloadedAsphalt).not.toBe(asphalt);
    expect(getAssetMemoryStats().bytesByScope['sector-2']).toBeGreaterThan(0);

    // enforceAssetMemoryBudget works through the exported wrapper.
    expect(enforceAssetMemoryBudget('sector-2')).toEqual({ evictedCount: 0, freedBytes: 0 });
  });

  test('pins K-04 hero character (auditor) and its animation family (medium) to core while disposing evicted sector characters', async () => {
    interface SceneSpyRecord {
      geoDispose: ReturnType<typeof vi.spyOn>;
      texDispose: ReturnType<typeof vi.spyOn>;
      matDispose: ReturnType<typeof vi.spyOn>;
    }
    const recordsByPath = new Map<string, SceneSpyRecord[]>();
    const makeCharGltf = (pathKey: string): GLTF => {
      const geo = new THREE.BoxGeometry(0.5, 1.8, 0.5);
      const tex = new THREE.Texture();
      tex.image = { width: 512, height: 512 };
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughnessMap: tex });
      const meshA = new THREE.Mesh(geo, mat);
      const meshB = new THREE.Mesh(geo, mat);
      const scene = new THREE.Group();
      scene.add(meshA, meshB);

      const list = recordsByPath.get(pathKey) ?? [];
      list.push({
        geoDispose: vi.spyOn(geo, 'dispose'),
        texDispose: vi.spyOn(tex, 'dispose'),
        matDispose: vi.spyOn(mat, 'dispose'),
      });
      recordsByPath.set(pathKey, list);

      return {
        scene,
        scenes: [scene],
        animations: [],
        cameras: [],
        asset: {},
        parser: {} as GLTF['parser'],
        userData: {},
      };
    };

    const loadAsyncSpy = vi
      .spyOn(GLTFLoader.prototype, 'loadAsync')
      .mockImplementation(async (resourceUrl: string) => {
        if (resourceUrl.includes('anim_medium.glb')) {
          const track = new THREE.VectorKeyframeTrack('Hips.position', [0, 1], [0, 0, 0, 0, 1, 0]);
          const clip = new THREE.AnimationClip('Idle', 1, [track]);
          return {
            scene: new THREE.Group(),
            scenes: [],
            animations: [clip],
            cameras: [],
            asset: {},
            parser: {} as GLTF['parser'],
            userData: {},
          };
        }
        return makeCharGltf(resourceUrl);
      });

    const statsInitial = getAssetMemoryStats();
    setActiveAssetScope('sector-1');

    // Hero K-04 ('auditor') + 'medium' anim family must stay pinned to 'core' even with explicit scope.
    const hero = await loadCharacter('auditor', 'sector-1');
    const enforcer = await loadCharacter('enforcer');
    const runner = await loadCharacter('runner', 'sector-2');

    const statsLoaded = getAssetMemoryStats();
    expect(statsLoaded.countsByKind.character - statsInitial.countsByKind.character).toBe(3);
    expect(statsLoaded.countsByKind.anim - statsInitial.countsByKind.anim).toBe(1);
    expect(statsLoaded.bytesByScope.core).toBeGreaterThan(statsInitial.bytesByScope.core);
    expect(statsLoaded.bytesByScope['sector-1']).toBeGreaterThan(0);
    expect(statsLoaded.bytesByScope['sector-2']).toBeGreaterThan(0);

    // Cache hit returns the same template and anim clips without calling GLTFLoader again.
    const callsBeforeHit = loadAsyncSpy.mock.calls.length;
    expect(await loadCharacter('auditor')).toBe(hero);
    expect(await loadAnim('medium')).toBe(hero.clips);
    expect(loadAsyncSpy.mock.calls.length).toBe(callsBeforeHit);

    // Switch to sector-2 and evict sector-1 assets: only enforcer is evicted & disposed.
    setActiveAssetScope('sector-2');
    const evicted = evictInactiveSectorAssets('sector-2');
    expect(evicted.evictedCount).toBe(1);
    expect(evicted.freedBytes).toBeGreaterThan(0);

    const enforcerRecords = recordsByPath.get('/assets/characters/enforcer.glb') ?? [];
    expect(enforcerRecords).toHaveLength(1);
    expect(enforcerRecords[0]?.geoDispose).toHaveBeenCalledTimes(1);
    expect(enforcerRecords[0]?.texDispose).toHaveBeenCalledTimes(1);
    expect(enforcerRecords[0]?.matDispose).toHaveBeenCalledTimes(1);

    const auditorRecords = recordsByPath.get('/assets/characters/auditor.glb') ?? [];
    expect(auditorRecords).toHaveLength(1);
    expect(auditorRecords[0]?.geoDispose).not.toHaveBeenCalled();
    expect(auditorRecords[0]?.texDispose).not.toHaveBeenCalled();
    expect(auditorRecords[0]?.matDispose).not.toHaveBeenCalled();

    const runnerRecords = recordsByPath.get('/assets/characters/runner.glb') ?? [];
    expect(runnerRecords).toHaveLength(1);
    expect(runnerRecords[0]?.geoDispose).not.toHaveBeenCalled();

    // K-04 hero & medium anim remain cached and un-evictable; runner ('sector-2') also stays cached.
    expect(await loadCharacter('auditor')).toBe(hero);
    expect(await loadCharacter('runner')).toBe(runner);
    expect(await loadAnim('medium')).toBe(hero.clips);

    // Evicted enforcer was removed from characters Map so reloading fetches a fresh template.
    const reloadedEnforcer = await loadCharacter('enforcer');
    expect(reloadedEnforcer).not.toBe(enforcer);
    expect(recordsByPath.get('/assets/characters/enforcer.glb')).toHaveLength(2);
  });

  test('tracks non-core animation families by scope and evicts them on sector switch', async () => {
    const testFamily = '__test_boss_anim';
    ANIMS[testFamily] = {
      file: 'assets/characters/anim_test_boss.glb',
      bytes: 65536,
      clips: ['Roar'],
    };

    try {
      const track = new THREE.VectorKeyframeTrack('Spine.position', [0, 0.5, 1], [0, 0, 0, 0, 1, 0, 0, 0, 0]);
      const expectedTrackBytes = track.times.byteLength + track.values.byteLength;

      const loadSpy = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => ({
        scene: new THREE.Group(),
        scenes: [],
        animations: [new THREE.AnimationClip('Roar', 1, [track])],
        cameras: [],
        asset: {},
        parser: {} as GLTF['parser'],
        userData: {},
      }));

      setActiveAssetScope('sector-1');
      const before = getAssetMemoryStats();
      const firstClips = await loadAnim(testFamily);
      const loaded = getAssetMemoryStats();

      expect(loaded.countsByKind.anim - before.countsByKind.anim).toBe(1);
      expect(loaded.bytesByScope['sector-1'] - before.bytesByScope['sector-1']).toBe(expectedTrackBytes);
      expect(await loadAnim(testFamily)).toBe(firstClips);
      expect(loadSpy).toHaveBeenCalledTimes(1);

      setActiveAssetScope('sector-2');
      const evicted = evictInactiveSectorAssets('sector-2');
      expect(evicted).toEqual({
        evictedCount: 1,
        freedBytes: expectedTrackBytes,
      });

      const reloadedClips = await loadAnim(testFamily);
      expect(reloadedClips).not.toBe(firstClips);
      expect(loadSpy).toHaveBeenCalledTimes(2);
      expect(getAssetMemoryStats().bytesByScope['sector-2']).toBe(expectedTrackBytes);
    } finally {
      evictInactiveSectorAssets('core');
      delete ANIMS[testFamily];
    }
  });
});
