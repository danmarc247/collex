/** The baked weapons (openspec/changes/asset-renewal, tasks 2.2). */
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { arsenalKeys, castArsenal } from '../../../src/game/view/actors/arsenal/arsenal';
import { IMPOSSIBLE_LOOK } from '../../../src/game/view/actors/arsenal/impossible/material';
import { arsenalFiles } from '../../../src/game/view/actors/arsenal/maps';
import {
  ARSENAL_LOOK,
  createArsenalMaterial,
  createEnemyArsenalMaterial,
} from '../../../src/game/view/actors/arsenal/material';
import { enemySeamOf } from '../../../src/game/view/actors/arsenal/seam';
import { PLAYER_WEAPONS, WEAPON_GRIP, WeaponLibrary } from '../../../src/game/view/actors/weapons';
import { WEAPON_CLASSES, type WeaponClass } from '../../../src/sim/items';

/** Reach of every weapon in millimetres, from the palm: x, y and z. Swings, muzzles and trails count on it. */
const REACH: Record<WeaponClass, readonly [number, number, number, number, number, number]> = {
  halberd: [-106, 143, -320, 1308, -113, 113],
  baton: [-70, 70, -122, 651, -48, 48],
  shotgun: [-356, 704, -95, 138, -93, 93],
  rifle: [-356, 1050, -97, 248, -68, 68],
  proptool: [-152, 159, -122, 1092, -151, 151],
};
const LONG: Record<WeaponClass, 0 | 1> = { halberd: 1, baton: 1, shotgun: 0, rifle: 0, proptool: 1 };

describe('A weapon keeps its grip, its reach and its cost', () => {
  test.each(WEAPON_CLASSES)('%s', (key) => {
    const g = castArsenal(key);
    const triangles = (g.index?.count ?? 0) / 3;
    expect(triangles).toBeGreaterThan(1500);
    expect(triangles).toBeLessThanOrEqual(2950);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox as THREE.Box3;
    const box = [min.x, max.x, min.y, max.y, min.z, max.z].map((n) => n * 1000);
    const along = LONG[key] * 2;
    // Along the weapon to a centimetre, across it never much wider than before.
    expect(Math.abs((box[along] as number) - (REACH[key][along] as number))).toBeLessThan(10);
    expect(Math.abs((box[along + 1] as number) - (REACH[key][along + 1] as number))).toBeLessThan(10);
    box.forEach((n, i) => {
      expect(Math.abs(n), `side ${i}`).toBeLessThan(Math.abs(REACH[key][i] as number) + 10);
    });
    g.dispose();
  });

  test.each(WEAPON_CLASSES)('%s has a handle where the hands are', (key) => {
    const g = castArsenal(key);
    const at = g.getAttribute('position');
    const near = (x: number, y: number) => {
      let least = Number.POSITIVE_INFINITY;
      for (let i = 0; i < at.count; i++)
        least = Math.min(least, Math.hypot(at.getX(i) - x, at.getY(i) - y, at.getZ(i)));
      return least;
    };
    expect(near(0, 0)).toBeLessThan(0.1);
    const grip = WEAPON_GRIP[key];
    if (grip) expect(near(grip.axis[0] * grip.dist, grip.axis[1] * grip.dist)).toBeLessThan(0.12);
    g.dispose();
  });
});

/** Reach of what enemies carry in millimetres: along the weapon, and the widest side across it. */
const CARRIED = {
  rebar: [-90, 909, 54],
  shiv: [-74, 454, 71],
  maul: [-162, 1063, 207],
  canister: [-39, 248, 96],
  mast: [-380, 1766, 276],
} as const;

test.each(Object.entries(CARRIED))(
  '%s of an enemy keeps its reach and stays cheap',
  (key, [from, to, wide]) => {
    const g = castArsenal(key);
    expect((g.index?.count ?? 0) / 3).toBeLessThanOrEqual(950);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox as THREE.Box3;
    expect(Math.abs(min.y * 1000 - from)).toBeLessThan(12);
    expect(Math.abs(max.y * 1000 - to)).toBeLessThan(12);
    expect(Math.max(-min.x, max.x, -min.z, max.z) * 1000).toBeLessThan(wide + 12);
    expect(Math.max(...g.getAttribute('glow').array)).toBeGreaterThan(0);
    g.dispose();
  },
);

/** Reach of the support machines in millimetres, feet at 0: up to where they stand, how wide, how far to the front. */
const MACHINES = {
  carrier: [1512, 749, 150],
  turret: [1536, 629, 1395],
  repairer: [2846, 482, -46],
  caller: [2640, 412, -150],
} as const;

