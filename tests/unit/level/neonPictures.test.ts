/** Spec ink-and-gloss, "Abstract neon pictures": the table, and where the pictures hang in all 16 Zones. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { QUALITY, type TierName } from '../../../src/engine/quality';
import { setInkTier } from '../../../src/game/view/ink/look';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { keepClear } from '../../../src/game/view/level/litter/keepClear';
import { LITTER, type ZoneTileset } from '../../../src/game/view/level/litter/litterTable.data';
import { createNeonPictures } from '../../../src/game/view/level/pictures';
import { MOTIFS } from '../../../src/game/view/level/pictures/motifs';
import { gateSign, PLACES, placeScreens } from '../../../src/game/view/level/pictures/places';
import { PICTURES, pictureHues, pictureRow } from '../../../src/game/view/level/pictures/table.data';
import { serviceSites } from '../../../src/game/view/level/serviceDrops';
import { TILESET_IDS, TILESET_META } from '../../../src/game/view/level/tilesets';
import { screenReel } from '../../../src/game/view/level/transmissions';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { worldToHex } from '../../../src/sim/core';
import { destroySim } from '../../../src/sim/create';
import { type Level, Tile } from '../../../src/sim/level';
import { zoneSim } from '../view/litter/zoneSims';

/** What the pictures need of a view on this quality level. */
const at = (tier: TierName, camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 120)) => ({
  camera,
  quality: QUALITY[tier],
});
/** Where the floor is; no test here draws with it. */
const mask = new THREE.DataTexture(new Uint8Array(4), 1, 1);
const zones = Object.keys(LITTER) as ZoneTileset[];
const open = (level: Level, x: number, z: number) => {
  const { col, row } = worldToHex(x, z);
  return level.tiles[row * level.w + col] === Tile.FLOOR;
};

describe('the motif table', () => {
  // Scenario: One motif per Zone
  test('every Zone has one motif, and no two Zones share one', () => {
    expect(Object.keys(PICTURES).sort()).toEqual([...zones].sort());
    const motifs = zones.map((id) => pictureRow(id)?.motif);
    expect(new Set(motifs).size).toBe(zones.length);
    // No motif without a Zone, and none of them drawn by the function of another.
    expect(Object.keys(MOTIFS).sort()).toEqual([...motifs].sort());
    expect(new Set(Object.values(MOTIFS)).size).toBe(zones.length);
  });

  test('its hues are the two neon hues of the Zone', () => {
    for (const id of zones) {
      const { light, accent } = ZONE_PALETTES[id];
      expect(new Set(pictureHues(id)), id).toEqual(new Set([light, accent]));
    }
    // A colour of its own could only enter as a number.
    const table = readFileSync('src/game/view/level/pictures/table.data.ts', 'utf8');
    expect(table).not.toMatch(/0x[0-9a-f]{6}/i);
    expect(readFileSync('src/game/view/level/pictures/surface.ts', 'utf8')).not.toMatch(/0x[0-9a-f]{6}/i);
  });

  test('nothing in a picture comes back sooner than after eight seconds', () => {
    for (const id of zones) {
      const row = pictureRow(id);
      if (!row) throw new Error(id);
      expect(row.beats, id).toBeGreaterThanOrEqual(1);
      expect(row.cycle / row.beats, id).toBeGreaterThanOrEqual(8);
      expect(row.still, id).toBeGreaterThanOrEqual(0);
      expect(row.still, id).toBeLessThan(1);
    }
  });

  test('outposts keep their film, Zones have the picture instead of one', () => {
    for (const id of TILESET_IDS) {
      const hub = !(zones as string[]).includes(id);
      expect(pictureRow(id) === null, id).toBe(hub);
      expect(screenReel(id) !== null, id).toBe(hub);
    }
  });
});

