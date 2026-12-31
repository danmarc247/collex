import { afterEach, describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { STASH_SLOTS_PER_TAB, scrapQuote } from '../../../src/sim/economy/stash';
import { addItem, generateItem, INVENTORY_CAPACITY, type Item } from '../../../src/sim/items';
import { type ExtendedSaveData, parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { applyAilmentBuildup, getAilmentState } from '../../../src/sim/systems/ailments';
import { killEnemy } from '../../../src/sim/systems/combat';
import { deploySector1Zone } from '../../../src/sim/systems/flow';
import {
  type BountyObjectiveKind,
  createHubBountiesState,
  type HubBountiesState,
} from '../../../src/sim/systems/hubBounties';
import { recordHubBountyEvents } from '../../../src/sim/systems/hubStorage';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { assignSkillToSlot, serializeSkillLoadout } from '../../../src/sim/systems/skills';
import { type Command, noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Enemy, Health, Inventory, Position } from '../../../src/sim/world/traits';

const sims: Sim[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

function hub(save?: ReturnType<typeof toSave>): Sim {
  const sim = createSim({ seed: 7, scene: 'hub', ...(save ? { save } : {}) });
  sims.push(sim);
  return sim;
}

function reload(sim: Sim): Sim {
  const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
  expect(save).not.toBeNull();
  return hub(save ?? undefined);
}

function send(sim: Sim, ...commands: Command[]): void {
  step(sim, { ...noActions(), commands });
}

const inv = (sim: Sim) => {
  const value = sim.world.get(Inventory);
  if (!value) throw new Error('no inventory');
  return value;
};

function give(sim: Sim, opts: { tier?: 1 | 2; locked?: boolean; kind?: 'head' | 'chest' } = {}): Item {
  const bag = inv(sim);
  const item = generateItem(createRng(bag.nextId), bag, {
    tier: opts.tier ?? 1,
    level: 1,
    kind: opts.kind ?? 'head',
  });
  if (opts.locked) item.locked = true;
  expect(addItem(bag, item)).toBe(true);
  return item;
}

function fillBag(sim: Sim): void {
  while (inv(sim).items.length < INVENTORY_CAPACITY) give(sim);
}

const ids = (items: readonly (Item | null)[] | undefined) =>
  (items ?? []).flatMap((it) => (it ? [it.id] : []));

/** One open bounty of each asked kind, on the real board. */
function setBounties(sim: Sim, kinds: readonly BountyObjectiveKind[], target = 2): void {
  const board = sim.hubBounties as HubBountiesState;
  sim.hubBounties = {
    ...board,
    bounties: board.bounties.map((b, i) => {
      const kind = kinds[i % kinds.length] as BountyObjectiveKind;
      return { ...b, id: `b${i}`, kind, target, progress: 0, status: 'active' as const };
    }),
  };
}

const progress = (sim: Sim) => sim.hubBounties?.bounties.map((b) => b.progress);

describe('stash commands', () => {
  test('an item moves into the stash and back and survives a reload each time', () => {
    let sim = hub();
    const item = give(sim);
    send(sim, { type: 'stash_deposit', itemId: item.id });
    expect(ids(inv(sim).items)).not.toContain(item.id);
    expect(ids(sim.stash?.tabs[0])).toEqual([item.id]);

    sim = reload(sim);
    expect(sim.stash?.tabs[0]?.[0]).toMatchObject({ id: item.id, name: item.name });
    send(sim, { type: 'stash_withdraw', tab: 0, slot: 0 });
    expect(ids(inv(sim).items)).toContain(item.id);
    expect(ids(sim.stash?.tabs[0])).toEqual([]);

    sim = reload(sim);
    expect(ids(inv(sim).items).filter((id) => id === item.id)).toHaveLength(1);
    expect(ids(sim.stash?.tabs.flat())).toEqual([]);
  });

  test('the chosen tab receives the item', () => {
    const sim = hub();
    const item = give(sim);
    send(sim, { type: 'stash_tab', tab: 2 }, { type: 'stash_deposit', itemId: item.id });
    expect(ids(sim.stash?.tabs[2])).toEqual([item.id]);
    send(sim, { type: 'stash_tab', tab: 9 });
    expect(sim.stash?.activeTab).toBe(2);
  });

  test('a locked item stays in the bag and the player is told why', () => {
    const sim = hub();
    const item = give(sim, { locked: true });
    send(sim, { type: 'stash_deposit', itemId: item.id });
    expect(ids(inv(sim).items)).toContain(item.id);
    expect(sim.stashStatusMessage).toMatch(/LOCKED/);
  });

  test('a full bag or a full tab never loses an item', () => {
    const sim = hub();
    const first = give(sim);
    send(sim, { type: 'stash_deposit', itemId: first.id });
    fillBag(sim);
    send(sim, { type: 'stash_withdraw', tab: 0, slot: 0 });
    expect(ids(sim.stash?.tabs[0])).toEqual([first.id]);
    expect(inv(sim).items).toHaveLength(INVENTORY_CAPACITY);
    expect(sim.stashStatusMessage).toMatch(/BAG FULL/);

    for (let i = 1; i < STASH_SLOTS_PER_TAB; i++) {
      const item = inv(sim).items.pop() as Item;
      (sim.stash?.tabs[0] as (Item | null)[])[i] = item;
    }
    const last = inv(sim).items[0] as Item;
    send(sim, { type: 'stash_deposit', itemId: last.id });
    expect(ids(inv(sim).items)).toContain(last.id);
    expect(sim.stashStatusMessage).toMatch(/TAB 1 FULL/);
  });

  test('nothing in the stash can be reached outside the hub', () => {
    const sim = hub();
    const item = give(sim);
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    send(sim, { type: 'stash_deposit', itemId: item.id });
    expect(ids(inv(sim).items)).toContain(item.id);
  });

  test('the status message goes away on its own', () => {
    const sim = hub();
    send(sim, { type: 'stash_deposit', itemId: give(sim).id });
    expect(sim.stashStatusMessage).toMatch(/STORED/);
    for (let i = 0; i < 700; i++) step(sim, noActions());
    expect(sim.stashStatusMessage).toBeNull();
  });

  test('a save from before the stash loads with an empty one and a fresh board', () => {
    const old: ExtendedSaveData = toSave(hub());
    delete old.stash;
    delete old.loadouts;
    delete old.hubBounties;
    const sim = hub(old);
    expect(ids(sim.stash?.tabs.flat())).toEqual([]);
    expect(sim.loadouts).toEqual([null, null, null]);
    expect(sim.hubBounties?.bounties).toHaveLength(3);
  });

  test('the same commands give the same state', () => {
    const run = () => {
      const sim = hub();
      send(sim, { type: 'stash_deposit', itemId: give(sim).id }, { type: 'loadout_save', slot: 1 });
      return JSON.stringify(toSave(sim));
    };
    expect(run()).toBe(run());
  });
});

describe('loadouts', () => {
  test('a saved preset puts the gear and the skills back on, also after a reload', () => {
    let sim = hub();
    const a = give(sim, { kind: 'head' });
    const b = give(sim, { kind: 'head' });
    send(sim, { type: 'equip', itemId: a.id });
    const skills = serializeSkillLoadout(sim);
    expect(skills.some((s) => s !== null)).toBe(true);
    send(sim, { type: 'loadout_save', slot: 0 });
    send(sim, { type: 'equip', itemId: b.id });
    for (let i = 0; i < 4; i++) assignSkillToSlot(sim, i, null);
    sim = reload(sim);
    send(sim, { type: 'loadout_apply', slot: 0 });
    expect(inv(sim).equipped.head?.id).toBe(a.id);
    expect(ids(inv(sim).items)).toContain(b.id);
    expect(serializeSkillLoadout(sim)).toEqual(skills);
  });

  test('an item that lies in the stash is named as the reason', () => {
    const sim = hub();
    const a = give(sim, { kind: 'head' });
    send(sim, { type: 'equip', itemId: a.id }, { type: 'loadout_save', slot: 0 });
    send(sim, { type: 'unequip', slot: 'head' }, { type: 'stash_deposit', itemId: a.id });
    send(sim, { type: 'loadout_apply', slot: 0 });
    expect(inv(sim).equipped.head).toBeNull();
    expect(sim.stashStatusMessage).toMatch(/1 IN STASH/);
  });
});

describe('services', () => {
  test('Cleansing ailments without buying stims', () => {
    const sim = hub();
    inv(sim).currencies.scrip = 5000;
    inv(sim).stims = 0;
    applyAilmentBuildup(sim, 'burn', 500, 'test');
    expect(getAilmentState(sim).burn.active).toBe(true);
    send(sim, { type: 'quick_prep' });
    expect(inv(sim).stims).toBe(0);
    expect(getAilmentState(sim).burn.active).toBe(false);
    expect(inv(sim).currencies.scrip).toBeLessThan(5000);
    const left = inv(sim).currencies.scrip;
    send(sim, { type: 'quick_prep' });
    expect(inv(sim).currencies.scrip).toBe(left);
  });

  test('quick prep without the money changes nothing', () => {
    const sim = hub();
    inv(sim).currencies.scrip = 0;
    inv(sim).stims = 0;
    applyAilmentBuildup(sim, 'burn', 500, 'test');
    send(sim, { type: 'quick_prep' });
    expect(inv(sim).stims).toBe(0);
    expect(sim.stashStatusMessage).toMatch(/NOT ENOUGH SCRIP/);
  });

  test('bulk scrap pays only for marked Tier 1 junk and keeps locked and better ones', () => {
    const sim = hub();
    inv(sim).items.length = 0;
    const junk = give(sim);
    const locked = give(sim, { locked: true });
    const better = give(sim, { tier: 2 });
    const before = inv(sim).currencies.scrip;
    const keep = give(sim);
    junk.junk = locked.junk = better.junk = true;
    const quote = scrapQuote([junk.id], junk.value);
    junk.value++;
    send(sim, { type: 'bulk_scrap', quote });
    expect(sim.stashStatusMessage).toMatch(/JUNK CHANGED/);
    expect(inv(sim).items).toHaveLength(4);
    expect(inv(sim).currencies.scrip).toBe(before);
    send(sim, { type: 'bulk_scrap', quote: scrapQuote([junk.id], junk.value) });
    expect(ids(inv(sim).items)).toEqual([locked.id, better.id, keep.id]);
    expect(inv(sim).currencies.scrip).toBe(before + junk.value);
  });
});

describe('bounties', () => {
  function inZone(kinds: readonly BountyObjectiveKind[], target = 2): SimInternal {
    const sim = hub();
    setBounties(sim, kinds, target);
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    step(sim, noActions());
    return sim as SimInternal;
  }

  test('real kills in a Sector 1 zone count, elites also as Rares, and nothing past the target', () => {
    const sim = inZone(['kill_enemies', 'kill_rares', 'defeat_boss']);
    const all = [...sim.world.query(Enemy)];
    const elite = all.filter((e) => e.get(Enemy)?.elite);
    const plain = all.filter((e) => !e.get(Enemy)?.elite);
    const kill = (e: (typeof all)[number] | undefined) => {
      sim.events.length = 0;
      if (e) killEnemy(sim, e, false);
      recordHubBountyEvents(sim);
    };
    kill(plain[0]);
    expect(progress(sim)).toEqual([1, 0, 0]);
    kill(elite[0]);
    expect(progress(sim)).toEqual([2, 1, 0]);
    kill(plain[1]);
    expect(progress(sim)).toEqual([2, 1, 0]);
    expect(sim.hubBounties?.bounties[0]?.status).toBe('completed');
  });

  test('crates, picked up scrip, cleared floors and the boss count', () => {
    const sim = inZone(['break_crates', 'extract_scrip', 'clear_wings'], 5);
    sim.events = [
      { type: 'propBreak', kind: 'crate#4', x: 0, z: 0 },
      { type: 'propBreak', kind: 'chair#5', x: 0, z: 0 },
      { type: 'pickup', what: 'scrip', amount: 3, item: null, x: 0, z: 0 },
      { type: 'pickup', what: 'tape', amount: 3, item: null, x: 0, z: 0 },
      { type: 'exitOpen', x: 0, z: 0 },
    ];
    recordHubBountyEvents(sim);
    expect(progress(sim)).toEqual([1, 3, 1]);
    setBounties(sim, ['defeat_boss'], 2);
    sim.events = [{ type: 'death', entity: 1, kind: 'understudy', x: 0, z: 0, elite: false }];
    recordHubBountyEvents(sim);
    expect(progress(sim)).toEqual([1, 1, 1]);
  });

  test('step() itself feeds the board', () => {
    const sim = inZone(['kill_enemies']);
    const enemy = sim.world.query(Enemy, Position)[0];
    const pos = enemy?.get(Position);
    if (!enemy || !pos) throw new Error('no enemy');
    enemy.set(Health, { hp: 1, max: 1 });
    sim.pendingExplosions.push({ x: pos.x, z: pos.z });
    step(sim, noActions());
    expect(progress(sim)?.[0]).toBeGreaterThan(0);
  });

  test('kills outside Sector 1 do not count', () => {
    const sim = createSim({ seed: 7, scene: 'foundry' }) as SimInternal;
    sims.push(sim);
    setBounties(sim, ['kill_enemies']);
    sim.events = [{ type: 'death', entity: 1, kind: 'runner', x: 0, z: 0, elite: false }];
    recordHubBountyEvents(sim);
    expect(progress(sim)).toEqual([0, 0, 0]);
  });

  function completed(): Sim {
    const sim = hub();
    const board = sim.hubBounties as HubBountiesState;
    sim.hubBounties = {
      ...board,
      bounties: board.bounties.map((b) => ({ ...b, progress: b.target, status: 'completed' as const })),
    };
    return sim;
  }

  test('a claimed bounty pays once, also when claimed again after a reload', () => {
    let sim = completed();
    const bounty = sim.hubBounties?.bounties[0];
    if (!bounty) throw new Error('no bounty');
    const scrip = inv(sim).currencies.scrip;
    const items = inv(sim).items.length;
    const claim: Command = { type: 'bounty_claim', bountyId: bounty.id };
    send(sim, claim, claim);
    expect(inv(sim).currencies.scrip).toBe(scrip + bounty.rewardScrip);
    expect(inv(sim).items).toHaveLength(items + 1);
    sim = reload(sim);
    send(sim, claim);
    expect(inv(sim).currencies.scrip).toBe(scrip + bounty.rewardScrip);
    expect(inv(sim).items).toHaveLength(items + 1);
  });

  test('a claim with a full bag is refused with a reason and stays claimable', () => {
    const sim = completed();
    const bounty = sim.hubBounties?.bounties[0];
    if (!bounty) throw new Error('no bounty');
    fillBag(sim);
    const scrip = inv(sim).currencies.scrip;
    send(sim, { type: 'bounty_claim', bountyId: bounty.id });
    expect(inv(sim).currencies.scrip).toBe(scrip);
    expect(sim.hubBounties?.bounties[0]?.status).toBe('completed');
    expect(sim.bountyStatusMessage).toMatch(/BAG FULL/);
    inv(sim).items.pop();
    send(sim, { type: 'bounty_claim', bountyId: bounty.id });
    expect(sim.hubBounties?.bounties[0]?.status).toBe('claimed');
  });

  test('an open bounty cannot be claimed', () => {
    const sim = hub();
    const scrip = inv(sim).currencies.scrip;
    send(sim, { type: 'bounty_claim', bountyId: sim.hubBounties?.bounties[0]?.id ?? '' });
    expect(inv(sim).currencies.scrip).toBe(scrip);
  });

  test('coming back to the hub keeps an unfinished board and replaces a finished one', () => {
    const sim = completed();
    const first = sim.hubBounties as HubBountiesState;
    const arrive = () => {
      sim.events = [{ type: 'level', scene: 'hub', depth: 0 }];
      recordHubBountyEvents(sim as SimInternal);
    };
    send(sim, { type: 'bounty_claim', bountyId: first.bounties[0]?.id ?? '' });
    arrive();
    expect(sim.hubBounties?.runCount).toBe(first.runCount);
    for (const b of first.bounties) send(sim, { type: 'bounty_claim', bountyId: b.id });
    expect(sim.hubBounties?.bounties.map((b) => b.status)).toEqual(['claimed', 'claimed', 'claimed']);
    arrive();
    expect(sim.hubBounties?.runCount).toBe(first.runCount + 1);
    expect(sim.hubBounties?.bounties.map((b) => b.status)).toEqual(['active', 'active', 'active']);
  });

  test('progress survives a save on the way', () => {
    const sim = inZone(['kill_enemies'], 5);
    sim.events = [{ type: 'death', entity: 1, kind: 'runner', x: 0, z: 0, elite: false }];
    recordHubBountyEvents(sim);
    expect(progress(reload(sim))).toEqual([1, 1, 1]);
  });
});

test('bounties speak of floors, which is what the board counts, also on a board from an older save', () => {
  const save = JSON.parse(JSON.stringify(toSave(hub())));
  save.hubBounties.bounties[0] = {
    ...save.hubBounties.bounties[0],
    kind: 'clear_wings',
    title: 'Sector 01 // Multi-Wing Breach',
    description: 'Clear 3 Sector 01 wings from Entry Airlock inward.',
    target: 3,
  };
  const stored = parseSave(save);
  const bounty = hub(stored ?? undefined).hubBounties?.bounties[0];
  expect(bounty?.title).toBe('Sector 01 // Multi-Floor Breach');
  expect(bounty?.description).toBe('Clear 3 floors in the Zones of Sector 01.');
  for (let run = 0; run < 20; run++) {
    for (const b of createHubBountiesState(7, run).bounties) {
      expect(`${b.title} ${b.description}`).not.toMatch(/wing|airlock/i);
    }
  }
});
