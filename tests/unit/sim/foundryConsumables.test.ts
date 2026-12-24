/** `openspec/changes/outpost2-automatic-consumables`: a vial against heat, cleats against slip, no key. */
import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import {
  ACT2_ZONE_HAZARD_PROFILES,
  type Act2FoundryHazardEvent,
  type Act2FoundryHazardState,
  createAct2FoundryHazardState,
  createOutpost2HubState,
  type FoundryHazardPool,
  OUTPOST2_CONSUMABLES,
  OUTPOST2_RESTOCK_TIERS,
  parseOutpost2HubStateOrDefault,
  purchaseOutpost2Consumable,
  stepAct2FoundryHazards,
} from '../../../src/sim/systems/act2FoundryHazards';
import { CLEATS, CLEATS_ID, COOLANT, COOLANT_ID } from '../../../src/sim/systems/foundry/consumables';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Inventory, Position } from '../../../src/sim/world/traits';

const sims: Sim[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

const slick: FoundryHazardPool = {
  id: 'slick',
  kind: 'ferrofluid',
  x: 0,
  z: 0,
  baseRadius: 50,
  viscosityCoeff: 0.2,
  slipCoeff: 0.5,
  thermalPerStep: 0,
  damagePerStep: 0,
};

function forge(items: Record<string, number>, pools: FoundryHazardPool[] = []): Act2FoundryHazardState {
  const hub = createOutpost2HubState();
  hub.consumableInventory = { ...items };
  return createAct2FoundryHazardState({
    zoneId: pools.length ? 'ferrofluid_forge' : 'sodium_lightbox',
    pools,
    vents: [],
    landmarks: [],
    hub,
  });
}

function run(state: Act2FoundryHazardState, steps = 1): Act2FoundryHazardEvent[] {
  const events: Act2FoundryHazardEvent[] = [];
  for (let i = 0; i < steps; i++)
    stepAct2FoundryHazards(state, {
      playerX: 0,
      playerZ: 0,
      inputVelX: 6,
      inputVelZ: 0,
      currentVelX: 6,
      currentVelZ: 0,
      eventSink: events,
    });
  return events;
}
const count = (events: Act2FoundryHazardEvent[], type: Act2FoundryHazardEvent['type']) =>
  events.filter((e) => e.type === type).length;
const drift = (s: Act2FoundryHazardState) =>
  Math.hypot(s.lastSlipVelX, s.lastSlipVelZ) + Math.hypot(s.lastImpulseX, s.lastImpulseZ);

describe('Automatic consumables of Outpost II', () => {
  test('The counter sells exactly the two, each from its tier on', () => {
    expect(OUTPOST2_CONSUMABLES.map((c) => c.id)).toEqual([COOLANT_ID, CLEATS_ID]);
    const ids = (t: 1 | 2 | 3) => OUTPOST2_RESTOCK_TIERS[t].unlockedConsumables.map((c) => c.id);
    expect([ids(1), ids(2), ids(3)]).toEqual([
      [COOLANT_ID],
      [COOLANT_ID, CLEATS_ID],
      [COOLANT_ID, CLEATS_ID],
    ]);
    const hub = createOutpost2HubState();
    expect(purchaseOutpost2Consumable(hub, CLEATS_ID, 500).ok).toBe(false);
    for (let i = 1; i <= 4; i++)
      expect(purchaseOutpost2Consumable(hub, COOLANT_ID, 500).data.quantity).toBe(i);
    expect(purchaseOutpost2Consumable(hub, COOLANT_ID, 500).reason).toBe('stack_limit_reached');
  });

  test('A vial breaks when the rig would overheat, and one is gone', () => {
    const state = forge({ [COOLANT_ID]: 2 });
    state.thermalMeter = ACT2_ZONE_HAZARD_PROFILES.sodium_lightbox.overheatThreshold - 0.01;
    const events = run(state);
    expect(count(events, 'coolantUsed')).toBe(1);
    expect(count(events, 'thermalOverheat')).toBe(0);
    expect(state.overheated).toBe(false);
    expect(state.thermalMeter).toBeCloseTo(100 - COOLANT.heat, 1);
    expect(state.hub.consumableInventory[COOLANT_ID]).toBe(1);
  });

  test('No vial is used below the limit, and without one the rig overheats', () => {
    const cool = forge({ [COOLANT_ID]: 1 });
    cool.thermalMeter = 60;
    expect(count(run(cool, 60), 'coolantUsed')).toBe(0);
    expect(cool.hub.consumableInventory[COOLANT_ID]).toBe(1);
    const none = forge({});
    none.thermalMeter = 99.99;
    expect(count(run(none), 'thermalOverheat')).toBe(1);
  });

  test('Cleats strap on at the first slick pool and cut the drift', () => {
    const bare = forge({}, [slick]);
    const shod = forge({ [CLEATS_ID]: 1 }, [slick]);
    run(bare);
    expect(count(run(shod), 'cleatsOn')).toBe(1);
    expect(shod.hub.consumableInventory[CLEATS_ID]).toBe(0);
    expect(drift(bare)).toBeGreaterThan(0.1);
    expect(drift(shod) / drift(bare)).toBeCloseTo(1 - CLEATS.slipCut, 2);
    expect(shod.lastSpeedMultiplier).toBe(bare.lastSpeedMultiplier);
  });

  test('Cleats wear off after their time, then the next pair follows', () => {
    const state = forge({ [CLEATS_ID]: 2 }, [slick]);
    const events = run(state, CLEATS.steps);
    expect(count(events, 'cleatsOn')).toBe(1);
    expect(count(events, 'cleatsOff')).toBe(1);
    expect(count(run(state), 'cleatsOn')).toBe(1);
    expect(state.hub.consumableInventory[CLEATS_ID]).toBe(0);
  });

  test('On dry or barely slick ground and in the Outpost cleats stay in the bag', () => {
    const dry = forge({ [CLEATS_ID]: 1 });
    expect(count(run(dry, 30), 'cleatsOn')).toBe(0);
    const damp = forge({ [CLEATS_ID]: 1 }, [{ ...slick, slipCoeff: 0.08 }]);
    expect(count(run(damp, 30), 'cleatsOn')).toBe(0);
    const hub = forge({ [CLEATS_ID]: 1, [COOLANT_ID]: 1 }, [slick]);
    hub.zoneId = 'hub_foundry';
    expect(run(hub, 30)).toEqual([]);
    expect(hub.hub.consumableInventory).toEqual({ [CLEATS_ID]: 1, [COOLANT_ID]: 1 });
  });

  test('Worn cleats and counts survive saving; items that left the counter go', () => {
    const state = forge({ [CLEATS_ID]: 2, [COOLANT_ID]: 3, slag_guard_stim: 2 }, [slick]);
    run(state, 10);
    const back = parseOutpost2HubStateOrDefault(JSON.parse(JSON.stringify(state.hub)));
    expect(back.cleatSteps).toBe(state.hub.cleatSteps);
    expect(back.cleatSteps).toBeGreaterThan(0);
    expect(back.consumableInventory).toEqual({ [CLEATS_ID]: 1, [COOLANT_ID]: 3 });
  });

  test('In the game: bought at the counter, used on the floor, and told to the player', () => {
    const sim = createSim({ seed: 7, scene: 'hub', depth: 1 }) as SimInternal;
    sims.push(sim);
    const inv = sim.world.get(Inventory);
    if (!inv || !sim.act2Hazards) throw Error('no inventory or hazards');
    inv.currencies.scrip = 100;
    const buy = noActions();
    buy.commands.push({ type: 'outpost2_buy_consumable', itemId: COOLANT_ID });
    step(sim, buy);
    expect(sim.world.get(Inventory)?.currencies.scrip).toBe(75);
    expect(sim.act2Hazards.hub.consumableInventory[COOLANT_ID]).toBe(1);
    expect(JSON.stringify(toSave(sim))).toContain(COOLANT_ID);

    const floor = createSim({ seed: 7, scene: 'foundry' }) as SimInternal;
    sims.push(floor);
    if (!floor.act2Hazards) throw Error('no hazards');
    floor.act2Hazards.hub.consumableInventory[COOLANT_ID] = 1;
    floor.act2Hazards.thermalMeter = 99.99;
    step(floor, noActions());
    const at = floor.player?.get(Position);
    expect(floor.events).toContainEqual(
      expect.objectContaining({ type: 'hazard', kind: 'coolant_used', x: at?.x, z: at?.z }),
    );
    expect(floor.act2Hazards.overheated).toBe(false);
  });
});
