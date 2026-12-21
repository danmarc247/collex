import { describe, expect, test } from 'vitest';
import {
  createSector4ProgressState,
  parseSector4ProgressOrDefault,
  SECTOR4_ZONE_IDS,
  sector4Adapter,
} from '../../../src/sim/content/adapters/sector4Adapter';
import {
  createSector5ProgressState,
  parseSector5ProgressOrDefault,
  SECTOR5_ZONE_IDS,
  sector5Adapter,
} from '../../../src/sim/content/adapters/sector5Adapter';
import { createSim, destroySim } from '../../../src/sim/create';
import { HEX_DIRS, worldToHex } from '../../../src/sim/hex';
import { buildLevel, validateLevel } from '../../../src/sim/level';
import { HUB_BLEACH } from '../../../src/sim/level/hubs/hub_bleach';
import { HUB_COLLAPSE } from '../../../src/sim/level/hubs/hub_collapse';
import { LevelSchema, Surface, Tile } from '../../../src/sim/level/schema';
import { PALETTE } from '../../../src/sim/level/tuning';

const REQUIRED_STATIONS = [
  'dubbing',
  'gaffer',
  'gate',
  'merchant',
  'proptable',
  'supervisor',
  'vending',
] as const;

function reachableFromStart(level: ReturnType<typeof buildLevel>): Uint8Array {
  const { w, h, tiles } = level;
  const solid = new Uint8Array(w * h);
  for (const p of level.props) {
    if (!p.solid) continue;
    const { col, row } = worldToHex(p.x, p.z);
    solid[row * w + col] = 1;
  }
  const visited = new Uint8Array(w * h);
  const start = worldToHex(level.start.x, level.start.z);
  const startIdx = start.row * w + start.col;
  visited[startIdx] = 1;
  const queue = [startIdx];
  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head] as number;
    const cx = idx % w;
    const cy = (idx - cx) / w;
    const dirs = HEX_DIRS[cy & 1] as readonly (readonly [number, number])[];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (tiles[n] !== Tile.FLOOR || solid[n] || visited[n]) continue;
      visited[n] = 1;
      queue.push(n);
    }
  }
  return visited;
}

describe('Outpost IV (hub_bleach) and Outpost V (hub_collapse)', () => {
  test('HUB_BLEACH builds a valid, deterministic 56x34 sanctuary with walkable spawn and reachable stations', () => {
    expect(HUB_BLEACH.id).toBe('hub_bleach');
    expect(HUB_BLEACH.sector).toBe(4);

    const a = buildLevel('hub', 7, 3);
    const b = buildLevel('hub', 42, 3);
    expect(a.w).toBe(56);
    expect(a.h).toBe(34);
    expect(a.tiles).toEqual(b.tiles);
    expect(a.stations).toEqual(b.stations);
    expect(a.props).toEqual(b.props);

    expect(LevelSchema.safeParse(a).success).toBe(true);
    expect(validateLevel(a)).toEqual({ ok: true, errors: [] });

    // Walkable spawn
    const startHex = worldToHex(a.start.x, a.start.z);
    expect(a.tiles[startHex.row * a.w + startHex.col]).toBe(Tile.FLOOR);

    // All 7 stations present and reachable on foot
    expect(a.stations.map((s) => s.kind).sort()).toEqual([...REQUIRED_STATIONS]);
    const visited = reachableFromStart(a);
    for (const st of a.stations) {
      const sc = worldToHex(st.x, st.z);
      expect(visited[sc.row * a.w + sc.col], `hub_bleach station ${st.kind} reachable`).toBe(1);
    }

    // Central nave uses linoleum surface and palette-only lights
    expect(a.surface[16 * a.w + 20]).toBe(Surface.LINOLEUM);
    const allowedColors = new Set<number>(HUB_BLEACH.palette.map((c) => PALETTE[c]));
    for (const light of a.lights) {
      expect(allowedColors.has(light.color)).toBe(true);
    }
  });

  test('HUB_COLLAPSE builds a valid, deterministic 48x36 sanctuary with walkable spawn and reachable stations', () => {
    expect(HUB_COLLAPSE.id).toBe('hub_collapse');
    expect(HUB_COLLAPSE.sector).toBe(5);

    const a = buildLevel('hub', 7, 4);
    const b = buildLevel('hub', 99, 4);
    expect(a.w).toBe(48);
    expect(a.h).toBe(36);
    expect(a.tiles).toEqual(b.tiles);
    expect(a.stations).toEqual(b.stations);
    expect(a.props).toEqual(b.props);

    expect(LevelSchema.safeParse(a).success).toBe(true);
    expect(validateLevel(a)).toEqual({ ok: true, errors: [] });

    // Walkable spawn
    const startHex = worldToHex(a.start.x, a.start.z);
    expect(a.tiles[startHex.row * a.w + startHex.col]).toBe(Tile.FLOOR);

    // All 7 stations present and reachable around flooded fissures
    expect(a.stations.map((s) => s.kind).sort()).toEqual([...REQUIRED_STATIONS]);
    const visited = reachableFromStart(a);
    for (const st of a.stations) {
      const sc = worldToHex(st.x, st.z);
      expect(visited[sc.row * a.w + sc.col], `hub_collapse station ${st.kind} reachable`).toBe(1);
    }

    // Emergency crimson lighting present and all lights within palette
    expect(a.lights.some((l) => l.kind === 'emergency' && l.color === PALETTE.crimson)).toBe(true);
    const allowedColors = new Set<number>(HUB_COLLAPSE.palette.map((c) => PALETTE[c]));
    for (const light of a.lights) {
      expect(allowedColors.has(light.color)).toBe(true);
    }
  });
});

