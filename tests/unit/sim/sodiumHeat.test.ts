/** `openspec/changes/sodium-heat-fairness`: heat leaves time to fight, and warns before the meter is full. */
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { destroyLocalSession, startLocalSession } from '../../../src/game/contracts/simTransport';
import { step } from '../../../src/sim/step';
import type { Act2FoundryHazardState } from '../../../src/sim/systems/act2FoundryHazards';
import { refreshStats } from '../../../src/sim/systems/flow';
import { COOLANT_ID } from '../../../src/sim/systems/foundry/consumables';
import { HEAT_SOURCE_REACH, HEAT_WARNING } from '../../../src/sim/systems/foundry/heat';
import { getAct2HazardHudState } from '../../../src/sim/systems/foundry/hud';
import { must, type SimInternal } from '../../../src/sim/systems/internal';
import { type Command, noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Inventory, Position, Run } from '../../../src/sim/world/traits';

const SEEDS = [7, 11, 23, 42, 91];
const SECOND = 60;
const sims: SimInternal[] = [];
function leave(): void {
  for (const sim of sims.splice(0)) destroyLocalSession(sim);
}
afterEach(leave);

interface Fight {
  sim: SimInternal;
  hazards: Act2FoundryHazardState;
  at: { x: number; z: number };
  cues: string[];
}

function send(sim: SimInternal, command: Command): void {
  const actions = noActions();
  actions.commands.push(command);
  step(sim, actions);
}

/** A hero of the Zone's level in starter health, with nothing on that keeps heat or damage off. */
function enter(zone: string, level: number, seed: number): Fight {
  const sim = startLocalSession({ seed, scene: 'hub', skipPrologue: true }) as SimInternal;
  sims.push(sim);
  const bag = must(sim.world.get(Inventory));
  for (const slot of Object.keys(bag.equipped) as (keyof typeof bag.equipped)[])
    if (slot !== 'weapon') bag.equipped[slot] = null;
  send(sim, { type: 'debug_jump', destination: zone } as Command);
  sim.world.set(Run, { ...must(sim.world.get(Run)), level });
  refreshStats(sim);
  const max = must(sim.player?.get(Health)).max;
  sim.player?.set(Health, { hp: max, max });
  const { x, z } = must(sim.player?.get(Position));
  const hazards = must(sim.act2Hazards);
  expect([hazards.zoneId, sim.p.stats.resistBurnPct ?? 0]).toEqual([zone, 0]);
  return { sim, hazards, at: { x, z }, cues: [] };
}

/** Holds the spot without enemies, so only heat can hurt. Returns the health left as a share. */
function hold(fight: Fight, seconds: number): number {
  const { sim, at, cues } = fight;
  for (let i = 0; i < seconds * SECOND; i++) {
    for (const enemy of [...sim.world.query(Enemy)]) enemy.destroy();
    sim.player?.set(Position, { ...at });
    step(sim, noActions());
    for (const e of sim.events) if (e.type === 'hazard') cues.push(e.kind);
    if (sim.world.get(Run)?.flow === 'dead') return 0;
  }
  const { hp, max } = must(sim.player?.get(Health));
  return hp / max;
}

const count = (fight: Fight, cue: string) => fight.cues.filter((c) => c === cue).length;

/** One long fight per seed, second by second: health, and what happened up to then. */
function longFight(seed: number) {
  const fight = enter('sodium_lightbox', 7, seed);
  const seconds = [];
  for (let s = 1; s <= 95; s++) {
    const health = hold(fight, 1);
    const { heatWarning, overheated } = getAct2HazardHudState(fight.hazards);
    seconds.push({ s, health, heatWarning, overheated });
  }
  leave();
  return { fight, seconds };
}

