import { afterEach, describe, expect, test } from 'vitest';
import { type ExtendedSaveData, parseSave, toSave } from '../../../../src/sim/save';
import { step } from '../../../../src/sim/step';
import { killEnemy } from '../../../../src/sim/systems/combat';
import { respawn, resumeFloor } from '../../../../src/sim/systems/flow';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { playerDies } from '../../../../src/sim/systems/playerDeath';
import { inspectorTally, readInspector } from '../../../../src/sim/systems/rogueInspectors';
import { noActions } from '../../../../src/sim/world/actions';
import { Drop, Run } from '../../../../src/sim/world/traits';
import { deployZone, descend, enemiesOf, killAll, summonBoss } from '../../fixtures/campaignRun';
import { at, closeAll, reopen, replay, rivalOf, run } from './kit';

afterEach(closeAll);

const ZONE = 'white_void';
/** A replay whose own roll puts the rival on the first floor. */
function natural(zoneId = ZONE): SimInternal {
  for (let seed = 1; seed < 60; seed++) {
    const sim = replay(seed, zoneId);
    if (readInspector(sim)) return sim;
    closeAll();
  }
  throw new Error('no seed with a rival on floor 1');
}
const beat = (sim: SimInternal) => {
  killEnemy(sim, rivalOf(sim), false);
  sim.pendingExplosions.length = 0;
  run(sim, 1);
};
const drops = (sim: SimInternal) => sim.world.query(Drop).length;
const places = (sim: SimInternal) => (toSave(sim) as ExtendedSaveData).paidEnemies?.[ZONE]?.['1'] ?? [];

describe('one payout', () => {
  test('a beaten rival counts once, pays once and does not come back after a reload', () => {
    const sim = natural();
    const spot = at(rivalOf(sim));
    const size = enemiesOf(sim).length;
    beat(sim);
    expect(inspectorTally(sim).beaten).toBe(1);
    expect(places(sim)).toHaveLength(1);
    run(sim, 5);
    expect(inspectorTally(sim).beaten).toBe(1);

    const again = reopen(sim);
    expect(inspectorTally(again)).toEqual(inspectorTally(sim));
    expect(resumeFloor(again)).toBe(true);
    step(again, noActions());
    expect(readInspector(again)).toBeNull();
    // Its place holds the ordinary elite again, so the floor is as full as before.
    expect(enemiesOf(again)).toHaveLength(size);
    const elite = enemiesOf(again).find((e) => Math.hypot(at(e).x - spot.x, at(e).z - spot.z) < 0.5);
    expect(elite).toBeDefined();
    const before = { xp: again.world.get(Run)?.xp, drops: drops(again) };
    if (elite) killEnemy(again, elite, false);
    expect({ xp: again.world.get(Run)?.xp, drops: drops(again) }).toEqual(before);
    run(again, 2);
    expect(inspectorTally(again).beaten).toBe(1);
  });

  test('a living rival is there again after a reload: same name, same place, a new try', () => {
    const sim = natural();
    const first = readInspector(sim);
    const again = reopen(sim);
    expect(resumeFloor(again)).toBe(true);
    step(again, noActions());
    expect(readInspector(again)).toMatchObject({
      name: first?.name,
      technique: first?.technique,
      x: first?.x,
      z: first?.z,
      phase: 'ahead',
      missed: false,
    });
  });

  test('death: the rival waits when it lives and stays away when it was beaten', () => {
    for (const beaten of [false, true]) {
      const sim = natural();
      const name = readInspector(sim)?.name;
      if (beaten) beat(sim);
      playerDies(sim);
      run(sim, 1);
      expect(respawn(sim)).toBe(true);
      expect(readInspector(sim)).toBeNull();
      deployZone(sim, ZONE);
      if (beaten) expect(readInspector(sim)).toBeNull();
      else expect(readInspector(sim)).toMatchObject({ name, phase: 'ahead' });
      expect(inspectorTally(sim).beaten).toBe(beaten ? 1 : 0);
      closeAll();
    }
  });
});

describe('a full clear', () => {
  test.each([true, false])('opens the gate, challenge met: %s', (met) => {
    const sim = natural();
    if (!met) {
      const st = readInspector(sim);
      expect(st?.missed).toBe(false);
    }
    const rival = rivalOf(sim);
    killAll(
      sim,
      enemiesOf(sim).filter((e) => e !== rival),
    );
    run(sim, 1);
    // The rival is one of the floor's enemies: without it the floor is not clear.
    expect(sim.world.get(Run)?.exitOpen).toBe(false);
    killAll(sim, [rival]);
    run(sim, 2);
    expect(sim.world.get(Run)?.exitOpen).toBe(true);
    descend(sim);
    expect(readInspector(sim)).toBeNull();
    killAll(sim);
    run(sim, 1);
    descend(sim);
    killAll(sim, [summonBoss(sim)]);
    run(sim, 1);
    expect(inspectorTally(sim).beaten).toBe(1);
  });
});

describe('the tally in the save', () => {
  test('old saves have none, damaged ones are dropped, the character stays whole', () => {
    const sim = natural();
    const old = JSON.parse(JSON.stringify(toSave(sim)));
    expect(old.rogueInspectors).toBeUndefined();
    expect(parseSave(old)).not.toBeNull();
    for (const bad of [
      { beaten: 1, challenges: 2 },
      { beaten: -1, challenges: 0 },
      { beaten: 'x' },
      7,
      null,
    ]) {
      const save = parseSave({ ...old, rogueInspectors: bad });
      expect(save, JSON.stringify(bad)).not.toBeNull();
      expect(save?.rogueInspectors).toBeUndefined();
      expect(save?.run).toEqual(old.run);
    }
    expect(parseSave({ ...old, rogueInspectors: { beaten: 3, challenges: 2 } })?.rogueInspectors).toEqual({
      beaten: 3,
      challenges: 2,
    });
  });
});
