/** Spec ground-litter: what the litter of each Zone adds to a frame, seen from the play camera. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createCameraRig } from '../../../../src/game/camera';
import { ZONE_PALETTES } from '../../../../src/game/view/level/harmony/zonePalettes';
import { createFloorLitter } from '../../../../src/game/view/level/litter';
import { LITTER, type ZoneTileset } from '../../../../src/game/view/level/litter/litterTable.data';
import { TIER } from '../../../../src/game/view/level/tuning';
import { hexToWorld } from '../../../../src/sim/core';
import { destroySim } from '../../../../src/sim/create';
import { Tile } from '../../../../src/sim/level';
import { zoneSim } from './zoneSims';

const frustum = new THREE.Frustum();
const at = new THREE.Matrix4();
/** What the play camera sees with the hero at a place. */
function viewFrom(x: number, z: number): THREE.Frustum {
  const rig = createCameraRig(16 / 9);
  rig.snap(x, z);
  rig.update({ x, z }, null, 1 / 60, 0);
  const { camera } = rig;
  camera.updateMatrixWorld(true);
  at.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(at, camera.coordinateSystem, camera.reversedDepth);
  rig.dispose();
  return frustum;
}

// Scenario: Cost
describe.each(Object.keys(LITTER) as ZoneTileset[])('%s', (id) => {
  test('mid quality adds at most four draw calls and 40,000 triangles, the lowest nothing', () => {
    const sim = zoneSim(id);
    const { level } = sim;
    expect(createFloorLitter(sim, id, ZONE_PALETTES[id], TIER.minimal.looseParts)).toBeNull();
    const view = createFloorLitter(sim, id, ZONE_PALETTES[id], TIER.mid.looseParts);
    if (!view) throw new Error('Missing litter');
    expect(view.meshes.length).toBeLessThanOrEqual(4);
    expect(view.meshes.every((m) => !m.castShadow)).toBe(true);
    let most = 0;
    let seen = 0;
    const cells = level.tiles.flatMap((tile, i) => (tile === Tile.FLOOR ? [i] : []));
    for (let k = 0; k < 40; k++) {
      const cell = cells[Math.floor((k * cells.length) / 40)] as number;
      const { x, z } = hexToWorld(cell % level.w, Math.floor(cell / level.w));
      view.cull(viewFrom(x, z));
      most = Math.max(most, view.triangles);
      if (view.meshes.slice(0, -1).some((m) => m.visible)) seen++;
    }
    expect(most).toBeLessThanOrEqual(40_000);
    // It is not only cheap: almost every place shows some.
    expect(seen).toBeGreaterThan(30);
    view.dispose();
    destroySim(sim);
  });
});

test('higher quality draws more of the same parts', () => {
  const shares = (['minimal', 'low', 'mid', 'high', 'ultra'] as const).map((t) => TIER[t].looseParts);
  expect(shares).toEqual([...shares].sort((a, b) => a - b));
  expect(shares.at(-1)).toBe(1);
  const sim = zoneSim('ferrofluid_forge');
  const drawn = [TIER.mid, TIER.ultra].map((tier) => {
    const view = createFloorLitter(sim, 'ferrofluid_forge', ZONE_PALETTES.ferrofluid_forge, tier.looseParts);
    const triangles = view?.triangles ?? 0;
    view?.dispose();
    return triangles;
  });
  expect(drawn[0]).toBeGreaterThan(0);
  expect(drawn[1]).toBeGreaterThan((drawn[0] ?? 0) * 1.4);
});

test('a still picture writes no buffer', () => {
  const sim = zoneSim('corroded_noir');
  const view = createFloorLitter(sim, 'corroded_noir', ZONE_PALETTES.corroded_noir, 1);
  if (!view) throw new Error('Missing litter');
  const { x, z } = sim.level.start;
  view.cull(viewFrom(x, z));
  const versions = () => view.meshes.map((m) => (m as THREE.InstancedMesh).instanceMatrix?.version);
  const before = versions();
  view.cull(viewFrom(x + 0.02, z));
  expect(versions()).toEqual(before);
  view.dispose();
});