describe('sector4Adapter and sector5Adapter', () => {
  test('sector4Adapter parses progress, unlocks Outpost V when all 3 zones clear, and builds HUD summary', () => {
    const initial = createSector4ProgressState();
    expect(initial.canAccessOutpost5).toBe(false);
    expect(initial.unlockedHubs).toEqual([
      'projection_sanctuary',
      'hub_foundry',
      'hub_gallery',
      'hub_bleach',
    ]);
    expect(parseSector4ProgressOrDefault(null)).toEqual(initial);
    expect(parseSector4ProgressOrDefault('corrupt')).toEqual(initial);

    const cleared = parseSector4ProgressOrDefault({
      zones: {
        white_void: { status: 'uncleared', bossDefeated: true, mapEmptied: true },
        schematic_vellum: { status: 'cleared', bossDefeated: false, mapEmptied: false },
        frost_monolith: { status: 'cleared', bossDefeated: true, mapEmptied: true },
      },
      floorCheckpoints: { white_void: 2 },
    });
    expect(cleared.zones.white_void.status).toBe('cleared');
    expect(cleared.zones.schematic_vellum.bossDefeated).toBe(true);
    expect(cleared.canAccessOutpost5).toBe(true);
    expect(cleared.unlockedHubs).toContain('hub_collapse');
    expect(cleared.floorCheckpoints.white_void).toBe(2);

    const sim = createSim({ seed: 7, scene: 'hub', depth: 3 });
    try {
      expect(sector4Adapter.hub.nextSectorGate?.isUnlocked(sim)).toBe(false);
      sector4Adapter.writeToSim?.(sim, cleared);
      expect(sector4Adapter.readFromSim?.(sim)).toEqual(cleared);
      expect(sector4Adapter.hub.nextSectorGate?.isUnlocked(sim)).toBe(true);

      const summary = sector4Adapter.getHudSummary(sim);
      expect(summary.sectorId).toBe('sector4');
      expect(summary.totalZones).toBe(SECTOR4_ZONE_IDS.length);
      expect(summary.clearedZones).toEqual([...SECTOR4_ZONE_IDS]);
      expect(summary.bossDefeatedCount).toBe(3);
      expect(summary.nextGateUnlocked).toBe(true);
    } finally {
      destroySim(sim);
    }
  });

  test('sector5Adapter parses finale boss clearance, supports legacy flag fallback, and builds HUD summary', () => {
    const initial = createSector5ProgressState();
    expect(initial.finaleBossDefeated).toBe(false);
    expect(parseSector5ProgressOrDefault(undefined)).toEqual(initial);
    expect(parseSector5ProgressOrDefault(42)).toEqual(initial);

    const parsed = parseSector5ProgressOrDefault({
      zones: {
        splintered_web: { status: 'cleared', bossDefeated: true, mapEmptied: true },
        wet_room_finale: { status: 'uncleared', bossDefeated: true, mapEmptied: false },
      },
      floorCheckpoints: { astrolabe_abyss: 3 },
    });
    expect(parsed.finaleBossDefeated).toBe(true);
    expect(parsed.zones.wet_room_finale.status).toBe('cleared');
    expect(parsed.floorCheckpoints.astrolabe_abyss).toBe(3);

    const finaleZone = sector5Adapter.zones.find((z) => z.id === 'wet_room_finale');
    expect(finaleZone?.isBossArena).toBe(true);

    const sim = createSim({ seed: 7, scene: 'hub', depth: 4 });
    try {
      // Legacy boolean fallback on a sim without sector5Progress
      const legacySim = { finaleBossDefeated: true } as unknown as typeof sim;
      const legacyRead = sector5Adapter.readFromSim?.(legacySim);
      expect(legacyRead?.finaleBossDefeated).toBe(true);
      expect(legacyRead?.zones.wet_room_finale.status).toBe('cleared');

      sector5Adapter.writeToSim?.(sim, parsed);
      const summary = sector5Adapter.getHudSummary(sim);
      expect(summary.sectorId).toBe('sector5');
      expect(summary.totalZones).toBe(SECTOR5_ZONE_IDS.length);
      expect(summary.clearedZones).toEqual(['splintered_web', 'wet_room_finale']);
      expect(summary.bossDefeatedCount).toBe(2);
      expect(summary.nextGateUnlocked).toBe(true);
    } finally {
      destroySim(sim);
    }
  });
});
