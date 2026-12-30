import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { FINISH, finishesOf } from '../../../src/game/view/ink/finishes';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { footRoots, wallGrowth } from '../../../src/game/view/level/roots/growth';
import { CLEAR, type Disc, growthSites, isOpen } from '../../../src/game/view/level/roots/sites';
import { serviceSites } from '../../../src/game/view/level/serviceDrops';
import { resolveLandmarkPlacement } from '../../../src/game/view/level/stations/landmarkAnchor';
import { buildLevel } from '../../../src/sim/level';

const palette = ZONE_PALETTES.corroded_noir;
const body = () => new THREE.BoxGeometry(0.9, 3.2, 0.9).translate(0, 1.6, 0).toNonIndexed();
const levels = [
  ...[1, 2, 3, 4].map((seed) => buildLevel('foundry', seed, 1)),
  ...[1, 2, 3, 4].map((depth) => buildLevel('hub', 7, depth)),
];
const keep = (level: (typeof levels)[number]): Disc[] => [
  { ...level.exit, radius: 1.4 },
  ...level.stations.map(({ x, z }) => ({ x, z, radius: 0.7 })),
];
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('what grows into the walls', () => {
  it('stands on wall faces, turned to the floor, and keeps clear of what matters', () => {
    for (const level of levels) {
      const discs = keep(level);
      const faces = growthSites(level, serviceSites(level), resolveLandmarkPlacement(level), discs);
      expect(faces.length).toBeGreaterThan(2);
      expect(faces.length).toBeLessThanOrEqual(16);
      for (const f of faces) {
        const [out, back] = [0.2, -0.2].map((d) =>
          isOpen(level, f.x + Math.sin(f.yaw) * d, f.z + Math.cos(f.yaw) * d),
        );
        expect([out, back]).toEqual([true, false]);
        for (const d of discs) expect(far(d, f)).toBeGreaterThanOrEqual(d.radius + CLEAR);
      }
      expect(growthSites(level, serviceSites(level), null, discs).length).toBeLessThanOrEqual(faces.length);
    }
  });

  it('hugs the wall, fits on one face, and has polished ribs on matt hoses', () => {
    const g = wallGrowth(palette);
    g.computeBoundingBox();
    const box = g.boundingBox as THREE.Box3;
    expect(box.max.z).toBeLessThan(0.45);
    expect(box.max.x - box.min.x).toBeLessThan(0.72);
    expect(box.max.y).toBeLessThan(3);
    const { polished, matt } = finishesOf(g, { name: 'aPbr' });
    expect(polished).toBeGreaterThan(FINISH.least);
    expect(polished).toBeLessThan(FINISH.most);
    expect(matt).toBeGreaterThan(0.3);
    expect(g.getAttribute('position').count / 3).toBeLessThan(2600);
  });
});

describe('hoses at the foot of a landmark', () => {
  const place = { x: 10, z: 10, rotY: 0.7 };
  const grow = (open = () => true, discs: Disc[] = []) => footRoots(7, place, body(), palette, open, discs);

  it('dive into the floor close by and stay flat: no step and no wall', () => {
    const at = grow()?.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const away = Math.hypot(at.getX(i), at.getZ(i));
      expect(away).toBeLessThan(1.8);
      // The body reaches 0.64 m at its corners.
      if (away > 1.05) expect(at.getY(i)).toBeLessThan(0.35);
      expect(at.getY(i)).toBeGreaterThanOrEqual(0);
    }
    expect(at.count / 3).toBeLessThan(2500);
  });

  it('are the same for the same level, and absent where a wall or a drop is in the way', () => {
    expect(grow()?.getAttribute('position').array).toEqual(grow()?.getAttribute('position').array);
    expect(grow(() => false)).toBeNull();
    expect(grow(() => true, [{ ...place, radius: 1 }])).toBeNull();
  });
});