describe.each(zones)('places in %s', (id) => {
  const sim = zoneSim(id);
  const { level } = sim;
  const keep = keepClear(sim);
  const sites = serviceSites(level);
  const screens = placeScreens(level, keep, sites);
  destroySim(sim);

  test('screens hang on walls, in reach of the resting camera, and apart from each other', () => {
    expect(screens.length).toBeGreaterThan(id === 'wet_room_finale' ? 0 : 3);
    expect(screens.length).toBeLessThanOrEqual(PLACES.most);
    for (const s of screens) {
      const out = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
      // The camera stands in the south-east.
      expect(out.x + out.z).toBeGreaterThan(0.9);
      for (const at of [-0.45, 0, 0.45]) {
        const x = s.x + out.z * at * PLACES.width;
        const z = s.z - out.x * at * PLACES.width;
        expect(open(level, x + out.x * 0.9, z + out.z * 0.9), 'floor in front').toBe(true);
        expect(open(level, x - out.x * 1, z - out.z * 1), 'wall behind').toBe(false);
      }
      for (const o of screens)
        if (o !== s) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThanOrEqual(PLACES.apart);
    }
  });

  test('they stay clear of gates, stations, loot, hazards, props and wall fittings', () => {
    for (const s of screens) {
      for (const d of keep) expect(Math.hypot(d.x - s.x, d.z - s.z)).toBeGreaterThan(d.radius + 1);
      for (const p of [...level.props, ...sites])
        expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeGreaterThan(PLACES.width / 2);
    }
  });

  test('the same level gives the same places', () => {
    expect(placeScreens(level, keep, sites)).toEqual(screens);
  });

  test('the gate carries one, above every head', () => {
    const sign = gateSign(level);
    if (id === 'wet_room_finale' && !sign) return;
    if (!sign) throw new Error('no gate');
    expect(sign.y - sign.height / 2).toBeGreaterThan(2.2);
    expect(Math.hypot(sign.x - level.exit.x, sign.z - level.exit.z)).toBeLessThan(1.7);
    expect(Math.sin(sign.yaw) + Math.cos(sign.yaw)).toBeGreaterThan(0.9);
  });
});

test('three drawings for all screens and two for the gate, which take it along; nothing in an outpost', () => {
  setInkTier('ultra');
  for (const id of zones) {
    const sim = zoneSim(id);
    const part = createNeonPictures(at('mid'), sim, createLevelUniforms(), id, mask);
    expect(part.length, id).toBe(1);
    const all = part[0]?.mesh as THREE.Object3D;
    const gate = all.getObjectByName('neon-pictures-gate') as THREE.Object3D;
    const meshes = all.children.filter((o) => o !== gate);
    expect(meshes.length, id).toBeLessThanOrEqual(3);
    expect(gate.children.length, id).toBe(2);
    const signBounds = new THREE.Box3().setFromObject(gate);
    expect(signBounds.min.y, id).toBeCloseTo(0.04, 2);
    let triangles = 0;
    all.traverse((o) => {
      if (o instanceof THREE.Mesh)
        triangles += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3;
    });
    expect(triangles, id).toBeGreaterThan(100);
    expect(triangles, id).toBeLessThan(20_000);
    // The gate moves to the last fight of a floor.
    Object.assign(sim.level.exit, { x: sim.level.exit.x + 5, z: sim.level.exit.z - 3 });
    part[0]?.update(new Float32Array());
    const moved = gate.children[0]?.matrixWorld.elements ?? [];
    expect([moved[12], moved[14]], id).toEqual([expect.closeTo(5, 5), expect.closeTo(-3, 5)]);
    // Nothing glows on a white floor.
    if (TILESET_META[id].whiteMode) expect(meshes.map((m) => m.name)).not.toContain('neon-pictures-light');
    part[0]?.dispose();
    // The two lowest quality levels have none.
    for (const tier of ['minimal', 'low'] as const)
      expect(createNeonPictures(at(tier), sim, createLevelUniforms(), id, mask)).toEqual([]);
    destroySim(sim);
  }
  const hub = zoneSim('corroded_noir');
  expect(createNeonPictures(at('mid'), hub, createLevelUniforms(), 'hub_gallery', mask)).toEqual([]);
  destroySim(hub);
}, 60_000);

test('only the housings in sight cost triangles, and none in sight costs no drawing', () => {
  setInkTier('ultra');
  const sim = zoneSim('corroded_noir');
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 60);
  const [part] = createNeonPictures(at('ultra', camera), sim, createLevelUniforms(), 'corroded_noir', mask);
  const housing = part?.mesh?.getObjectByName('neon-pictures-housing') as THREE.Mesh;
  const whole = housing.geometry.index?.count ?? 0;
  const screens = placeScreens(sim.level, keepClear(sim), serviceSites(sim.level));
  const look = (x: number, y: number, z: number, up: number) => {
    camera.position.set(x, y, z);
    camera.lookAt(x, y + up, z - 0.01);
    camera.updateMatrixWorld(true);
    part?.update(new Float32Array());
  };
  const { x, z } = screens[0] ?? { x: 0, z: 0 };
  look(x, 12, z, -1);
  expect(housing.visible).toBe(true);
  const near = housing.geometry.drawRange.count;
  expect(near).toBeGreaterThan(0);
  // Screens hang 11 m apart: a camera 12 m above one sees a few of them at most.
  expect(near).toBeLessThanOrEqual((whole / screens.length) * 3);
  look(x, 12, z, 1);
  expect(housing.visible).toBe(false);
  look(x, 12, z, -1);
  expect(housing.geometry.drawRange.count).toBe(near);
  part?.dispose();
  destroySim(sim);
});
