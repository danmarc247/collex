import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { applySave, parseSave, resolveSaveDefaults, toSave } from '../../../src/sim/save';
import {
  ensureBuiltInSectorsRegistered,
  getHubModule,
  getSectorModule,
  getZoneModule,
  listHubModules,
  listSectorModules,
  registerSectorModule,
  resetContentRegistry,
  type SectorHudSummary,
  type SectorModule,
} from '../../../src/sim/sectors';
import { step } from '../../../src/sim/step';
import { getSector1Progress, getSector2Progress, getSector3Progress } from '../../../src/sim/systems/flow';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';

interface MockSector6Progress {
  readonly cleared: string[];
  readonly bossDefeated: boolean;
  readonly stepsRun: number;
}

function createMockSector6Module(): SectorModule<MockSector6Progress> {
  const stateByWorld = new WeakMap<object, MockSector6Progress>();
  const defaultState = (): MockSector6Progress => ({ cleared: [], bossDefeated: false, stepsRun: 0 });

  return {
    id: 'sector6',
    order: 6,
    displayName: 'SECTOR VI — ARCHIVE ANNEX',
    hub: {
      id: 'hub_annex',
      sectorId: 'sector6',
      displayName: 'OUTPOST VI // ARCHIVE ANNEX',
      hubIndex: 6,
      nextSectorGate: {
        targetHubId: 'hub_endless',
        isUnlocked(sim: Sim): boolean {
          return (stateByWorld.get(sim.world) ?? defaultState()).bossDefeated;
        },
      },
    },
    zones: [
      {
        id: 'annex_stacks',
        sectorId: 'sector6',
        tilesetId: 'annex_stacks',
        targetLevel: 31,
      },
      {
        id: 'annex_sanctum',
        sectorId: 'sector6',
        tilesetId: 'annex_sanctum',
        targetLevel: 32,
        isBossArena: true,
      },
    ],
    bossArchetypeId: 'pale_sovereign',
    legacySaveKey: 'sector6Progress',
    createInitialProgress(): MockSector6Progress {
      return defaultState();
    },
    parseProgress(raw: unknown): MockSector6Progress {
      if (typeof raw !== 'object' || raw === null) return defaultState();
      const obj = raw as { cleared?: unknown; bossDefeated?: unknown; stepsRun?: unknown };
      return {
        cleared: Array.isArray(obj.cleared)
          ? obj.cleared.filter((z): z is string => typeof z === 'string')
          : [],
        bossDefeated: Boolean(obj.bossDefeated),
        stepsRun: typeof obj.stepsRun === 'number' && Number.isFinite(obj.stepsRun) ? obj.stepsRun : 0,
      };
    },
    readFromSim(sim: Sim): MockSector6Progress | undefined {
      return stateByWorld.get(sim.world);
    },
    writeToSim(sim: Sim, progress: MockSector6Progress): void {
      stateByWorld.set(sim.world, progress);
    },
    onStep(sim: Sim): void {
      const prev = stateByWorld.get(sim.world) ?? defaultState();
      stateByWorld.set(sim.world, { ...prev, stepsRun: prev.stepsRun + 1 });
    },
    getHudSummary(sim: Sim): SectorHudSummary {
      const state = stateByWorld.get(sim.world) ?? defaultState();
      return {
        sectorId: 'sector6',
        displayName: 'SECTOR VI — ARCHIVE ANNEX',
        clearanceKey: `${state.cleared.join(',')}|${state.bossDefeated ? 1 : 0}`,
        clearedZones: [...state.cleared],
        bossDefeatedCount: state.bossDefeated ? 1 : 0,
        totalZones: 2,
        nextGateUnlocked: state.bossDefeated,
      };
    },
  };
}

