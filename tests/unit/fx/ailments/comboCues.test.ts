import { expect, test, vi } from 'vitest';
import { ComboCues } from '../../../../src/game/view/fx/ailments/comboCues';
import { DecalBatch } from '../../../../src/game/view/fx/decals';
import { FlashLights } from '../../../../src/game/view/fx/lights';
import { Particles } from '../../../../src/game/view/fx/particles';
import { CosmeticRng } from '../../../../src/game/view/fx/shared';
import { Trails } from '../../../../src/game/view/fx/trails';
import { COMBO_DETONATION_DEFS, COMBO_DETONATION_IDS } from '../../../../src/sim/systems/ailmentCombos';

function stage() {
  const trails = new Trails();
  const particles = new Particles(2000, new CosmeticRng(1));
  const cues = new ComboCues(trails, particles, new FlashLights(1));
  /** Widest reach of each ring in metres, over its whole life. */
  const reach = (from: number) => {
    const batch = new DecalBatch(64, true, 'test');
    const found: number[] = [];
    batch.push = (d) => void found.push(d.sx * d.fill);
    trails.update(from, batch);
    batch.dispose();
    return found;
  };
  return { trails, particles, cues, reach };
}

test.each(COMBO_DETONATION_IDS)('%s draws one ring that ends at the radius of its damage', (combo) => {
  for (const calm of [false, true]) {
    const { cues, particles, reach } = stage();
    const radius = COMBO_DETONATION_DEFS[combo].aoeRadius;
    cues.show({ combo, x: 1, z: 2, radius }, 1, 0, calm);
    const late = Array.from({ length: 60 }, (_, i) => reach(i / 60)).flat();
    expect(Math.max(...late)).toBeGreaterThan(radius * 0.95);
    expect(Math.max(...late)).toBeLessThanOrEqual(radius);
    if (calm) expect(new Set(late).size).toBe(1);
    expect(particles.alive).toBeGreaterThan(0);
  }
});

test('the combos have five different rings', () => {
  const { cues, trails } = stage();
  const shock = vi.spyOn(trails, 'shock');
  for (const combo of COMBO_DETONATION_IDS) cues.show({ combo, x: 0, z: 0, radius: 3 }, 1, 0, false);
  expect(new Set(shock.mock.calls.map((c) => c[0])).size).toBe(5);
});

test('12 combos in one step draw 12 rings, and 3 of them throw particles', () => {
  const { cues, trails, particles } = stage();
  const alive: number[] = [];
  for (let i = 0; i < 12; i++) {
    cues.show({ combo: 'overload', x: i, z: 0, radius: 4.5 }, 1, 0, false);
    alive.push(particles.alive);
  }
  expect(trails.count).toBe(12);
  expect(alive[2]).toBeGreaterThan(alive[1] ?? 0);
  expect(alive.at(-1)).toBe(alive[2]);
  cues.show({ combo: 'overload', x: 0, z: 0, radius: 4.5 }, 1, 1, false);
  expect(particles.alive).toBeGreaterThan(alive[2] ?? 0);
});
