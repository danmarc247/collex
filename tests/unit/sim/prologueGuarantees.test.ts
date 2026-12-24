import { afterEach, describe, expect, it } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { advancePrologueEvent, deployPrologueZone0, getPrologueState } from '../../../src/sim/systems/flow';
import { travelToSectorHub } from '../../../src/sim/systems/flow/sector1/hub';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { advancePrologue, isZone1UnlockedByPrologue } from '../../../src/sim/systems/prologueOnboarding';
import { skipTutorial } from '../../../src/sim/systems/sessionState';
import { STIM } from '../../../src/sim/tuning';
import { type Command, noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Drop, Enemy, Health, Inventory, Player, Position, Run } from '../../../src/sim/world/traits';

const VEST = 'Recovered Conduit Vest';
const sims: Sim[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

function track(sim: Sim): SimInternal {
  sims.push(sim);
  return sim as SimInternal;
}
function prologue(seed = 7): SimInternal {
  const sim = track(createSim({ seed, scene: 'hub', skipPrologue: false }));
  deployPrologueZone0(sim, seed);
  step(sim, noActions());
  return sim;
}
const inv = (sim: Sim) => {
  const v = sim.world.get(Inventory);
  if (!v) throw new Error('no inventory');
  return v;
};
const run = (sim: Sim) => {
  const v = sim.world.get(Run);
  if (!v) throw new Error('no run');
  return v;
};
const hostiles = (sim: Sim) => [...sim.world.query(Enemy, Health)];
const gear = (sim: Sim) => [...sim.world.query(Drop, Position)].filter((e) => e.get(Drop)?.what === 'item');
const vests = (sim: Sim) => gear(sim).filter((e) => e.get(Drop)?.item?.name === VEST);
/** Kills `n` hostiles through the live damage path, all before the next step. */
function kill(sim: SimInternal, n: number): void {
  for (const e of hostiles(sim).slice(0, n)) {
    damageEnemy(sim, e, 9999, { dirX: 1, dirZ: 0, knockback: 0, stagger: 0, crit: false });
  }
}
const command = (sim: Sim, ...commands: Command[]) => step(sim, { ...noActions(), commands });
function standOn(sim: SimInternal, x: number, z: number): void {
  sim.player?.set(Position, { x, z });
}
function takeVest(sim: SimInternal): number {
  const drop = vests(sim)[0];
  const pos = drop?.get(Position);
  if (!drop || !pos) throw new Error('no vest');
  const id = drop.get(Drop)?.item?.id ?? -1;
  standOn(sim, pos.x, pos.z);
  command(sim, { type: 'pickup_item', dropEntityId: drop as number });
  return id;
}

describe('guaranteed first drop', () => {
  it('Normal order: one vest in the step of the last kill', () => {
    const sim = prologue();
    advancePrologueEvent(sim, { type: 'move', distanceMeters: 4 });
    advancePrologueEvent(sim, { type: 'dash' });
    kill(sim, 2);
    step(sim, noActions());
    expect(getPrologueState(sim)).toMatchObject({ step: 'combat', hostilesDefeated: 2 });
    expect(vests(sim)).toHaveLength(0);
    kill(sim, 1);
    step(sim, noActions());
    expect(vests(sim)).toHaveLength(1);
    expect(getPrologueState(sim).step).toBe('pickup_and_equip');
  });

  it('All hostiles die in one step: a single explosion awards one vest', () => {
    const sim = prologue();
    advancePrologueEvent(sim, { type: 'move', distanceMeters: 4 });
    advancePrologueEvent(sim, { type: 'dash' });
    const pack = hostiles(sim);
    expect(pack).toHaveLength(3);
    const centre = pack[0]?.get(Position);
    if (!centre) throw new Error('Missing prologue pack');
    for (const enemy of pack) {
      enemy.set(Position, { x: centre.x, z: centre.z });
      enemy.set(Health, { hp: 1, max: 1 });
    }
    sim.pendingExplosions.push({ x: centre.x, z: centre.z });
    step(sim, noActions());
    expect(hostiles(sim)).toHaveLength(0);
    expect(vests(sim)).toHaveLength(1);
    expect(getPrologueState(sim).step).toBe('pickup_and_equip');
    step(sim, noActions());
    expect(gear(sim)).toHaveLength(1);
  });

  for (const early of [1, 2, 3]) {
    it(`Hostiles killed before the dash: ${early} early`, () => {
      const sim = prologue();
      kill(sim, early);
      step(sim, noActions());
      if (early < 3) {
        expect(vests(sim)).toHaveLength(0);
        kill(sim, 3 - early);
        step(sim, noActions());
      }
      expect(vests(sim)).toHaveLength(1);
      expect(getPrologueState(sim).step).toBe('pickup_and_equip');
      for (let i = 0; i < 30; i++) step(sim, noActions());
      expect(vests(sim)).toHaveLength(1);
    });
  }

  it('Every seed drops it, at the same place and with no other gear', () => {
    const places = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const sim = createSim({ seed, scene: 'hub', skipPrologue: false }) as SimInternal;
      deployPrologueZone0(sim, seed);
      kill(sim, 3);
      step(sim, noActions());
      expect(gear(sim)).toHaveLength(1);
      expect(vests(sim)).toHaveLength(1);
      const p = vests(sim)[0]?.get(Position);
      places.add(`${p?.x}:${p?.z}`);
      destroySim(sim);
    }
    expect(places.size).toBe(1);
  });
});

