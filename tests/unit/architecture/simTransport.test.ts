import { afterEach, describe, expect, test } from 'vitest';
import type {
  SimHudReadonlySnapshot,
  SimTransport,
  SimTransportHudSnapshot,
} from '../../../src/game/contracts';
import {
  createLocalSimTransport,
  type HudReadonlySnapshot,
  playerCommands,
} from '../../../src/game/contracts/simTransport';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { summarize } from '../../../src/sim/summary';
import { spawnDrops } from '../../../src/sim/systems/loot';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import {
  Clock,
  Enemy,
  Health,
  Inventory,
  IsPlayer,
  Player,
  Position,
  Run,
} from '../../../src/sim/world/traits';

const liveSims: Sim[] = [];

function trackSim(sim: Sim): Sim {
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  while (liveSims.length > 0) {
    const s = liveSims.pop();
    if (s) destroySim(s);
  }
});

describe('SimTransport / createLocalSimTransport', () => {
  test('exposes local mode and projects a JSON-serializable HudReadonlySnapshot with all required fields', () => {
    const sim = trackSim(createSim({ seed: 42, scene: 'hub' }));
    const transport: SimTransport = createLocalSimTransport(sim);

    expect(transport.mode).toBe('local');

    const snapshot: HudReadonlySnapshot = transport.getHudSnapshot();
    const sameTypeCheck: SimHudReadonlySnapshot = snapshot;
    const aliasTypeCheck: SimTransportHudSnapshot = sameTypeCheck;
    expect(aliasTypeCheck).toBe(snapshot);

    expect(snapshot).toMatchObject({
      flow: 'playing',
      level: 1,
      xp: 0,
      xpNext: expect.any(Number),
      hp: expect.any(Number),
      hpMax: expect.any(Number),
      energy: expect.any(Number),
      energyMax: expect.any(Number),
      scrip: expect.any(Number),
      tape: expect.any(Number),
      redactions: expect.any(Number),
      stims: expect.any(Number),
      zoneName: expect.any(String),
      floor: 1,
      totalFloors: 1,
      bossActive: false,
      finaleBossDefeated: false,
      chassisProfileId: 'vanguard_breacher',
    });

    expect(snapshot.zoneName.length).toBeGreaterThan(0);
    expect(snapshot.hp).toBeGreaterThan(0);
    expect(snapshot.hp).toBeLessThanOrEqual(snapshot.hpMax);
    expect(snapshot.energyMax).toBeGreaterThan(0);

    // Must be plain serializable data (JSON.stringify round-trip identical).
    const serialized = JSON.stringify(snapshot);
    expect(JSON.parse(serialized)).toEqual(snapshot);

    transport.dispose();
  });

  test('dispatches respec_chassis, grant_currencies, level_up, and pickup_item commands deterministically', () => {
    const sim = trackSim(createSim({ seed: 77, scene: 'hub' })) as SimInternal;
    const transport = createLocalSimTransport(sim);

    // 1. Grant currencies, level up, and respec chassis in the hub
    transport.dispatchCommand({ type: 'grant_currencies', scrip: 250, tape: 15, redactions: 3, stims: 2 });
    transport.dispatchCommand({ type: 'level_up', levels: 1 });
    transport.dispatchCommand({ type: 'respec_chassis', profileId: 'arc_technician' });

    const before = transport.getHudSnapshot();
    expect(before.chassisProfileId).toBe('vanguard_breacher');

    transport.stepFrame(noActions(), 1 / 60);

    const afterRespec = transport.getHudSnapshot();
    expect(afterRespec.chassisProfileId).toBe('arc_technician');
    expect(afterRespec.level).toBe(2);
    expect(afterRespec.scrip).toBe(before.scrip + 250);
    expect(afterRespec.tape).toBe(before.tape + 15);
    expect(afterRespec.redactions).toBe(before.redactions + 3);
    expect(afterRespec.stims).toBe(before.stims + 2);

    // 2. Spawn a floor item drop next to the player and collect it via dispatchCommand('pickup_item')
    const inv = sim.world.get(Inventory);
    expect(inv).toBeDefined();
    if (!inv) throw new Error('Expected Inventory trait');
    const playerEntity = sim.world.queryFirst(IsPlayer, Position);
    const pPos = playerEntity?.get(Position);
    if (!pPos) throw new Error('Expected player Position');

    const droppedItem = generateItem(sim.rng.loot, inv, { level: 1, kind: 'head', tier: 2 });
    const [dropEntity] = spawnDrops(sim, pPos.x, pPos.z, [
      { what: 'item', amount: 1, tier: 2, item: droppedItem },
    ]);
    if (!dropEntity) throw new Error('Expected spawned drop entity');
    dropEntity.set(Position, { x: pPos.x + 0.5, z: pPos.z });

    const countBeforePickup = inv.items.length;
    transport.dispatchCommand({ type: 'pickup_item', dropEntityId: dropEntity as number });
    const events = transport.stepFrame(noActions(), 1 / 60);

    expect(inv.items.length).toBe(countBeforePickup + 1);
    expect(inv.items.some((it) => it.id === droppedItem.id)).toBe(true);
    expect(sim.world.has(dropEntity)).toBe(false);
    expect(events.some((ev) => ev.type === 'pickup' && ev.what === 'item')).toBe(true);

    transport.dispose();
  });

  test('two local transports with identical seeds, actions, and commands step identically', () => {
    const simA = trackSim(createSim({ seed: 1337, scene: 'hub' }));
    const simB = trackSim(createSim({ seed: 1337, scene: 'hub' }));
    const transportA = createLocalSimTransport(simA);
    const transportB = createLocalSimTransport(simB);

    transportA.dispatchCommand({ type: 'grant_currencies', scrip: 100 });
    transportB.dispatchCommand({ type: 'grant_currencies', scrip: 100 });
    transportA.dispatchCommand({ type: 'respec_chassis', profileId: 'optic_marksman' });
    transportB.dispatchCommand({ type: 'respec_chassis', profileId: 'optic_marksman' });

    for (let i = 0; i < 15; i++) {
      const a = noActions();
      const b = noActions();
      if (i < 5) {
        a.moveX = 1;
        b.moveX = 1;
      }
      if (i === 6) {
        a.dodge = true;
        b.dodge = true;
      }
      const eventsA = transportA.stepFrame(a, 1 / 60);
      const eventsB = transportB.stepFrame(b, 1 / 60);

      expect(eventsA).toEqual(eventsB);
      expect(transportA.getHudSnapshot()).toEqual(transportB.getHudSnapshot());
    }

    expect(summarize(simA)).toEqual(summarize(simB));

    transportA.dispose();
    transportB.dispose();
  });

  test('reading getHudSnapshot() never mutates simulation state', () => {
    const sim = trackSim(createSim({ seed: 99, scene: 'tenement' }));
    const transport = createLocalSimTransport(sim);

    transport.stepFrame(noActions(), 1 / 60);

    const summaryBefore = JSON.stringify(summarize(sim));
    const clockBefore = { ...sim.world.get(Clock) };
    const runBefore = { ...sim.world.get(Run) };
    const invBefore = structuredClone(sim.world.get(Inventory));
    const playerEntity = sim.world.queryFirst(IsPlayer, Player, Health);
    const healthBefore = { ...playerEntity?.get(Health) };
    const playerBefore = { ...playerEntity?.get(Player) };
    const eventsBefore = JSON.stringify(sim.events);

    const snap1 = transport.getHudSnapshot();
    const snap2 = transport.getHudSnapshot();
    const snap3 = transport.getHudSnapshot();

    expect(snap1).toEqual(snap2);
    expect(snap2).toEqual(snap3);
    expect(JSON.stringify(summarize(sim))).toBe(summaryBefore);
    expect(sim.world.get(Clock)).toEqual(clockBefore);
    expect(sim.world.get(Run)).toEqual(runBefore);
    expect(sim.world.get(Inventory)).toEqual(invBefore);
    expect(playerEntity?.get(Health)).toEqual(healthBefore);
    expect(playerEntity?.get(Player)).toEqual(playerBefore);
    expect(JSON.stringify(sim.events)).toBe(eventsBefore);

    transport.dispose();
  });

  test('projects bossActive, finaleBossDefeated, and optional floor/zone resolvers cleanly', () => {
    const sim = trackSim(createSim({ seed: 303, scene: 'tenement' }));
    const transport = createLocalSimTransport(sim, {
      resolveZoneName: () => 'SECTOR 01 // CORRODED NOIR',
      resolveFloors: () => ({ floor: 2, totalFloors: 4 }),
    });

    expect(transport.getHudSnapshot().bossActive).toBe(false);
    expect(transport.getHudSnapshot().finaleBossDefeated).toBe(false);
    expect(transport.getHudSnapshot().zoneName).toBe('SECTOR 01 // CORRODED NOIR');
    expect(transport.getHudSnapshot().floor).toBe(2);
    expect(transport.getHudSnapshot().totalFloors).toBe(4);

    // Spawn an awake boss entity and mark finaleBossDefeated on the sim
    sim.world.spawn(
      Enemy({ kind: 'understudy', state: 'chase', awake: true }),
      Health({ hp: 500, max: 500 }),
    );
    (sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated = true;

    const updated = transport.getHudSnapshot();
    expect(updated.bossActive).toBe(true);
    expect(updated.finaleBossDefeated).toBe(true);

    transport.dispose();
  });

  test('dispose() stops processing commands and steps without destroying caller-owned Sim', () => {
    const sim = trackSim(createSim({ seed: 55, scene: 'hub' }));
    const transport = createLocalSimTransport(sim);

    transport.dispatchCommand({ type: 'grant_currencies', scrip: 999 });
    transport.dispose();

    const tickBefore = sim.world.get(Clock)?.tick ?? -1;
    const scripBefore = sim.world.get(Inventory)?.currencies.scrip ?? -1;

    transport.dispatchCommand({ type: 'respec_chassis', profileId: 'optic_marksman' });
    const events = transport.stepFrame(noActions(), 1 / 60);

    expect(events).toEqual([]);
    expect(sim.world.get(Clock)?.tick).toBe(tickBefore);
    expect(sim.world.get(Inventory)?.currencies.scrip).toBe(scripBefore);
    // Caller-owned sim is still intact and readable.
    expect(transport.getHudSnapshot().chassisProfileId).toBe('vanguard_breacher');
  });
});

test('Safe hub transactions reject privileged commands and preserve the clock', () => {
  const sim = trackSim(createSim({ seed: 7, scene: 'hub' }));
  const adapter = createLocalSimTransport(sim);
  const inv = sim.world.get(Inventory);
  if (!inv) throw new Error('Missing inventory');
  inv.stims = 0;
  inv.currencies.scrip = 0;
  const before = sim.world.get(Clock)?.tick;
  expect(adapter.transact({ type: 'quick_prep' })).toEqual({ id: 1, ok: false });
  expect(adapter.transact({ type: 'grant_currencies', scrip: 500 })).toEqual({ id: 2, ok: false });
  expect(inv.currencies.scrip).toBe(0);
  inv.currencies.scrip = 10000;
  expect(adapter.transact({ type: 'quick_prep' })).toEqual({ id: 3, ok: true });
  expect(inv.stims).toBeGreaterThan(0);
  expect(inv.currencies.scrip).toBeLessThan(10000);
  expect(sim.world.get(Clock)?.tick).toBe(before);
  adapter.dispose();
  expect(adapter.transact({ type: 'stash_tab', tab: 1 }).ok).toBe(false);
});

test('player input cannot grant debug rewards or perform trusted finale transitions', () => {
  const seen: string[] = [];
  const enqueue = playerCommands((command) => seen.push(command.type));
  enqueue({ type: 'grant_currencies', scrip: 1 });
  enqueue({ type: 'god_mode', on: true });
  enqueue({ type: 'finale', say: 'raise' });
  enqueue({ type: 'quick_prep' });
  expect(seen).toEqual(['quick_prep']);
});

test('paused merchant transactions check distance and funds and return each result once', () => {
  const sim = trackSim(createSim({ seed: 7, scene: 'hub' }));
  const adapter = createLocalSimTransport(sim);
  const merchant = sim.level.stations.find((s) => s.kind === 'merchant');
  const player = sim.world.queryFirst(IsPlayer, Position);
  const inv = sim.world.get(Inventory);
  if (!merchant || !player || !inv) throw Error('missing hub fixture');
  const tick = sim.world.get(Clock)?.tick;
  const buy = { type: 'buy', station: 'merchant', index: -1 } as const;
  inv.stims = 0;
  inv.currencies.scrip = 10000;
  player.set(Position, { x: merchant.x + 20, z: merchant.z });
  expect(adapter.transact(buy).ok).toBe(false);
  player.set(Position, { x: merchant.x, z: merchant.z });
  expect(adapter.transact(buy).ok).toBe(true);
  expect(inv.stims).toBe(1);
  expect(inv.currencies.scrip).toBeLessThan(10000);
  inv.currencies.scrip = 0;
  expect(adapter.transact(buy).ok).toBe(false);
  expect(adapter.transact({ type: 'grant_currencies', scrip: 1 }).ok).toBe(false);
  expect(inv.stims).toBe(1);
  expect(inv.currencies.scrip).toBe(0);
  expect(sim.world.get(Clock)?.tick).toBe(tick);
  expect(adapter.stepFrame(noActions()).filter((e) => e.type === 'vendor')).toEqual([]);
});

test('one local clock preserves replay input and reports when a move order ends', () => {
  const sim = trackSim(createSim({ seed: 7, scene: 'hub' }));
  const adapter = createLocalSimTransport(sim);
  const input = noActions();
  input.moveX = 1;
  input.moveTo = { x: 100, z: 100 };
  input.commands.push({ type: 'grant_currencies', scrip: 1 });
  const before = structuredClone(input);
  const tick = sim.world.get(Clock)?.tick ?? 0;
  const result = adapter.advance(input);
  expect(result.targetCleared).toBe(true);
  expect(input).toEqual(before);
  expect(adapter.getWorldSnapshot().tick).toBe(tick + 1);
  const saved = adapter.save();
  adapter.dispose();
  expect(() => adapter.save()).toThrow('disposed');
  expect(saved.inventory.currencies.scrip).toBe(sim.world.get(Inventory)?.currencies.scrip);
});
