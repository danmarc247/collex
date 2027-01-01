import { expect, test } from 'vitest';
import type { CameraRig } from '../../../src/game/camera';
import { createEnemyPass } from '../../../src/game/hudSync/enemies';
import { createLootLabels } from '../../../src/game/hudSync/loot';
import { createSim, destroySim } from '../../../src/sim/create';
import type { WorldObservation } from '../../../src/sim/observations';
import { Enemy, Health, Position } from '../../../src/sim/world/traits';

const rig = {} as CameraRig;
const focus = { x: 0, z: 0 };
const vp = { w: 1280, h: 720 };

test.each(['outside', 'radar', 'common'])('a late elite can take a slot after 40 %s enemies', (group) => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  try {
    const spawn = (x: number, elite: boolean) =>
      sim.world.spawn(
        Enemy({ kind: 'runner', elite, level: 3, awake: true, state: 'chase' }),
        Position({ x, z: 0 }),
        Health({ hp: 40, max: 40 }),
      );
    for (let i = 0; i < 40; i++) spawn(8, false);
    const elite = spawn(3, true);
    let dots = 0;
    const pass = createEnemyPass(
      (_rig, x) => ({
        ok: true,
        x: x === 3 ? 500 : group === 'outside' ? -100 : group === 'radar' ? 1190 : 700,
        y: 150,
      }),
      {
        enemy: () => {
          dots++;
        },
      },
      undefined,
    );
    const scan = pass.read(sim, 3, rig, focus, vp);
    expect(scan.alive).toBe(41);
    expect(dots).toBe(41);
    expect(pass.bars.map((b) => b.id)).toContain(elite);
    expect(pass.bars).toHaveLength(24);
    const visible = pass.bars.filter((b) => b.onScreen);
    expect(visible).toHaveLength(group === 'common' ? 24 : 1);
    expect(visible.find((b) => b.id === elite)?.elite).toBe(true);
  } finally {
    destroySim(sim);
  }
});

test('offscreen drops never displace an on-screen pickup when comparisons are disabled', () => {
  let dots = 0;
  const labels = createLootLabels((_rig, x) => ({ ok: true, x: x === 3 ? 500 : 1400, y: 300 }), {
    drop: () => {
      dots++;
    },
  });
  const drops = Array.from({ length: 15 }, (_, id) => ({
    id,
    position: { x: id === 14 ? 3 : 6, z: 0 },
    drop: { what: 'item', item: { name: 'Blade', tier: id === 14 ? 1 : 4 } },
  }));
  labels.read({ drops } as unknown as WorldObservation, rig, focus, vp, 1, false);
  expect(dots).toBe(15);
  expect(labels.labels.map((l) => l.id)).toEqual([14]);
});

test('after filling the pool, skip weaker projections until a higher priority enemy arrives', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  try {
    let projections = 0;
    const pass = createEnemyPass(
      () => {
        projections++;
        return { ok: true, x: 400, y: 250 };
      },
      { enemy: () => {} },
      undefined,
    );
    for (let i = 0; i < 60; i++)
      sim.world.spawn(
        Enemy({ kind: 'runner', elite: false, level: 3, awake: true, state: 'chase' }),
        Position({ x: i < 24 ? 2 : 10, z: 0 }),
        Health({ hp: 40, max: 40 }),
      );
    const hurt = sim.world.spawn(
      Enemy({ kind: 'runner', elite: false, level: 3, awake: true, state: 'chase' }),
      Position({ x: 10, z: 0 }),
      Health({ hp: 5, max: 40 }),
    );
    pass.read(sim, 3, rig, focus, vp);
    expect(projections).toBe(25);
    expect(pass.bars.find((b) => b.id === hurt)?.pct).toBe(13);
    hurt.set(Health, { hp: 40, max: 40 });
    projections = 0;
    pass.read(sim, 3, rig, focus, vp);
    expect(projections).toBe(24);
    expect(pass.bars.some((b) => b.id === hurt)).toBe(false);
  } finally {
    destroySim(sim);
  }
});
