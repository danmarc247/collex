import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { layerGains } from '../../../src/engine/audio/layers';
import { AIR_LAYERS } from '../../../src/engine/audio/weatherAmbience';
import { QUALITY } from '../../../src/engine/quality';
import { steamCells } from '../../../src/game/view/level/air/steam';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { serviceSites } from '../../../src/game/view/level/serviceDrops';
import type { TilesetId } from '../../../src/game/view/level/tilesets';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { facesCamera, faultPlaces, turnsOf } from '../../../src/game/view/level/weather/faultPlaces';
import { dischargeAt, FAULTS } from '../../../src/game/view/level/weather/faults';
import { createZoneWeather, steamPlan } from '../../../src/game/view/level/weather/zoneWeather';
import { ZONE_WEATHER } from '../../../src/shared/zoneWeather.data';
import { buildLevel } from '../../../src/sim/level';

const ids = Object.keys(ZONE_WEATHER) as TilesetId[];
const places = [
  { x: 1, z: 1, yaw: 0, height: 1.5, turn: 0 },
  { x: 6, z: 3, yaw: 1, height: 2, turn: 1 },
  { x: 12, z: 9, yaw: 2, height: 1, turn: 2 },
];
const mix = (zone: string) => ({ zones: { [zone]: 1 }, combat: 0, compliance: 0, friction: 0, menu: false });

describe('air of the Zones', () => {
  test('Each Zone has its own air: every Zone is in the table, and white halls stay empty', () => {
    expect(ids.sort()).toEqual(Object.keys(ZONE_PALETTES).sort());
    for (const id of ['white_void', 'schematic_vellum', 'hub_bleach'] as const)
      expect(ZONE_WEATHER[id]).toBe('still');
    for (const kind of ['rain', 'steam', 'sparks', 'arcs'])
      expect(Object.values(ZONE_WEATHER).filter((k) => k === kind).length, kind).toBeGreaterThan(2);
  });

  test('Rain only where it belongs: a Zone draws rain or its alternative, never both', () => {
    const level = buildLevel('foundry', 7, 1);
    const mask = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    for (const id of ids) {
      const { weather, steam } = createZoneWeather(
        id,
        level,
        mask,
        createLevelUniforms(),
        QUALITY.high,
        places,
      );
      const names = weather.map((w) => w.mesh.name);
      const kind = ZONE_WEATHER[id];
      expect(names, id).toEqual(
        kind === 'rain' ? ['rain', 'splashes'] : kind === 'arcs' || kind === 'sparks' ? [kind] : [],
      );
      if (kind === 'steam') expect(steam.mesh, id).not.toBeNull();
      if (kind === 'still') expect(steam.mesh, id).toBeNull();
      // Lighter than the rain it stands in for.
      for (const w of weather)
        if (w.mesh.name !== 'rain' && w.mesh.name !== 'splashes')
          expect((w.mesh.geometry.index?.count ?? 0) / 3).toBeLessThan(QUALITY.high.rainStreaks * 2);
      for (const w of weather) w.dispose();
      steam.dispose();
    }
    const minimal = createZoneWeather(
      'subdeck_media',
      level,
      mask,
      createLevelUniforms(),
      QUALITY.minimal,
      places,
    );
    expect(minimal.weather).toEqual([]);
  });

  test('a steam Zone steams more than the others', () => {
    expect(steamPlan('steam', 6, places)).toEqual({ vents: 12, outlets: places });
    expect(steamPlan('arcs', 6, places).outlets).toHaveLength(1);
  });

  test('Discharges never flicker: any second holds at most two, one place at a time', () => {
    for (const n of [1, 6, 14]) {
      const rises: number[] = [];
      let before = 0;
      for (let i = 1; i <= 60 * 60; i++) {
        const { turn, level } = dischargeAt(i / 60, n);
        expect(turn).toBeLessThan(n);
        expect(level).toBeLessThanOrEqual(1);
        if (level > 0.05 && before <= 0.05) rises.push(i / 60);
        before = level;
      }
      expect(rises.length).toBeGreaterThan(60);
      for (const t of rises) expect(rises.filter((r) => r >= t && r < t + 1).length).toBeLessThanOrEqual(2);
    }
    expect(FAULTS.rise + FAULTS.decay).toBeLessThan(FAULTS.slot);
  });

  test('spark and steam sources line up with the stripped lead and split return on mirrored fittings', () => {
    const level = buildLevel('tenement', 12, 0);
    for (const variant of [0, 1]) {
      const [spot] = faultPlaces([], [{ x: 4, z: 6, yaw: 0, variant }]);
      const hand = variant ? 1 : -1;
      expect(spot).toMatchObject({ x: 4 - 0.035 * hand, z: 6.061, height: 0.886 });
      const [vent] = steamCells(level, 1, spot?.pipe ? [spot.pipe] : []);
      expect(vent).toMatchObject({ x: 4 + 0.118 * hand, z: 6.056, height: variant ? 0.787 : 0.625 });
    }
  });

  test('Faults are where the player can see them, and no screen shows two at once', () => {
    for (const theme of ['foundry', 'tenement', 'stacks'] as const)
      for (const seed of [3, 7, 11]) {
        const level = buildLevel(theme, seed, 1);
        const faults = faultPlaces(level.lights, serviceSites(level));
        expect(faults.length, `${theme} ${seed}`).toBeGreaterThan(5);
        for (const [i, a] of faults.entries()) {
          expect(facesCamera(a.yaw)).toBe(true);
          for (const b of faults.slice(i + 1))
            if (Math.hypot(a.x - b.x, a.z - b.z) < FAULTS.reach) expect(a.turn).not.toBe(b.turn);
        }
        // A place in view discharges often enough to be noticed.
        expect(turnsOf(faults) * FAULTS.slot, `${theme} ${seed}`).toBeLessThan(20);
      }
  });

  test('The ear agrees with the eye: rain is heard exactly where it falls', () => {
    for (const id of ids) {
      const g = layerGains(mix('street'), 1, 'street', id);
      expect((g.rain_far ?? 0) > 0, id).toBe(ZONE_WEATHER[id] === 'rain');
      for (const l of AIR_LAYERS)
        expect((g[l.id] ?? 0) > 0, `${id} ${l.id}`).toBe(l.tags.includes(ZONE_WEATHER[id]));
    }
  });
});