describe('content sector registry', () => {
  let sim: Sim | null = null;

  beforeEach(() => {
    resetContentRegistry();
  });

  afterEach(() => {
    if (sim) {
      destroySim(sim);
      sim = null;
    }
    resetContentRegistry();
  });

  it('breaks equal sector and hub priorities by code unit regardless of locale', () => {
    const base = createMockSector6Module();
    for (const id of ['ä', 'z']) {
      registerSectorModule({ ...base, id, hub: { ...base.hub, id, sectorId: id }, zones: [] });
    }
    expect(listSectorModules().map((sector) => sector.id)).toEqual(['z', 'ä']);
    expect(listHubModules().map((hub) => hub.id)).toEqual(['z', 'ä']);
  });

  it('reuses a frozen sector order until replacement or reset', () => {
    ensureBuiltInSectorsRegistered();
    const first = listSectorModules();
    expect(listSectorModules()).toBe(first);
    expect(Object.isFrozen(first)).toBe(true);
    const sixth = createMockSector6Module();
    registerSectorModule(sixth);
    expect(listSectorModules()).toEqual([...first, sixth]);
    const replacement = createMockSector6Module();
    registerSectorModule(replacement);
    expect(listSectorModules().at(-1)).toBe(replacement);
    resetContentRegistry();
    expect(listSectorModules()).toEqual([]);
  });

  it('registers built-in Sectors 1–5 idempotently in canonical order', () => {
    ensureBuiltInSectorsRegistered();
    ensureBuiltInSectorsRegistered();

    const sectors = listSectorModules();
    expect(sectors.map((s) => s.id)).toEqual(['sector1', 'sector2', 'sector3', 'sector4', 'sector5']);
    expect(sectors.map((s) => s.order)).toEqual([1, 2, 3, 4, 5]);

    const hubs = listHubModules();
    expect(hubs.map((h) => h.id)).toEqual([
      'projection_sanctuary',
      'hub_foundry',
      'hub_gallery',
      'hub_bleach',
      'hub_collapse',
    ]);
    expect(hubs.map((h) => h.hubIndex)).toEqual([1, 2, 3, 4, 5]);
  });

  it('resolves built-in hubs and zones including prologue and finale boss arena', () => {
    ensureBuiltInSectorsRegistered();

    expect(getHubModule('projection_sanctuary')?.sectorId).toBe('sector1');
    expect(getHubModule('hub_foundry')?.nextSectorGate?.targetHubId).toBe('hub_gallery');
    expect(getHubModule('hub_gallery')?.nextSectorGate?.targetHubId).toBe('hub_bleach');
    expect(getHubModule('hub_bleach')?.nextSectorGate?.targetHubId).toBe('hub_collapse');
    expect(getHubModule('hub_collapse')?.nextSectorGate).toBeUndefined();

    const prologue = getZoneModule('zone0_prologue');
    expect(prologue).toBeDefined();
    expect(prologue?.sectorId).toBe('sector1');
    expect(prologue?.isPrologue).toBe(true);
    expect(prologue?.tilesetId).toBe('corroded_noir');

    expect(getZoneModule('corroded_noir')?.sectorId).toBe('sector1');
    expect(getZoneModule('sodium_lightbox')?.targetLevel).toBe(7);
    expect(getZoneModule('polarized_prism')?.targetLevel).toBe(17);
    expect(getZoneModule('frost_monolith')?.sectorId).toBe('sector4');

    const finale = getZoneModule('wet_room_finale');
    expect(finale?.sectorId).toBe('sector5');
    expect(finale?.isBossArena).toBe(true);
  });

  it('supports createInitialProgress, parseProgress, writeToSim/readFromSim, and getHudSummary for built-in sectors', () => {
    ensureBuiltInSectorsRegistered();
    sim = createSim({ seed: 7, scene: 'hub' });

    const requireSector = (id: string): SectorModule => {
      const mod = getSectorModule(id);
      if (!mod) throw new Error(`Expected sector '${id}' to be registered`);
      return mod;
    };

    const s1 = requireSector('sector1');
    const s1Initial = s1.createInitialProgress();
    expect(s1.parseProgress(undefined)).toEqual(s1Initial);
    expect(s1.parseProgress('corrupted')).toEqual(s1Initial);

    const s1Parsed = s1.parseProgress({
      clearedZones: ['corroded_noir', 'subdeck_media'],
      outpost2GateState: 'locked_zones',
      krollTransitAuthorized: false,
      telemetrySealSigned: false,
    });
    s1.writeToSim?.(sim, s1Parsed);
    expect(s1.readFromSim?.(sim)).toEqual(s1Parsed);

    const s1Summary = s1.getHudSummary(sim);
    expect(s1Summary.sectorId).toBe('sector1');
    expect(s1Summary.clearedZones).toEqual(['corroded_noir', 'subdeck_media']);
    expect(s1Summary.bossDefeatedCount).toBe(2);
    expect(s1Summary.totalZones).toBe(3);
    expect(s1Summary.nextGateUnlocked).toBe(false);

    const s2 = requireSector('sector2');
    const s2Initial = s2.createInitialProgress();
    expect(s2.parseProgress(null)).toEqual(s2Initial);
    expect(s2.getHudSummary(sim).totalZones).toBe(3);
    expect(s2.getHudSummary(sim).nextGateUnlocked).toBe(false);

    const s3 = requireSector('sector3');
    expect(s3.parseProgress(undefined)).toEqual(s3.createInitialProgress());
    expect(s3.getHudSummary(sim).totalZones).toBe(3);

    const s4 = requireSector('sector4');
    const s4Parsed = s4.parseProgress({
      zones: {
        white_void: { status: 'cleared', bossDefeated: true, mapEmptied: true },
        schematic_vellum: { status: 'cleared', bossDefeated: true, mapEmptied: true },
        frost_monolith: { status: 'cleared', bossDefeated: true, mapEmptied: true },
      },
    });
    s4.writeToSim?.(sim, s4Parsed);
    const s4Summary = s4.getHudSummary(sim);
    expect(s4Summary.clearedZones).toEqual(['white_void', 'schematic_vellum', 'frost_monolith']);
    expect(s4Summary.bossDefeatedCount).toBe(3);
    expect(s4Summary.nextGateUnlocked).toBe(true);
    expect(s4.hub.nextSectorGate?.isUnlocked(sim)).toBe(true);

    const s5 = requireSector('sector5');
    const s5Parsed = s5.parseProgress({ finaleBossDefeated: true });
    s5.writeToSim?.(sim, s5Parsed);
    const s5Summary = s5.getHudSummary(sim);
    expect(s5Summary.clearedZones).toContain('wet_room_finale');
    expect(s5Summary.bossDefeatedCount).toBe(1);
    expect(s5Summary.totalZones).toBe(4);
    expect(s5Summary.nextGateUnlocked).toBe(true);
  });

  it('allows registering a custom sector6 plugin module alongside built-in sectors', () => {
    ensureBuiltInSectorsRegistered();
    const sector6 = createMockSector6Module();
    registerSectorModule(sector6);

    expect(listSectorModules().map((s) => s.id)).toEqual([
      'sector1',
      'sector2',
      'sector3',
      'sector4',
      'sector5',
      'sector6',
    ]);
    expect(getSectorModule('sector6')?.displayName).toBe('SECTOR VI — ARCHIVE ANNEX');
    expect(getHubModule('hub_annex')?.hubIndex).toBe(6);
    expect(getZoneModule('annex_stacks')?.targetLevel).toBe(31);
    expect(getZoneModule('annex_sanctum')?.isBossArena).toBe(true);

    sim = createSim({ seed: 7, scene: 'hub' });
    expect(sector6.hub.nextSectorGate?.isUnlocked(sim)).toBe(false);
    expect(sector6.getHudSummary(sim)).toEqual({
      sectorId: 'sector6',
      displayName: 'SECTOR VI — ARCHIVE ANNEX',
      clearanceKey: '|0',
      clearedZones: [],
      bossDefeatedCount: 0,
      totalZones: 2,
      nextGateUnlocked: false,
    });

    const parsed = sector6.parseProgress({ cleared: ['annex_stacks', 'annex_sanctum'], bossDefeated: true });
    sector6.writeToSim?.(sim, parsed);
    expect(sector6.readFromSim?.(sim)).toEqual(parsed);
    expect(sector6.hub.nextSectorGate?.isUnlocked(sim)).toBe(true);
    expect(sector6.getHudSummary(sim)).toEqual({
      sectorId: 'sector6',
      displayName: 'SECTOR VI — ARCHIVE ANNEX',
      clearanceKey: 'annex_stacks,annex_sanctum|1',
      clearedZones: ['annex_stacks', 'annex_sanctum'],
      bossDefeatedCount: 1,
      totalZones: 2,
      nextGateUnlocked: true,
    });
  });

  it('rejects hub or zone id collisions across distinct sector modules', () => {
    ensureBuiltInSectorsRegistered();
    const collidingHub = createMockSector6Module();
    const badHubMod: SectorModule<MockSector6Progress> = {
      ...collidingHub,
      hub: { ...collidingHub.hub, id: 'hub_foundry' },
    };
    expect(() => registerSectorModule(badHubMod)).toThrow(/already registered/);

    const badZoneMod: SectorModule<MockSector6Progress> = {
      ...collidingHub,
      zones: [{ id: 'corroded_noir', sectorId: 'sector6', tilesetId: 'corroded_noir', targetLevel: 31 }],
    };
    expect(() => registerSectorModule(badZoneMod)).toThrow(/already registered/);
  });

  it('flows a custom sector6 plugin through createSim, step, toSave/applySave (sectorProgressById), and getHudSummary with zero core edits', () => {
    ensureBuiltInSectorsRegistered();
    const sector6 = createMockSector6Module();
    registerSectorModule(sector6);

    sim = createSim({ seed: 11, scene: 'hub' });
    expect(sector6.readFromSim?.(sim)).toEqual({ cleared: [], bossDefeated: false, stepsRun: 0 });

    step(sim, noActions());
    step(sim, noActions());
    step(sim, noActions());
    expect(sector6.readFromSim?.(sim)?.stepsRun).toBe(3);

    sector6.writeToSim?.(sim, {
      cleared: ['annex_stacks', 'annex_sanctum'],
      bossDefeated: true,
      stepsRun: 3,
    });

    const rawSaved = JSON.parse(JSON.stringify(toSave(sim))) as Record<string, unknown>;
    const parsed = parseSave(rawSaved);
    expect(parsed).not.toBeNull();
    expect(parsed?.sectorProgressById?.sector6).toEqual({
      cleared: ['annex_stacks', 'annex_sanctum'],
      bossDefeated: true,
      stepsRun: 3,
    });

    const resolved = parsed ? resolveSaveDefaults(parsed) : null;
    expect(resolved?.sectorProgressById.sector6).toEqual({
      cleared: ['annex_stacks', 'annex_sanctum'],
      bossDefeated: true,
      stepsRun: 3,
    });

    const target = createSim({ seed: 11, scene: 'hub' });
    try {
      applySave(target, parsed);
      expect(sector6.readFromSim?.(target)).toEqual({
        cleared: ['annex_stacks', 'annex_sanctum'],
        bossDefeated: true,
        stepsRun: 3,
      });
      expect(sector6.getHudSummary(target)).toEqual({
        sectorId: 'sector6',
        displayName: 'SECTOR VI — ARCHIVE ANNEX',
        clearanceKey: 'annex_stacks,annex_sanctum|1',
        clearedZones: ['annex_stacks', 'annex_sanctum'],
        bossDefeatedCount: 1,
        totalZones: 2,
        nextGateUnlocked: true,
      });
    } finally {
      destroySim(target);
    }

    const bootedFromSave = createSim({ seed: 11, scene: 'hub', save: parsed ?? undefined });
    try {
      expect(sector6.readFromSim?.(bootedFromSave)).toEqual({
        cleared: ['annex_stacks', 'annex_sanctum'],
        bossDefeated: true,
        stepsRun: 3,
      });
    } finally {
      destroySim(bootedFromSave);
    }
  });

  it('lazily registers built-in sectors on createSim and round-trips legacy sector1Progress/sector2Progress/sector3Progress saves', () => {
    // Do NOT call ensureBuiltInSectorsRegistered() manually; createSim() must lazily populate Sectors 1-5.
    sim = createSim({ seed: 17, scene: 'hub' });
    expect(listSectorModules().map((s) => s.id)).toEqual([
      'sector1',
      'sector2',
      'sector3',
      'sector4',
      'sector5',
    ]);

    const s2Base = getSector2Progress(sim);
    const s3Base = getSector3Progress(sim);

    const legacySave = toSave(sim, {
      sector1Progress: {
        clearedZones: ['corroded_noir', 'subdeck_media'],
        floorCheckpoints: { cyanotype_vault: 3 },
        outpost2GateState: 'locked_zones',
        krollTransitAuthorized: false,
        telemetrySealSigned: false,
      },
      sector2Progress: {
        ...s2Base,
        zones: {
          ...s2Base.zones,
          sodium_lightbox: { status: 'cleared', bossDefeated: true, mapEmptied: true },
        },
        floorCheckpoints: { ferrofluid_forge: 2 },
      },
      sector3Progress: {
        ...s3Base,
        outpost3Authorized: true,
        floorCheckpoints: { bloom_gallery: 2 },
      },
    });

    const wire = JSON.parse(JSON.stringify(legacySave)) as Record<string, unknown>;
    const parsed = parseSave(wire);
    expect(parsed).not.toBeNull();
    expect(parsed?.sector1Progress?.clearedZones).toEqual(['corroded_noir', 'subdeck_media']);
    expect(parsed?.sector2Progress?.zones.sodium_lightbox.status).toBe('cleared');
    expect(parsed?.sector2Progress?.floorCheckpoints.ferrofluid_forge).toBe(2);
    expect(parsed?.sector3Progress?.outpost3Authorized).toBe(true);
    expect(parsed?.sector3Progress?.floorCheckpoints.bloom_gallery).toBe(2);

    const resolved = parsed ? resolveSaveDefaults(parsed) : null;
    expect(resolved?.sector1Progress.clearedZones).toEqual(['corroded_noir', 'subdeck_media']);
    expect(resolved?.sector2Progress.zones.sodium_lightbox.status).toBe('cleared');
    expect(resolved?.sector3Progress.outpost3Authorized).toBe(true);

    const restored = createSim({ seed: 17, scene: 'hub' });
    try {
      const applied = applySave(restored, parsed);
      expect(applied.sector1Progress.zones.corroded_noir.status).toBe('cleared');
      expect(applied.sector1Progress.floorCheckpoints.cyanotype_vault).toBe(3);
      expect(applied.sector2Progress.zones.sodium_lightbox.status).toBe('cleared');
      expect(applied.sector2Progress.floorCheckpoints.ferrofluid_forge).toBe(2);
      expect(applied.sector3Progress.outpost3Authorized).toBe(true);
      expect(applied.sector3Progress.floorCheckpoints.bloom_gallery).toBe(2);

      expect(getSector1Progress(restored).zones.subdeck_media.status).toBe('cleared');
      expect(getSector2Progress(restored).zones.sodium_lightbox.status).toBe('cleared');
      expect(getSector3Progress(restored).outpost3Authorized).toBe(true);

      expect(getSectorModule('sector1')?.getHudSummary(restored).clearedZones).toEqual([
        'corroded_noir',
        'subdeck_media',
      ]);
      expect(getSectorModule('sector2')?.getHudSummary(restored).clearedZones).toEqual(['sodium_lightbox']);
    } finally {
      destroySim(restored);
    }
  });

  it('round-trips generic SectorModule serializeTransientState and restoreTransientState hooks on save and load without core edits', () => {
    ensureBuiltInSectorsRegistered();

    interface MockTransientState {
      readonly hazardCharge: number;
      readonly activeZone: string | null;
    }

    const transientByWorld = new WeakMap<object, MockTransientState>();
    const baseSector6 = createMockSector6Module();
    const sector6WithTransient: SectorModule<MockSector6Progress> = {
      ...baseSector6,
      onZoneEnter(targetSim: Sim, zoneId: string): void {
        const prev = transientByWorld.get(targetSim.world) ?? { hazardCharge: 0, activeZone: null };
        transientByWorld.set(targetSim.world, { ...prev, activeZone: zoneId });
      },
      serializeTransientState(targetSim: Sim): Record<string, unknown> | undefined {
        const state = transientByWorld.get(targetSim.world);
        if (!state) return undefined;
        return { hazardCharge: state.hazardCharge, activeZone: state.activeZone };
      },
      restoreTransientState(targetSim: Sim, raw: unknown): void {
        if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return;
        const rec = raw as { hazardCharge?: unknown; activeZone?: unknown };
        transientByWorld.set(targetSim.world, {
          hazardCharge: typeof rec.hazardCharge === 'number' ? rec.hazardCharge : 0,
          activeZone: typeof rec.activeZone === 'string' ? rec.activeZone : null,
        });
      },
    };
    registerSectorModule(sector6WithTransient);

    sim = createSim({ seed: 23, scene: 'hub' });
    sector6WithTransient.onZoneEnter?.(sim, 'annex_stacks');
    transientByWorld.set(sim.world, { hazardCharge: 77, activeZone: 'annex_stacks' });

    const wire = JSON.parse(JSON.stringify(toSave(sim))) as Record<string, unknown>;
    const parsed = parseSave(wire);
    expect(parsed).not.toBeNull();
    expect(parsed?.sectorTransientStateById?.sector6).toEqual({
      hazardCharge: 77,
      activeZone: 'annex_stacks',
    });

    const resolved = parsed ? resolveSaveDefaults(parsed) : null;
    expect(resolved?.sectorTransientStateById.sector6).toEqual({
      hazardCharge: 77,
      activeZone: 'annex_stacks',
    });

    const target = createSim({ seed: 23, scene: 'hub' });
    try {
      applySave(target, parsed);
      expect(transientByWorld.get(target.world)).toEqual({
        hazardCharge: 77,
        activeZone: 'annex_stacks',
      });
    } finally {
      destroySim(target);
    }

    // Also verify Sector 2 adapter's onZoneEnter & transient hooks preserve legacy outpost2Hub saves.
    const s2 = getSectorModule('sector2');
    expect(s2?.onZoneEnter).toBeTypeOf('function');
    expect(s2?.serializeTransientState).toBeTypeOf('function');
    expect(s2?.restoreTransientState).toBeTypeOf('function');

    s2?.onZoneEnter?.(sim, 'ferrofluid_forge');
    expect(sim.act2Hazards?.zoneId).toBe('ferrofluid_forge');

    if (sim.act2Hazards) {
      sim.act2Hazards.hub.restockTier = 2;
      sim.act2Hazards.thermalMeter = 65;
    }
    const s2Save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    expect(s2Save?.outpost2Hub?.restockTier).toBe(2);
    expect(
      (s2Save?.sectorTransientStateById?.sector2 as { outpost2Hub?: { restockTier?: number } })?.outpost2Hub
        ?.restockTier,
    ).toBe(2);

    const s2Target = createSim({ seed: 23, scene: 'hub' });
    try {
      if (s2Target.act2Hazards) {
        s2Target.act2Hazards.thermalMeter = 80;
      }
      // Strip sectorTransientStateById to verify backward compatibility with legacy outpost2Hub-only saves.
      const legacyOnlySave = s2Save ? { ...s2Save, sectorTransientStateById: undefined } : null;
      applySave(s2Target, legacyOnlySave);
      expect(s2Target.act2Hazards?.hub.restockTier).toBe(2);
      expect(s2Target.act2Hazards?.thermalMeter).toBe(0);
    } finally {
      destroySim(s2Target);
    }
  });
});

