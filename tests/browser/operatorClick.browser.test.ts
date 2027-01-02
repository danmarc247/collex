import { expect, test } from 'vitest';
import { createInput } from '../../src/engine/input';
import { createCameraRig } from '../../src/game/camera';
import { createHeroPosition } from '../../src/game/game/heroPosition';
import { createPlayerInput } from '../../src/game/game/playerInput';
import { operatorStandWorld } from '../../src/shared/operatorStand';
import { createSim, destroySim } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { Run } from '../../src/sim/world/traits';

test('a mouse click through the camera onto Solis walks to optics and activates it', () => {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 320;
  document.body.append(canvas);
  const input = createInput(canvas);
  const rig = createCameraRig(1.5, { testMode: true });
  try {
    const hero = createHeroPosition(sim);
    const station = sim.level.stations.find((s) => s.kind === 'gaffer');
    if (!station) throw new Error('Missing optics');
    const crew = { id: 'solis' as const, x: station.x + 2, z: station.z - 2 };
    rig.setNamed('hero', crew);
    const opened: string[] = [];
    const player = createPlayerInput({
      sim,
      hero,
      rig,
      input,
      ctx: { hubCrew: [crew] },
      openNearStation() {
        opened.push(sim.world.get(Run)?.nearStation ?? '');
        return true;
      },
      terminal: { click: () => false },
    } as unknown as Parameters<typeof createPlayerInput>[0]);
    const rect = canvas.getBoundingClientRect();
    const at = { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, bubbles: true };
    canvas.dispatchEvent(new PointerEvent('pointermove', at));
    player.read(0);
    expect(player.cursor.talk).toBe(true);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { ...at, buttons: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', at));
    for (let n = 0; n < 360 && !opened.length; n++) {
      player.read(1 / 60);
      input.endFrame();
      step(sim, player.actions);
      hero.at(1);
    }
    expect(opened).toEqual(['gaffer']);
  } finally {
    input.dispose();
    rig.dispose();
    canvas.remove();
    destroySim(sim);
  }
});

// Scenario: NPC operator click walks into talk range across all five hubs
test('clicking an operator through the camera activates the station in all five hubs', () => {
  for (const depth of [0, 1, 2, 3, 4]) {
    const sim = createSim({ seed: 7, scene: 'hub', depth, skipPrologue: true });
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 320;
    document.body.append(canvas);
    const input = createInput(canvas);
    const rig = createCameraRig(1.5, { testMode: true });
    try {
      const hero = createHeroPosition(sim);
      const station = sim.level.stations.find((s) => s.kind === 'merchant');
      if (!station) throw new Error(`Missing merchant in hub ${depth}`);
      const stand = operatorStandWorld(station);
      if (!stand) throw new Error(`Missing operator stand in hub ${depth}`);
      rig.setNamed('hero', stand);
      const opened: string[] = [];
      const player = createPlayerInput({
        sim,
        hero,
        rig,
        input,
        ctx: { hubOperators: [{ kind: 'merchant', x: stand.x, z: stand.z }] },
        openNearStation() {
          const near = sim.world.get(Run)?.nearStation ?? '';
          if (!near) return false;
          opened.push(near);
          return true;
        },
        terminal: { click: () => false },
      } as unknown as Parameters<typeof createPlayerInput>[0]);
      const rect = canvas.getBoundingClientRect();
      const at = { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, bubbles: true };
      canvas.dispatchEvent(new PointerEvent('pointermove', at));
      player.read(0);
      expect(player.cursor.talk, `hub ${depth}`).toBe(true);
      canvas.dispatchEvent(new PointerEvent('pointerdown', { ...at, buttons: 1 }));
      canvas.dispatchEvent(new PointerEvent('pointerup', at));
      for (let n = 0; n < 480 && !opened.length; n++) {
        player.read(1 / 60);
        input.endFrame();
        step(sim, player.actions);
        hero.at(1);
      }
      expect(opened, `hub ${depth}`).toEqual(['merchant']);
    } finally {
      input.dispose();
      rig.dispose();
      canvas.remove();
      destroySim(sim);
    }
  }
});
