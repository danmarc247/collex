import { Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { createCameraRig } from '../../src/game/camera';
import { createCharacterUpdates } from '../../src/game/hud/inventory/characterUpdates';
import { equipmentSig } from '../../src/game/hud/itemview';
import { createHudSync } from '../../src/game/hudSync';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { generateItem } from '../../src/sim/items';
import { spawnEnemy } from '../../src/sim/systems/combat';
import { inventory } from '../../src/sim/systems/internal';
import { Enemy } from '../../src/sim/world/traits';

test('HUD sync and unchanged character chart updates stay within budget', async ({ bench }) => {
  const sim = createSim({ seed: 7, scene: 'reference', skipPrologue: true }) as SimInternal;
  const rig = createCameraRig(16 / 9, { testMode: true });
  try {
    const focus = sim.level.start;
    rig.snap(focus.x, focus.z);
    const vp = { w: 1280, h: 720 };
    const sync = createHudSync(new Vector3());
    for (let i = 0; i < 60; i++) {
      const angle = (i * Math.PI) / 30;
      spawnEnemy(
        sim,
        i % 2 ? 'runner' : 'enforcer',
        focus.x + 3 * Math.cos(angle),
        focus.z + 3 * Math.sin(angle),
        { pack: 1, elite: false, level: 1, awake: true },
      );
    }
    const build = () => sync.build(sim, [], rig, focus, vp, 1 / 60);
    const patch = build();
    expect(sim.world.query(Enemy).filter((e) => e.get(Enemy)?.awake).length).toBeGreaterThanOrEqual(60);
    expect(patch.enemyBars?.length).toBeGreaterThan(0);
    const { character, equipped } = patch;
    if (!character || !equipped) throw new Error('Missing character sheet');
    const preview = generateItem(sim.rng.loot, inventory(sim.world), { tier: 3, level: 5, kind: 'boots' });
    const state = { character, equipped, hp: 100, hpMax: 100, energyMax: 50, friction: 0 };
    let redraws = 0;
    const sheet = createCharacterUpdates(
      () => redraws++,
      () => redraws++,
    );
    const tick = () => sheet.update(state, preview, equipmentSig(equipped));
    tick();
    expect(redraws).toBe(2);
    const hud = 'HUD sync with 60 awake enemies';
    const unchanged = '1000 unchanged character chart updates';
    const results = await bench.compare(
      bench(hud, () => {
        build();
      }),
      bench(unchanged, () => {
        for (let i = 0; i < 1000; i++) tick();
      }),
    );
    expect(redraws).toBe(2);
    console.info('Mean duration in ms', {
      hud: results.get(hud)?.latency?.mean,
      chartTicks: results.get(unchanged)?.latency?.mean,
    });
    expect(results.get(hud)?.latency?.mean).toBeLessThan(0.5);
    expect(results.get(unchanged)?.latency?.mean).toBeLessThan(2);
  } finally {
    rig.dispose();
    destroySim(sim);
  }
});