it('Consistent sector ownership across gameplay and loading, including prologue and finale', async () => {
  const { SECTOR_MANIFESTS, findSectorForTileset } = await import('../../../src/engine/sectors/manifests');
  ensureBuiltInSectorsRegistered();
  expect(listSectorModules().length).toBe(SECTOR_MANIFESTS.length);
  for (const manifest of SECTOR_MANIFESTS) {
    const mod = getSectorModule(`sector${manifest.id}`);
    expect(mod?.hub.id).toBe(manifest.hubTileset);
    expect(mod?.hub.hubIndex).toBe(manifest.id);
    expect(mod?.zones.filter((z) => !z.isPrologue && !z.isBossArena).map((z) => z.id)).toEqual(
      manifest.zoneTilesets,
    );
    for (const zone of mod?.zones ?? []) expect(findSectorForTileset(zone.tilesetId)).toBe(manifest);
  }
  const fixture = createMockSector6Module();
  const prior = listSectorModules();
  expect(() => registerSectorModule({ ...fixture, zones: [...fixture.zones, ...fixture.zones] })).toThrow(
    /duplicate/i,
  );
  expect(() => registerSectorModule({ ...fixture, hub: { ...fixture.hub, sectorId: 'other' } })).toThrow(
    /owner/i,
  );
  expect(() =>
    registerSectorModule({ ...fixture, zones: fixture.zones.map((z) => ({ ...z, sectorId: 'other' })) }),
  ).toThrow(/owner/i);
  expect(listSectorModules()).toBe(prior);
  expect(getHubModule(fixture.hub.id)).toBeUndefined();
});
