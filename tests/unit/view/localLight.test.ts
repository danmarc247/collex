/** The baked light of the neon: only the two hues of the Zone, stopped by walls, quick to make. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { zoneLights } from '../../../src/game/view/level/harmony/zoneLights';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { bakeLocalLight, type LocalGrid } from '../../../src/game/view/level/lights/localLight';
import { TILESET_IDS } from '../../../src/game/view/level/tilesets';
import { hexToWorld } from '../../../src/sim/core';
import { buildLevel, type Level, Tile } from '../../../src/sim/level';
import { zoneSim } from './litter/zoneSims';

type Rgb = [number, number, number];
const all = (g: LocalGrid, i: number): Rgb => [0, 1, 2].map((c) => g.sh[i * 27 + c] ?? 0) as Rgb;

/** Share of a colour that no mix of the two hues can explain. */
function foreign(c: Rgb, a: THREE.Color, b: THREE.Color): number {
  const v = new THREE.Vector3(...c);
  const [p, q] = [new THREE.Vector3(a.r, a.g, a.b), new THREE.Vector3(b.r, b.g, b.b)];
  const plane = p.clone().cross(q);
  if (plane.length() < 1e-3) return v.clone().cross(p.normalize()).length() / v.length();
  return Math.abs(v.dot(plane.normalize())) / v.length();
}

const isHub = (id: string) => id.startsWith('hub_') || id === 'projection_sanctuary';

describe('local light', () => {
  const zones = TILESET_IDS.map((id) => {
    const level = zoneLights(isHub(id) ? buildLevel('hub', 7, 1) : zoneSim(id).level, ZONE_PALETTES[id]);
    return { id, level, grid: bakeLocalLight(level) };
  });

  // Scenario: No third hue
  test('no Zone gets a third hue, and every Zone gets light', () => {
    for (const { id, grid } of zones) {
      const [a, b] = [new THREE.Color(ZONE_PALETTES[id].light), new THREE.Color(ZONE_PALETTES[id].accent)];
      let lit = 0;
      for (let i = 0; i < grid.w * grid.h; i++) {
        const c = all(grid, i);
        if (Math.max(...c) < 0.005) continue;
        lit++;
        expect(foreign(c, a, b), id).toBeLessThan(0.01);
      }
      expect(lit, id).toBeGreaterThan(10);
    }
  });

  test('the same level gives the same grid, and the largest is made within one frame of 33 ms', () => {
    const times = zones.map(({ level, grid }) => {
      // The quicker of two: other work on the machine is not the cost of the grid.
      const runs = [0, 1].map(() => {
        const t = performance.now();
        const again = bakeLocalLight(level);
        const ms = performance.now() - t;
        expect(again.sh).toEqual(grid.sh);
        return ms;
      });
      return Math.min(...runs);
    });
    console.info(
      `bake ms: median ${times.toSorted((x, y) => x - y)[times.length >> 1]?.toFixed(1)}, longest ${Math.max(...times).toFixed(1)}`,
    );
    expect(Math.max(...times)).toBeLessThan(33);
  });

  test('a wall stops the light', () => {
    const [w, h] = [24, 12];
    const hall = (wall: boolean): LocalGrid => {
      const tiles = new Uint8Array(w * h).fill(Tile.FLOOR);
      if (wall) for (let r = 0; r < h; r++) for (const c of [11, 12]) tiles[r * w + c] = Tile.WALL;
      const at = hexToWorld(9, 6);
      const lamp = { kind: 'tube', x: at.x, y: 2, z: at.z, color: 0xffffff, intensity: 1, radius: 8 };
      return bakeLocalLight({ w, h, tiles, lights: [lamp] } as unknown as Level);
    };
    const behind = (g: LocalGrid) => {
      const p = hexToWorld(15, 6);
      return all(g, Math.floor((p.z / g.worldH) * g.h) * g.w + Math.floor((p.x / g.worldW) * g.w))[0];
    };
    expect(behind(hall(false))).toBeGreaterThan(0.01);
    expect(behind(hall(true))).toBe(0);
  });
});