describe('vest pickup and equip', () => {
  it('Another item does not count, the vest does', () => {
    const sim = prologue();
    kill(sim, 3);
    step(sim, noActions());
    const other = inv(sim).equipped.weapon;
    expect(other).not.toBeNull();
    command(sim, { type: 'equip', itemId: 999_999 } as Command);
    command(sim, { type: 'unequip', slot: 'weapon' } as Command);
    command(sim, { type: 'equip', itemId: other?.id ?? -1 } as Command);
    expect(getPrologueState(sim)).toMatchObject({ step: 'pickup_and_equip', sampleItemPickedUp: false });

    const id = takeVest(sim);
    expect(getPrologueState(sim)).toMatchObject({ step: 'pickup_and_equip', sampleItemPickedUp: true });
    command(sim, { type: 'equip', itemId: id } as Command);
    expect(inv(sim).equipped.chest?.id).toBe(id);
    expect(getPrologueState(sim).step).toBe('enter_hub');
  });
});

describe('prologue exit', () => {
  it('a new character can dodge without boots', () => {
    const sim = prologue();
    expect(inv(sim).equipped.boots).toBeNull();
    step(sim, { ...noActions(), moveX: 1, dodge: true });
    expect(sim.player?.get(Player)?.state).toBe('dodge');
  });
  it('stays shut until the vest is equipped, then completes the prologue', () => {
    const sim = prologue();
    kill(sim, 3);
    step(sim, noActions());
    const exit = { ...sim.level.exit };
    expect(run(sim).exitOpen).toBe(false);
    standOn(sim, exit.x, exit.z);
    step(sim, { ...noActions(), interact: true });
    command(sim, { type: 'travel', to: 'hub' } as Command);
    expect(run(sim).scene).toBe('tenement');

    const id = takeVest(sim);
    command(sim, { type: 'equip', itemId: id } as Command);
    expect(run(sim).exitOpen).toBe(true);
    standOn(sim, exit.x, exit.z);
    step(sim, noActions());
    step(sim, { ...noActions(), interact: true });
    expect(run(sim).scene).toBe('hub');
    const arrived = getPrologueState(sim);
    expect(arrived.prologueCompleted).toBe(true);
    expect(isZone1UnlockedByPrologue(arrived)).toBe(false);
    expect(isZone1UnlockedByPrologue(advancePrologue(arrived, { type: 'complete_hub_briefing' }))).toBe(true);
  });
});

describe('stims on the first arrival at the outpost', () => {
  it('a new character starts the prologue without any', () => {
    expect(inv(prologue()).stims).toBe(0);
  });
  // Scenario: Skipping gives only the arrival stims
  it('Skip Tutorial gives the two of every hub arrival and nothing else', () => {
    const sim = prologue();
    const { equipped, items, currencies } = structuredClone(inv(sim));
    // What the pause menu's Skip Tutorial does.
    skipTutorial(sim);
    travelToSectorHub(sim, 'projection_sanctuary');
    expect(run(sim).scene).toBe('hub');
    expect(inv(sim).stims).toBe(STIM.minAfterHub);
    expect(inv(sim)).toMatchObject({ equipped, items, currencies });
  });
  it('walking out of the exit gives the same two', () => {
    const sim = prologue();
    kill(sim, 3);
    step(sim, noActions());
    command(sim, { type: 'equip', itemId: takeVest(sim) } as Command);
    standOn(sim, sim.level.exit.x, sim.level.exit.z);
    step(sim, noActions());
    step(sim, { ...noActions(), interact: true });
    expect(run(sim).scene).toBe('hub');
    expect(inv(sim).stims).toBe(STIM.minAfterHub);
  });
});

describe('prologue recovery', () => {
  it('Death before the vest is picked up restarts the encounter and drops one vest', () => {
    const sim = prologue();
    advancePrologueEvent(sim, { type: 'move', distanceMeters: 4 });
    kill(sim, 3);
    step(sim, noActions());
    sim.world.set(Run, { ...run(sim), flow: 'dead' });
    command(sim, { type: 'respawn' });
    expect(run(sim).scene).toBe('tenement');
    expect(hostiles(sim)).toHaveLength(3);
    expect(vests(sim)).toHaveLength(0);
    expect(run(sim).exitOpen).toBe(false);
    kill(sim, 3);
    step(sim, noActions());
    expect(vests(sim)).toHaveLength(1);
  });

  it('Reload in the corridor hands out no stims', () => {
    const save = parseSave(JSON.parse(JSON.stringify(toSave(prologue()))));
    const loaded = createSim({ seed: 7, save: save ?? undefined }) as SimInternal;
    try {
      expect(run(loaded).scene).toBe('tenement');
      expect(loaded.world.get(Inventory)?.stims).toBe(0);
    } finally {
      destroySim(loaded);
    }
  });

  it('Reload with the vest in the bag resumes in the corridor without hostiles or a second vest', () => {
    const sim = prologue();
    kill(sim, 3);
    step(sim, noActions());
    const id = takeVest(sim);
    const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    if (!save) throw new Error('save did not parse');
    const loaded = track(createSim({ seed: 7, scene: 'hub', save }));
    step(loaded, noActions());
    expect(run(loaded).scene).toBe('tenement');
    expect(hostiles(loaded)).toHaveLength(0);
    expect(gear(loaded)).toHaveLength(0);
    expect(run(loaded).exitOpen).toBe(false);
    command(loaded, { type: 'equip', itemId: id } as Command);
    expect(getPrologueState(loaded).step).toBe('enter_hub');
    expect(run(loaded).exitOpen).toBe(true);
  });

  it('A save stuck by the old bug, already past level 1, is not sent back', () => {
    const sim = prologue();
    sim.world.set(Run, { ...run(sim), level: 4 });
    const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    if (!save) throw new Error('save did not parse');
    const loaded = track(createSim({ seed: 7, scene: 'hub', save }));
    expect(run(loaded).scene).toBe('hub');
    expect(getPrologueState(loaded).prologueCompleted).toBe(true);
  });
});
