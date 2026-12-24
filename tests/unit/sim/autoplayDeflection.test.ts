import { expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { forceSector4Affix } from '../../../src/sim/systems/sector4Behaviours';
import { noActions } from '../../../src/sim/world/actions';
import { Player } from '../../../src/sim/world/traits';
import { equipFighter } from '../fixtures/fighter';
import { ScriptedPlayer } from '../playthrough/campaign/scriptedPlayer';
import { must, playerPos, refSim } from './helpers';

test.each(['shotgun', 'rifle'] as const)(
  '%s can get past a Refracted Auditor after repeated frontal deflections',
  (weapon) => {
    const sim = refSim(23);
    sim.level.tilesetId = 'white_void';
    equipFighter(sim, { level: 19, tier: 3, weapon });
    const { x, z } = playerPos(sim);
    const foe = spawnEnemy(sim, 'heretic', x + 3.8, z, {
      pack: 1,
      elite: true,
      level: 19,
      awake: true,
      angle: -Math.PI / 2,
    });
    step(sim, noActions());
    forceSector4Affix(sim, foe, 'refracted');
    must(sim.player).set(Player, { energy: 0 });
    const p = new ScriptedPlayer(sim, weapon);
    p.skills = false;
    let shots = 0;
    for (let tick = 0; tick < 1200; tick++) {
      p.play();
      for (const e of sim.events) {
        if (e.type === 'shot' && e.entity === sim.player) shots++;
        if (e.type === 'hit' && !e.player && e.target === foe) {
          expect(shots).toBeGreaterThanOrEqual(5);
          expect(p.bot.missedShots).toBeUndefined();
          return;
        }
      }
    }
    expect.fail(`no contact after ${shots} shots`);
  },
);
