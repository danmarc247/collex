import { MeshStandardMaterial } from 'three/webgpu';
import { expect, test } from 'vitest';
import { contactLean } from '../../../src/game/view/actors/contactLean';
import { mountFittings, serviceSites } from '../../../src/game/view/level/serviceDrops';
import { createLevelUniforms, syncUniforms } from '../../../src/game/view/level/uniforms';
import { buildLevel, buildPrologueCorridorLevel, buildWetRoomFinale } from '../../../src/sim/level';

test('seeded edge fittings cover the campaign and hubs without editing a tile, prop or station', () => {
  for (const level of [
    buildPrologueCorridorLevel(),
    buildWetRoomFinale(7),
    ...Array.from({ length: 5 }, (_, i) => buildLevel('hub', 7, i)),
    buildLevel('stacks', 7, 0),
    buildLevel('tenement', 7, 0),
    buildLevel('foundry', 7, 0),
  ]) {
    const before = JSON.stringify(level);
    const sites = serviceSites(level);
    expect(sites.length, level.theme).toBeGreaterThan(0);
    expect(serviceSites(level)).toEqual(sites);
    expect(JSON.stringify(level)).toBe(before);
    expect(sites.length).toBeLessThanOrEqual(14);
    for (const [i, s] of sites.entries()) {
      for (const q of sites.slice(0, i)) expect(Math.hypot(s.x - q.x, s.z - q.z)).toBeGreaterThan(3.2);
      for (const q of [level.start, level.exit, ...level.stations, ...level.props])
        expect(Math.hypot(s.x - q.x, s.z - q.z)).toBeGreaterThan(0.8);
    }
  }
});
test('two batches maximum for the full edge, with intact emitting and unlit surfaces', () => {
  const material = new MeshStandardMaterial();
  const sites = serviceSites(buildLevel('tenement', 12, 0));
  const meshes = mountFittings(sites, material);
  expect(meshes).toHaveLength(2);
  expect(meshes.reduce((count, m) => count + m.count, 0)).toBe(sites.length);
  for (const mesh of meshes) {
    const surf = mesh.geometry.getAttribute('aSurf');
    const flags = Array.from({ length: surf.count }, (_, i) => surf.getW(i));
    expect(new Set(flags)).toEqual(new Set([0, 7]));
    mesh.dispose();
    mesh.geometry.dispose();
  }
  material.dispose();
});
test('light and vapour clocks hold with both comfort settings', () => {
  const u = createLevelUniforms();
  for (const tick of [22, 89])
    syncUniforms(
      u,
      { tick, alpha: 1, time: tick / 60, dt: 1 / 60, focus: { x: 0, z: 0 }, azimuth: 0 },
      true,
      false,
      true,
    );
  expect(u.airTime.value).toBe(0);
  expect(u.lightTime.value).toBe(0);
});
test('side impacts lean away in local space and settle without moving the body', () => {
  const pose = { x: 0, z: 0 };
  contactLean(pose, 1, 0, 0, 0.2);
  expect(pose.z).toBeCloseTo(-0.2);
  expect(pose.x).toBe(0);
  contactLean(pose, 1, 0, Math.PI / 2, 0.2);
  expect(pose.x).toBeCloseTo(0.2);
  expect(pose.z).toBeCloseTo(0);
  contactLean(pose, 0, -1, 0, 0);
  expect(Math.hypot(pose.x, pose.z)).toBe(0);
});
