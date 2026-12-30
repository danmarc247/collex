import { expect, test } from 'vitest';
import { createSectorLoader, SECTOR_MANIFESTS } from '../../../src/game/sectors/registry';

test('Sector bundles expose plain roster metadata without retaining executable simulation namespaces', async () => {
  const loader = createSectorLoader();
  for (const { id } of SECTOR_MANIFESTS) {
    const { rosterModule, hazardsModule } = await loader.load(id);
    const key = id === 1 ? 'SECTOR1_ENEMY_KINDS' : `ACT${id}_ENEMY_KINDS`;
    expect(rosterModule[key]).toBeInstanceOf(Array);
    expect(rosterModule[key]).not.toHaveLength(0);
    expect(structuredClone(rosterModule)).toEqual(rosterModule);
    if (hazardsModule) expect(structuredClone(hazardsModule)).toEqual(hazardsModule);
  }
});

test('Interrupted preload cannot repopulate the cache or displace its replacement', async () => {
  const evictions: number[] = [];
  const loader = createSectorLoader({ onEvict: (id) => evictions.push(id) });
  await loader.load(1);
  const old = loader.preload(4);
  // The return value counts resident bundles only. An in-flight request is cancelled silently.
  expect(loader.unload(4)).toBe(false);
  const replacement = loader.load(4);
  await old;
  const fresh = await replacement;
  expect(await loader.load(4)).toBe(fresh);
  expect(loader.getActiveId()).toBe(4);
  expect(loader.unloadExcept(4)).toEqual([1]);
  expect(evictions).toEqual([1]);
  expect(loader.getLoadedIds()).toEqual([4]);
});

test('Eviction discards a late preload even when the active sector never changes', async () => {
  const loader = createSectorLoader();
  const active = await loader.load(1);
  const cancelled = loader.preload(5);
  expect(loader.unloadExcept(1)).toEqual([]);
  await cancelled;
  expect(loader.getLoadedIds()).toEqual([1]);
  expect(await loader.load(1)).toBe(active);
});

test('Production graph catches transitive eager and cross-sector roster dependencies', async () => {
  const { inspectSectorChunks } = await import('../../../scripts/sectorLoading');
  const chunk = (fileName: string, moduleIds: string[], imports: string[] = []) => ({
    fileName,
    moduleIds,
    imports,
    isEntry: fileName === 'index',
    code: fileName,
  });
  const fixtures = SECTOR_MANIFESTS.flatMap(({ id }) => [
    chunk(`sector${id}`, [`/src/game/sectors/sector${id}.ts`], ['common', `roster${id}`]),
    chunk(`roster${id}`, [`/src/sim/enemies/act${id}ExampleRoster/enemyKinds.ts`]),
  ]);
  const main = chunk('index', [], ['common']);
  const common = chunk('common', [], []);
  const chunks = [main, common, ...fixtures];
  expect(inspectSectorChunks(chunks).entryGzip).toBeGreaterThan(0);
  common.imports.push('roster2');
  expect(() => inspectSectorChunks(chunks)).toThrow('Sector 2 in startup chunk');
  common.imports.pop();
  fixtures[0]?.imports.push('roster4');
  expect(() => inspectSectorChunks(chunks)).toThrow('Sector 1 pulls in sector 4');
});

test('Title speculation warms shared rigs without fetching both a tutorial and a hub of artwork', async () => {
  const { placeFiles } = await import('../../../src/game/view/level/placeFiles');
  const { CHARACTERS, ANIMS } = await import('../../../src/engine/assets/manifest');
  const { HERO_FILES } = await import('../../../src/game/view/actors/heroFile');
  const expected = new Set([
    ...HERO_FILES,
    CHARACTERS.auditor.file,
    CHARACTERS.standin.file,
    ANIMS.medium?.file,
  ]);
  for (const id of ['corroded_noir', 'projection_sanctuary'] as const) {
    const title = await placeFiles(id, 'mid', 'title');
    const full = await placeFiles(id, 'mid');
    expect(new Set(title)).toEqual(expected);
    expect(full.filter((file) => title.includes(file))).toEqual([]);
    expect(full.length).toBeGreaterThan(title.length);
  }
});
