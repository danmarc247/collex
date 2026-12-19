import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { SURFACES } from '../../../src/engine/assets/manifest';
import { bossSpecForTileset } from '../../../src/game/view/actors/bossModels';
import { floorSurfaceFor, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import { TILESET_LANDMARKS } from '../../../src/game/view/level/murals';
import { propSpecsFor } from '../../../src/game/view/level/props/tilesetProps';
import {
  resolveLandmarkGlb,
  resolveLandmarkPlacement,
  SECONDARY_LANDMARKS,
} from '../../../src/game/view/level/stations/landmarkAnchor';
import { INSTALLMENTS, resolveTileset, TILESETS } from '../../../src/game/view/level/tilesets';
import { worldToHex } from '../../../src/sim/hex';
import { buildLevel } from '../../../src/sim/level';
import { cellIndex, Tile } from '../../../src/sim/level/schema';

const PUBLIC_DIR = resolve(import.meta.dirname, '../../../public');
const TEXTURES_DIR = join(PUBLIC_DIR, 'assets/textures');
const PROPS_DIR = join(PUBLIC_DIR, 'assets/props');
const LANDMARKS_DIR = join(PUBLIC_DIR, 'assets/landmarks');
const CHARACTERS_DIR = join(PUBLIC_DIR, 'assets/characters');
const BOSSES_DIR = join(PUBLIC_DIR, 'assets/bosses');

const HUB_I_OPERATORS = ['op_optics_tech.glb', 'op_quartermaster.glb', 'op_telemetry_archivist.glb'] as const;

const HUB_I_STATIONS = [
  'grit_station_salvage_press.glb',
  'grit_station_supply_locker.glb',
  'grit_station_telemetry_rack.glb',
  'grit_station_workbench.glb',
] as const;

function expectNonEmptyFile(filePath: string, label: string): void {
  expect(existsSync(filePath), `${label} missing at ${filePath}`).toBe(true);
  expect(statSync(filePath).size, `${label} is empty at ${filePath}`).toBeGreaterThan(0);
}

describe('Installment I Vertical Slice: Hub I (projection_sanctuary) + Zone 1 (corroded_noir)', () => {
  test('Installment I wires projection_sanctuary as Hub I and corroded_noir as Zone 1', () => {
    const inst1 = INSTALLMENTS.find((g) => g.installment === 1);
    expect(inst1).toBeDefined();
    expect(inst1?.hub).toBe('projection_sanctuary');
    expect(inst1?.zones[0]).toBe('corroded_noir');
  });

  test('Both tilesets exist with whiteMode: false, pure #000000 wallTopTint, and ambientScale <= 0.4', () => {
    for (const id of ['projection_sanctuary', 'corroded_noir'] as const) {
      const spec = TILESETS[id];
      expect(spec, `Missing tileset ${id}`).toBeDefined();
      expect(spec.whiteMode, `${id}.whiteMode`).toBe(false);
      expect(spec.wallTopTint, `${id}.wallTopTint`).toBe(0x000000);
      expect(spec.ambientScale, `${id}.ambientScale`).toBeGreaterThan(0);
      expect(spec.ambientScale, `${id}.ambientScale`).toBeLessThanOrEqual(0.4);
    }
  });

  test('Floor PBR texture sets (color, normal, orm) exist on disk in public/assets/textures/', () => {
    for (const id of ['projection_sanctuary', 'corroded_noir'] as const) {
      const spec = TILESETS[id];
      const setId = floorSurfaceFor(spec);
      expect(TILESET_FLOOR[id].set).toBe(setId);

      const surface = SURFACES[setId];
      expect(surface, `Surface manifest entry missing for ${setId}`).toBeDefined();

      for (const mapKind of ['color', 'normal', 'orm'] as const) {
        const expectedFile = join(TEXTURES_DIR, `${setId}_${mapKind}.webp`);
        expectNonEmptyFile(expectedFile, `${id} floor ${setId} ${mapKind}`);
        expectNonEmptyFile(join(PUBLIC_DIR, surface[mapKind]), `${id} manifest ${surface[mapKind]}`);
      }
    }
  });

  test('All wired tilesetProps GLBs for projection_sanctuary and corroded_noir exist on disk in public/assets/props/', () => {
    for (const id of ['projection_sanctuary', 'corroded_noir'] as const) {
      const props = propSpecsFor(TILESETS[id]);
      expect(props).toHaveLength(8);
      for (const [kind, modelName] of props) {
        const glbPath = join(PROPS_DIR, `${modelName}.glb`);
        expectNonEmptyFile(glbPath, `${id}.${kind} (${modelName}.glb)`);
      }
    }
  });

  test('Landmark, Hub I operator, Hub I station, and Zone 1 boss GLBs all exist on disk', () => {
    // Landmark GLBs
    expect(TILESET_LANDMARKS.projection_sanctuary.landmarkGlb).toBe(
      '/assets/landmarks/biome_hub_projection_frame.glb',
    );
    expect(TILESET_LANDMARKS.corroded_noir.landmarkGlb).toBe('/assets/landmarks/biome_corroded_pylon.glb');
    expect(SECONDARY_LANDMARKS.corroded_noir).toBe('/assets/landmarks/grit_ventilation_shaft.glb');

    for (const landmarkFile of [
      'biome_hub_projection_frame.glb',
      'biome_corroded_pylon.glb',
      'grit_ventilation_shaft.glb',
    ]) {
      expectNonEmptyFile(join(LANDMARKS_DIR, landmarkFile), `landmark ${landmarkFile}`);
    }

    // Hub I operator GLBs (op_*.glb)
    const opFilesOnDisk = readdirSync(CHARACTERS_DIR).filter(
      (f) => f.startsWith('op_') && f.endsWith('.glb'),
    );
    expect(opFilesOnDisk.length).toBeGreaterThanOrEqual(HUB_I_OPERATORS.length);
    for (const opFile of HUB_I_OPERATORS) {
      expectNonEmptyFile(join(CHARACTERS_DIR, opFile), `Hub I operator ${opFile}`);
    }

    // Hub I station GLBs (grit_station_*.glb)
    const stationFilesOnDisk = readdirSync(PROPS_DIR).filter(
      (f) => f.startsWith('grit_station_') && f.endsWith('.glb'),
    );
    expect(stationFilesOnDisk.length).toBeGreaterThanOrEqual(HUB_I_STATIONS.length);
    for (const stationFile of HUB_I_STATIONS) {
      expectNonEmptyFile(join(PROPS_DIR, stationFile), `Hub I station ${stationFile}`);
    }

    // Zone 1 boss GLB (boss_01_ochre_sovereign.glb)
    const bossSpec = bossSpecForTileset('corroded_noir');
    expect(bossSpec.id).toBe('boss_01_ochre_sovereign');
    expectNonEmptyFile(join(BOSSES_DIR, 'boss_01_ochre_sovereign.glb'), 'Zone 1 boss');
  });

  test('resolveLandmarkGlb alternates between biome_corroded_pylon and grit_ventilation_shaft for corroded_noir', () => {
    const primaryLevel = buildLevel('tenement', 1, 0);
    const secondaryLevel = buildLevel('tenement', 3, 0);
    const hubLevel = buildLevel('hub', 7, 0);

    expect(resolveTileset(primaryLevel).id).toBe('corroded_noir');
    expect(resolveTileset(secondaryLevel).id).toBe('corroded_noir');
    expect(resolveTileset(hubLevel).id).toBe('projection_sanctuary');

    expect(resolveLandmarkGlb(primaryLevel, TILESETS.corroded_noir)).toBe(
      '/assets/landmarks/biome_corroded_pylon.glb',
    );
    expect(resolveLandmarkGlb(secondaryLevel, TILESETS.corroded_noir)).toBe(
      '/assets/landmarks/grit_ventilation_shaft.glb',
    );
    expect(resolveLandmarkGlb(hubLevel, TILESETS.projection_sanctuary)).toBe(
      '/assets/landmarks/biome_hub_projection_frame.glb',
    );
  });

  test('resolveLandmarkPlacement produces a valid walkable tile clear of level.start for Hub I and Zone 1', () => {
    const levels = [
      buildLevel('hub', 7, 0), // projection_sanctuary
      buildLevel('tenement', 1, 0), // corroded_noir (primary landmark)
      buildLevel('tenement', 3, 0), // corroded_noir (secondary grit_ventilation_shaft)
      buildLevel('tenement', 7, 1), // corroded_noir depth 1
    ];

    for (const level of levels) {
      const placement = resolveLandmarkPlacement(level);
      expect(
        placement,
        `Expected valid landmark placement for ${level.theme} seed=${level.seed}`,
      ).not.toBeNull();
      if (!placement) continue;

      expect(Number.isFinite(placement.x)).toBe(true);
      expect(Number.isFinite(placement.z)).toBe(true);
      expect(Number.isFinite(placement.rotY)).toBe(true);

      const hex = worldToHex(placement.x, placement.z);
      expect(hex.col).toBeGreaterThanOrEqual(0);
      expect(hex.col).toBeLessThan(level.w);
      expect(hex.row).toBeGreaterThanOrEqual(0);
      expect(hex.row).toBeLessThan(level.h);
      expect(level.tiles[cellIndex(level, hex.col, hex.row)]).toBe(Tile.FLOOR);

      const startHex = worldToHex(level.start.x, level.start.z);
      expect(hex.col === startHex.col && hex.row === startHex.row).toBe(false);
      expect(Math.hypot(placement.x - level.start.x, placement.z - level.start.z)).toBeGreaterThanOrEqual(
        1.5,
      );
    }
  });
});
