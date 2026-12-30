import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { SURFACES } from '../../../src/engine/assets/manifest';
import { wallSurfaceFor } from '../../../src/game/view/level';
import { propSpecsFor } from '../../../src/game/view/level/props/tilesetProps';
import {
  resolveLandmarkGlb,
  SECONDARY_LANDMARKS,
} from '../../../src/game/view/level/stations/landmarkAnchor';
import { TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { buildWallChunks, wallHeight } from '../../../src/game/view/level/walls/wallGeometry';
import { HEX_R } from '../../../src/sim/core';
import { type Level, Tile } from '../../../src/sim/level/schema';

const PUBLIC_DIR = resolve(import.meta.dirname, '../../../public');
const PROPS_DIR = join(PUBLIC_DIR, 'assets/props');
const LANDMARKS_DIR = join(PUBLIC_DIR, 'assets/landmarks');

const ACT1_TILESETS: readonly TilesetId[] = [
  'projection_sanctuary',
  'corroded_noir',
  'subdeck_media',
  'cyanotype_vault',
];

const BANNED_TOOL_SUBSTRINGS = [
  'sledgehammer',
  'pipe_wrench',
  'screwdriver',
  'pliers',
  'hatchet',
  'jug_01',
] as const;

function makeMiniLevel(tiles: number[], w: number, h: number, seed = 1, depth = 0): Level {
  return {
    v: 1,
    theme: 'tenement',
    seed,
    depth,
    w,
    h,
    tiles,
    surface: tiles.map((t) => (t === Tile.FLOOR ? 1 : 0)),
    rooms: [],
    links: [],
    props: [],
    lights: [],
    spawns: [],
    stations: [],
    start: { x: 1, z: 1 },
    exit: { x: 2, z: 2 },
  };
}

describe('Sector I tileset overhaul', () => {
  test('corroded_noir uses authentic industrial/brutalist props with zero scaled hand tools', () => {
    const specs = propSpecsFor(TILESETS.corroded_noir);
    expect(specs).toHaveLength(8);
    for (const [kind, modelName, height, tint] of specs) {
      for (const banned of BANNED_TOOL_SUBSTRINGS) {
        expect(modelName, `corroded_noir.${kind} should not use hand tool ${modelName}`).not.toContain(
          banned,
        );
      }
      const glbPath = join(PROPS_DIR, `${modelName}.glb`);
      expect(existsSync(glbPath), `Missing prop GLB ${glbPath}`).toBe(true);
      expect(statSync(glbPath).size, `Empty prop GLB ${glbPath}`).toBeGreaterThan(0);
      expect(height).toBeGreaterThanOrEqual(0.5);
      expect(height).toBeLessThanOrEqual(2.2);
      expect(tint).toBeGreaterThan(0);
    }
  });

  test('all four Sector I tilesets resolve to distinct CC0 scanned concrete wall surfaces on disk', () => {
    const resolved = ACT1_TILESETS.map((id) => ({ id, surfaceId: wallSurfaceFor(TILESETS[id]) }));
    const unique = new Set(resolved.map((r) => r.surfaceId));
    expect(unique.size).toBe(4);

    for (const { id, surfaceId } of resolved) {
      const asset = SURFACES[surfaceId];
      expect(asset, `${id} wall surface ${surfaceId} missing from manifest`).toBeDefined();
      for (const mapKey of ['color', 'normal', 'orm'] as const) {
        const filePath = join(PUBLIC_DIR, asset[mapKey]);
        expect(existsSync(filePath), `${id} wall map ${filePath} missing`).toBe(true);
        expect(statSync(filePath).size, `${id} wall map ${filePath} empty`).toBeGreaterThan(0);
      }
    }
  });

  test('all four Sector I tilesets enforce dark chiaroscuro mode and pure #000000 wall ceilings', () => {
    for (const id of ACT1_TILESETS) {
      const ts = TILESETS[id];
      expect(ts.whiteMode, `${id}.whiteMode`).toBe(false);
      expect(ts.wallTopTint, `${id}.wallTopTint`).toBe(0x000000);
    }
  });

  test('wall geometry caps both Tile.WALL and Tile.VOID at uniform height and populates aExpose', () => {
    // 3x3 grid: VOID border, WALL ring, single FLOOR centre.
    const tiles = [
      Tile.VOID,
      Tile.WALL,
      Tile.VOID,
      Tile.WALL,
      Tile.FLOOR,
      Tile.WALL,
      Tile.VOID,
      Tile.WALL,
      Tile.VOID,
    ];
    const level = makeMiniLevel(tiles, 3, 3);
    const ts = TILESETS.corroded_noir;
    const expectedH = wallHeight(level, 0, 0, ts);
    const geo = buildWallChunks(level, ts)[0]?.geometry;
    expect(geo).toBeDefined();
    if (!geo) return;

    const pos = geo.getAttribute('position');
    const nrm = geo.getAttribute('normal');
    const exp = geo.getAttribute('aExpose');
    expect(exp).toBeDefined();

    let topVerts = 0;
    let sideBottomVerts = 0;
    let sideTopVerts = 0;
    for (let i = 0; i < pos.count; i++) {
      const ny = nrm.getY(i);
      const y = pos.getY(i);
      const ex = exp.getX(i);
      const ey = exp.getY(i);
      if (ny > 0.5) {
        topVerts++;
        expect(y).toBeCloseTo(expectedH, 4);
        expect(ex).toBeCloseTo(1, 4);
      } else {
        // Recessed faces add intermediate vertices along the same metre-wide UV scale.
        expect(ey).toBeGreaterThanOrEqual(0);
        expect(ey).toBeLessThanOrEqual(1);
        const origin = geo.getAttribute('uv').getX(i) / HEX_R - ey;
        expect(origin).toBeCloseTo(Math.round(origin), 5);
        if (y < 0.01) {
          sideBottomVerts++;
          expect(ex).toBeCloseTo(0, 4);
        } else {
          sideTopVerts++;
          expect(y).toBeCloseTo(expectedH, 4);
          expect(ex).toBeCloseTo(1, 4);
        }
      }
    }
    // 8 non-walkable cells (4 WALL + 4 VOID) * 6 cap vertices = 48 top vertices.
    expect(topVerts).toBe(48);
    expect(sideBottomVerts).toBeGreaterThan(0);
    expect(sideTopVerts).toBe(sideBottomVerts);
    geo.dispose();

    // Chunked builder also produces non-empty geometry for mixed levels.
    const chunks = buildWallChunks(level, ts, 2);
    expect(chunks.length).toBeGreaterThan(0);
    for (const c of chunks) c.geometry.dispose();
  });

  test('buildWallChunks returns no chunk when a level has zero non-walkable cells', () => {
    const allFloor = makeMiniLevel([Tile.FLOOR, Tile.FLOOR, Tile.FLOOR, Tile.FLOOR], 2, 2);
    expect(buildWallChunks(allFloor, TILESETS.corroded_noir)).toEqual([]);
  });

  test('Sector I zone secondary landmarks exist on disk and alternate deterministically', () => {
    const expectedSecondary: Record<'corroded_noir' | 'subdeck_media' | 'cyanotype_vault', string> = {
      corroded_noir: '/assets/landmarks/grit_ventilation_shaft.glb',
      subdeck_media: '/assets/landmarks/grit_arch_drain_culvert.glb',
      cyanotype_vault: '/assets/landmarks/grit_concrete_sluice.glb',
    };

    for (const [id, relPath] of Object.entries(expectedSecondary) as [
      'corroded_noir' | 'subdeck_media' | 'cyanotype_vault',
      string,
    ][]) {
      expect(SECONDARY_LANDMARKS[id]).toBe(relPath);
      const fileName = relPath.split('/').pop() ?? '';
      const fullPath = join(LANDMARKS_DIR, fileName);
      expect(existsSync(fullPath), `Missing secondary landmark ${fullPath}`).toBe(true);
      expect(statSync(fullPath).size, `Empty secondary landmark ${fullPath}`).toBeGreaterThan(0);

      const primaryLvl = makeMiniLevel([Tile.FLOOR], 1, 1, 1, 0);
      const secondaryLvl = makeMiniLevel([Tile.FLOOR], 1, 1, 3, 0);
      const primaryGlb = resolveLandmarkGlb(primaryLvl, TILESETS[id]);
      const secondaryGlb = resolveLandmarkGlb(secondaryLvl, TILESETS[id]);
      expect(primaryGlb).not.toBe(secondaryGlb);
      expect(secondaryGlb).toBe(relPath);
    }
  });

  test('wallMaterial.ts and floorMaterial.ts contain zero inverted smoothstep(a, b, x) calls (WGSL/GLSL ES 3.0 safe)', () => {
    const shaderFiles = [
      resolve(import.meta.dirname, '../../../src/game/view/level/walls/wallMaterial.ts'),
      resolve(import.meta.dirname, '../../../src/game/view/level/floor/floorMaterial.ts'),
    ];
    const re = /smoothstep\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,/g;
    const violations: string[] = [];
    for (const file of shaderFiles) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(re)) {
        const edge0 = Number(m[1]);
        const edge1 = Number(m[2]);
        if (edge0 >= edge1) violations.push(`${file}: smoothstep(${m[1]}, ${m[2]}, ...)`);
      }
    }
    expect(violations).toEqual([]);
  });
});
