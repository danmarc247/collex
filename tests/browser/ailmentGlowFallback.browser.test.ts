/** Spec player-dynamic-glow, "WebGL 2 fallback renders ailment glow cleanly": in the whole running game. */
import type * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { PLAYER_LIGHT_NAME } from '../../src/game/view/actors/playerGlow';
import { cleanseAilment, summarizeAilments } from '../../src/sim/systems/ailments';
import { withLiveGame } from './fixtures/liveGame';

test('burn, poison and shock light the player on WebGL 2 without an error or warning', async () => {
  await withLiveGame('tenement', async ({ game, sim, scene, faults }) => {
    const light = scene.getObjectByName(PLAYER_LIGHT_NAME) as THREE.PointLight;
    game.setActions({ commands: [{ type: 'god_mode', on: true }, { type: 'clear_enemies' }] });
    await game.frame();
    const colours = new Set([light.color.getHexString()]);
    for (const ailment of ['burn', 'poison', 'shock'] as const) {
      game.setActions({ commands: [{ type: 'apply_ailment', ailment, amount: 200 }] });
      for (let i = 0; i < 5; i++) await game.frame();
      expect(summarizeAilments(sim)[ailment].active, ailment).toBe(true);
      colours.add(light.color.getHexString());
      cleanseAilment(sim, ailment, 'test');
    }
    expect(colours.size).toBe(4);
    expect(faults).toEqual([]);
  });
}, 90_000);
