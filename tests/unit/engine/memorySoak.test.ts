import { describe, expect, test, vi } from 'vitest';
import {
  type AssetScope,
  createAssetResidencyTracker,
  estimateGeometryVramBytes,
  estimateTextureVramBytes,
  TIER_VRAM_BUDGET_MB,
} from '../../../src/engine/assets/memoryBudget';
import { createSectorLoader, type SectorId } from '../../../src/game/sectors/registry';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { summarizeAilments } from '../../../src/sim/systems/ailments';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { getPassiveSkillsState } from '../../../src/sim/systems/survivalPassives';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import { Inventory, Position } from '../../../src/sim/world/traits';

const CYCLES = 20;
const SECTOR_SEQUENCE: readonly SectorId[] = [2, 3, 4, 5, 1];
const SURFACES_PER_SECTOR = 6;
const PROPS_PER_SECTOR = 8;

/** FNV-1a 32-bit hex digest for deterministic simulation state assertions. */
function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

describe('Memory & dereferencing soak (20 cycles)', () => {
  test('20-cycle 5-Sector load & evict soak keeps VRAM under low budget and returns to baseline', async () => {
    const tracker = createAssetResidencyTracker('low');
    const evictedByLoader: SectorId[] = [];
    const loader = createSectorLoader({
      onEvict: (id) => {
        evictedByLoader.push(id);
      },
    });

    const coreSpies: Array<ReturnType<typeof vi.fn>> = [];
    const registerCoreAsset = (
      key: string,
      kind: 'surface' | 'character' | 'anim',
      estimatedBytes: number,
    ) => {
      const dispose = vi.fn();
      coreSpies.push(dispose);
      tracker.register({
        key,
        kind,
        scope: 'core',
        estimatedBytes,
        dispose,
      });
    };

    // ~16.78 MB per 3-map 1024x1024 surface set, ~2 MB per prop template.
    const surfaceSetBytes = estimateTextureVramBytes(1024, 1024, true) * 3;
    const propTemplateBytes = estimateGeometryVramBytes(600_000) + estimateTextureVramBytes(512, 512, true);

    registerCoreAsset('surface:concrete_wall', 'surface', surfaceSetBytes);
    registerCoreAsset('character:collex_hero', 'character', 4 * 1024 * 1024);
    registerCoreAsset('anim:medium_rig', 'anim', 2 * 1024 * 1024);

    interface RegisteredAssetRecord {
      cycle: number;
      sectorId: SectorId;
      key: string;
      dispose: ReturnType<typeof vi.fn>;
    }

    const activeRecordsBySector = new Map<SectorId, RegisteredAssetRecord[]>();
    const evictedRecords: RegisteredAssetRecord[] = [];

    const registerSectorAssets = (cycle: number, id: SectorId) => {
      const scope = `sector-${id}` as AssetScope;
      const batch: RegisteredAssetRecord[] = [];

      for (let s = 0; s < SURFACES_PER_SECTOR; s++) {
        const key = `surface:sec${id}_set_${s}`;
        const dispose = vi.fn();
        tracker.register({
          key,
          kind: 'surface',
          scope,
          estimatedBytes: surfaceSetBytes,
          dispose,
        });
        batch.push({ cycle, sectorId: id, key, dispose });
      }

      for (let p = 0; p < PROPS_PER_SECTOR; p++) {
        const key = `prop:sec${id}_prop_${p}`;
        const dispose = vi.fn();
        tracker.register({
          key,
          kind: 'prop',
          scope,
          estimatedBytes: propTemplateBytes,
          dispose,
        });
        batch.push({ cycle, sectorId: id, key, dispose });
      }

      activeRecordsBySector.set(id, batch);
    };

    // Baseline: Sector 1 loaded with core assets.
    await loader.load(1);
    registerSectorAssets(0, 1);
    const baselineStats = tracker.getStats();
    expect(baselineStats.budgetMB).toBe(TIER_VRAM_BUDGET_MB.low);
    expect(baselineStats.estimatedVramMB).toBeLessThanOrEqual(TIER_VRAM_BUDGET_MB.low);

    let peakVramMB = baselineStats.estimatedVramMB;
    let transitions = 0;

    for (let cycle = 1; cycle <= CYCLES; cycle++) {
      for (const nextId of SECTOR_SEQUENCE) {
        transitions += 1;
        const bundle = await loader.load(nextId);
        expect(bundle.manifest.id).toBe(nextId);

        // Register incoming Sector assets before eviction to verify worst-case transient peak.
        registerSectorAssets(cycle, nextId);
        peakVramMB = Math.max(peakVramMB, tracker.getStats().estimatedVramMB);

        const evictedIds = loader.unloadExcept(nextId);
        expect(evictedIds).toHaveLength(1);

        const evictedAssets = tracker.evictInactiveScopes(`sector-${nextId}` as AssetScope);
        expect(evictedAssets.evictedCount).toBe(SURFACES_PER_SECTOR + PROPS_PER_SECTOR);

        for (const [id, records] of activeRecordsBySector.entries()) {
          if (id !== nextId) {
            evictedRecords.push(...records);
            activeRecordsBySector.delete(id);
          }
        }

        const postStats = tracker.getStats();
        expect(postStats.estimatedVramMB).toBeLessThanOrEqual(TIER_VRAM_BUDGET_MB.low);
        expect(loader.getLoadedIds()).toEqual([nextId]);
        expect(loader.getActiveId()).toBe(nextId);
      }
    }

    expect(transitions).toBe(100);
    expect(evictedByLoader).toHaveLength(100);
    expect(evictedRecords).toHaveLength(100 * (SURFACES_PER_SECTOR + PROPS_PER_SECTOR));

    // Peak VRAM across all 100 transitions never exceeded low-tier 256 MB budget.
    expect(peakVramMB).toBeLessThanOrEqual(TIER_VRAM_BUDGET_MB.low);

    // Core assets were never evicted.
    for (const coreDispose of coreSpies) {
      expect(coreDispose).not.toHaveBeenCalled();
    }

    // Every evicted asset's dispose() was called exactly once.
    for (const record of evictedRecords) {
      expect(record.dispose).toHaveBeenCalledTimes(1);
    }

    // Currently active Sector 1 assets remain resident and undisposed.
    const finalActive = activeRecordsBySector.get(1) ?? [];
    expect(finalActive).toHaveLength(SURFACES_PER_SECTOR + PROPS_PER_SECTOR);
    for (const record of finalActive) {
      expect(record.dispose).not.toHaveBeenCalled();
      expect(tracker.has(record.key)).toBe(true);
    }

    // Tracker entryCount and VRAM return to exact single-Sector baseline.
    const finalStats = tracker.getStats();
    expect(finalStats.entryCount).toBe(baselineStats.entryCount);
    expect(finalStats.estimatedVramMB).toBe(baselineStats.estimatedVramMB);
    expect(finalStats.countsByKind).toEqual(baselineStats.countsByKind);
    expect(finalStats.bytesByScope).toEqual(baselineStats.bytesByScope);
    expect(finalStats.totalEvictions).toBe(100 * (SURFACES_PER_SECTOR + PROPS_PER_SECTOR));
  });

  test('20-cycle createSim / step / destroySim soak produces identical summary hashes with zero state leakage', () => {
    interface CycleResult {
      hash: string;
      summary: ReturnType<typeof summarize>;
      ailments: ReturnType<typeof summarizeAilments>;
      loadout: ReturnType<typeof getSkillLoadout>;
      passives: ReturnType<typeof getPassiveSkillsState>;
      events: string[];
    }

    const runOneLifecycle = (): CycleResult => {
      const sim = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
      try {
        // Equip a deterministic skill-granting head item so skills.ts WeakMap state is exercised via step().
        const inv = sim.world.get(Inventory);
        if (!inv) throw new Error('missing Inventory trait');
        const skillHelmet = generateItem(sim.rng.loot, inv, { tier: 2, level: 1, kind: 'head' });
        skillHelmet.grantedSkills = ['arc_discharge'];
        inv.equipped.head = skillHelmet;
        sim.statsDirty = true;

        const events: string[] = [];

        for (let i = 0; i < 30; i++) {
          const pos = sim.player?.get(Position) ?? sim.level.start;
          const a: Actions = noActions();
          a.moveX = i % 2 === 0 ? 1 : -0.5;
          a.moveZ = i % 3 === 0 ? 1 : 0;
          a.aimX = pos.x + 2.5;
          a.aimZ = pos.z + 1.5;
          a.attack = i >= 3 && i % 4 === 0;
          a.dodge = i === 12;
          a.skill1 = i === 2;

          if (i === 0) {
            a.commands.push(
              { type: 'level_up', levels: 18 },
              { type: 'spawn_enemy', kind: 'enforcer', elite: true, count: 3, radius: 2.2 },
              { type: 'apply_ailment', ailment: 'burn', amount: 120 },
              { type: 'apply_ailment', ailment: 'shock', amount: 110 },
            );
          }

          step(sim, a);
          for (const ev of sim.events) {
            events.push(ev.type);
          }
        }

        const summary = summarize(sim);
        const ailments = summarizeAilments(sim);
        const loadout = getSkillLoadout(sim);
        const passives = getPassiveSkillsState(sim);
        const hash = fnv1aHex(
          JSON.stringify({
            summary,
            ailments,
            loadout,
            passives,
            events,
          }),
        );

        return { hash, summary, ailments, loadout, passives, events };
      } finally {
        destroySim(sim);
      }
    };

    const baseline = runOneLifecycle();

    // Confirm combat, ailments, skills, and survival passives were genuinely exercised.
    expect(baseline.summary.tick).toBe(30);
    expect(baseline.events).toContain('skillCast');
    expect(baseline.events).toContain('ailmentApply');
    expect(baseline.ailments.burn.active).toBe(true);
    expect(baseline.ailments.shock.active).toBe(true);
    expect(baseline.loadout.slots.some((s) => s.skillId === 'arc_discharge')).toBe(true);
    expect(Object.values(baseline.passives.unlocked).some(Boolean)).toBe(true);

    const hashes = new Set<string>([baseline.hash]);

    for (let cycle = 1; cycle < CYCLES; cycle++) {
      const result = runOneLifecycle();
      hashes.add(result.hash);
      expect(result.hash).toBe(baseline.hash);
      expect(result.summary).toEqual(baseline.summary);
      expect(result.ailments).toEqual(baseline.ailments);
      expect(result.loadout).toEqual(baseline.loadout);
      expect(result.passives).toEqual(baseline.passives);
      expect(result.events).toEqual(baseline.events);
    }

    expect(hashes.size).toBe(1);
  });
});