test.each(Object.entries(MACHINES))(
  'The machine of the %s keeps its outline and stays cheap',
  (role, [up, wide, front]) => {
    const g = castArsenal(`support-${role}`);
    expect((g.index?.count ?? 0) / 3).toBeLessThanOrEqual(1200);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox as THREE.Box3;
    expect(Math.abs(max.y * 1000 - up)).toBeLessThan(70);
    expect(Math.abs(Math.max(-min.x, max.x) * 1000 - wide)).toBeLessThan(70);
    expect(max.z * 1000 - front).toBeLessThan(70);
    expect(Math.max(...g.getAttribute('glow').array)).toBeGreaterThan(0);
    g.dispose();
  },
);

test.each(['scrip', 'stim', 'tape', 'redaction', 'item'])(
  '%s on the floor has a lit part for its colour',
  (kind) => {
    const g = castArsenal(`drop_${kind}`);
    expect((g.index?.count ?? 0) / 3).toBeLessThanOrEqual(420);
    expect(Math.max(...g.getAttribute('glow').array)).toBeGreaterThan(0);
    g.computeBoundingSphere();
    expect(g.boundingSphere?.radius).toBeLessThan(0.3);
    g.dispose();
  },
);

test("Seams of enemy weapons follow the bodies of the Sector and shine less than the hero's weapon", () => {
  expect(enemySeamOf('corroded_noir')).toBe(0xa84656);
  expect(enemySeamOf('white_void')).toBe(enemySeamOf('schematic_vellum'));
  expect(enemySeamOf('white_void')).not.toBe(enemySeamOf('corroded_noir'));
  expect(ARSENAL_LOOK.seam).toBeLessThan(ARSENAL_LOOK.lamp);
  // Legendary and Artifact weapons shine stronger than normal ones.
  expect(ARSENAL_LOOK.lamp).toBeLessThan(IMPOSSIBLE_LOOK.lamp);
});

describe('All weapons share one sheet of maps', () => {
  test('every corner lies on the sheet, and no two weapons on the same part of it', () => {
    const tiles = new Set<string>();
    for (const key of WEAPON_CLASSES) {
      const g = castArsenal(key);
      const uv = g.getAttribute('uv');
      const box = new THREE.Box2();
      for (let i = 0; i < uv.count; i++) box.expandByPoint(new THREE.Vector2(uv.getX(i), uv.getY(i)));
      expect(box.min.x).toBeGreaterThanOrEqual(0);
      expect(box.max.y).toBeLessThanOrEqual(1);
      const middle = box.getCenter(new THREE.Vector2());
      const tile = `${Math.floor(middle.x * 4)} ${Math.floor(middle.y * 2)}`;
      expect(box.getSize(new THREE.Vector2()).x, key).toBeLessThanOrEqual(1 / 4 + 1e-4);
      expect(tiles.has(tile), key).toBe(false);
      tiles.add(tile);
      g.dispose();
    }
  });

  test('the files exist, and small tiers load a quarter of the picture', () => {
    const size = (files: readonly string[]) =>
      files.reduce((sum, file) => {
        const path = resolve(import.meta.dirname, '../../../public', file);
        expect(existsSync(path), file).toBe(true);
        return sum + statSync(path).size;
      }, 0);
    expect(size(arsenalFiles('ultra'))).toBeLessThan(600_000);
    expect(size(arsenalFiles('mid'))).toBeLessThan(250_000);
    expect(arsenalFiles('minimal')).toEqual(arsenalFiles('mid'));
  });

  test('a weapon in the hand is one mesh with the shared material', () => {
    const baked = createArsenalMaterial();
    const carried = createEnemyArsenalMaterial();
    const weapons = new WeaponLibrary(carried, baked);
    const hand = new THREE.Group();
    for (const key of WEAPON_CLASSES) expect(weapons.attach(key, hand)?.material, key).toBe(baked);
    expect(weapons.attach('enemy:enforcer', hand)?.material).toBe(carried);
    weapons.dispose();
  });
});

test('Lamps and body are two halves of the same model', () => {
  for (const key of WEAPON_CLASSES) {
    const [all, body, light] = [castArsenal(key), castArsenal(key, false), castArsenal(key, true)];
    expect((body.index?.count ?? 0) + (light.index?.count ?? 0)).toBe(all.index?.count);
    expect(light.index?.count).toBeGreaterThan(0);
    expect(Math.min(...light.getAttribute('glow').array)).toBeGreaterThan(0);
    expect(Math.max(...body.getAttribute('glow').array)).toBe(0);
  }
  expect(Object.keys(PLAYER_WEAPONS).every((key) => arsenalKeys().includes(key))).toBe(true);
  expect(() => castArsenal('none')).toThrow('Missing weapon');
});