describe.each(SEEDS)('heat in Sodium Lightbox, seed %i', (seed) => {
  let long: ReturnType<typeof longFight>;
  beforeAll(() => {
    long = longFight(seed);
  });

  test('a fight on one spot away from vents and pools costs no health for 60 s', () => {
    expect(long.seconds[59]).toMatchObject({ s: 60, health: 1, overheated: false });
  });

  test('a long fight still overheats', () => {
    expect(long.seconds.at(-1)?.health).toBeLessThan(1);
    expect(count(long.fight, 'thermal_overheat')).toBe(1);
  });

  test('the warning comes once, at least 15 s before the meter is full', () => {
    const warned = long.seconds.find((n) => n.heatWarning)?.s ?? 0;
    const full = long.seconds.find((n) => n.overheated)?.s ?? 0;
    expect(warned).toBeGreaterThan(0);
    expect(full - warned).toBeGreaterThanOrEqual(15);
    expect(count(long.fight, 'thermal_warning')).toBe(1);
    // Overheating has its own sign.
    expect(long.seconds.filter((n) => n.heatWarning && n.overheated)).toEqual([]);
  });

  test('away from vents and pools an overheated rig recovers within 5 s, at a price', () => {
    const fight = enter('sodium_lightbox', 7, seed);
    fight.hazards.thermalMeter = 99.99;
    hold(fight, 1);
    expect(fight.hazards.overheated).toBe(true);
    const health = hold(fight, 4);
    expect(fight.hazards.overheated).toBe(false);
    expect(health).toBeGreaterThan(0.5);
    expect(health).toBeLessThan(0.95);
  });

  test('a vial prevents overheating', () => {
    const fight = enter('sodium_lightbox', 7, seed);
    fight.hazards.hub.consumableInventory[COOLANT_ID] = 1;
    fight.hazards.thermalMeter = 95;
    expect(hold(fight, 20)).toBe(1);
    expect([count(fight, 'coolant_used'), count(fight, 'thermal_overheat')]).toEqual([1, 0]);
    expect(fight.hazards.thermalMeter).toBeLessThan(60);
  });

  // An electric arc may stand next to the pylon, so only the heat counts here.
  test('the pylon takes 90 heat away within 10 s', () => {
    const fight = enter('sodium_lightbox', 7, seed);
    const pylon = must(fight.hazards.landmarks[0]);
    fight.hazards.thermalMeter = 90;
    fight.at = { x: pylon.x, z: pylon.z };
    hold(fight, 10);
    expect(fight.hazards.thermalMeter).toBe(0);
  });

  test('in a pool, on a vent and right beside them the meter is full within 15 s', () => {
    const spots = [
      (h: Act2FoundryHazardState) => ({ from: must(h.pools[0]), off: 0 }),
      (h: Act2FoundryHazardState) => ({ from: must(h.vents[0]).spec, off: 0 }),
      (h: Act2FoundryHazardState) => {
        const pool = must(h.pools[0]);
        return { from: pool, off: pool.baseRadius + HEAT_SOURCE_REACH / 2 };
      },
    ];
    for (const spot of spots) {
      const fight = enter('sodium_lightbox', 7, seed);
      const { from, off } = spot(fight.hazards);
      fight.hazards.landmarks = [];
      fight.at = { x: from.x + off, z: from.z };
      hold(fight, 15);
      expect(count(fight, 'thermal_overheat')).toBe(1);
    }
  });

  test('the other two Zones keep a hero of their level alive for 60 s', () => {
    expect(hold(enter('ferrofluid_forge', 9, seed), 60)).toBe(1);
    expect(hold(enter('amber_dew', 11, seed), 60)).toBeGreaterThan(0.5);
  });
});

test('the warning comes again only after the rig has cooled down', () => {
  const fight = enter('sodium_lightbox', 7, 7);
  const { hazards } = fight;
  for (const heat of [HEAT_WARNING.from, HEAT_WARNING.from - 2, HEAT_WARNING.from]) {
    hazards.thermalMeter = heat;
    hold(fight, 1 / SECOND);
  }
  expect(count(fight, 'thermal_warning')).toBe(1);
  hazards.thermalMeter = HEAT_WARNING.againBelow - 1;
  hold(fight, 1 / SECOND);
  expect(getAct2HazardHudState(hazards).heatWarning).toBe(false);
  hazards.thermalMeter = HEAT_WARNING.from;
  hold(fight, 1 / SECOND);
  expect(count(fight, 'thermal_warning')).toBe(2);
});
