import { describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { recordDropForPity, tierWeights } from '../../../src/sim/items';
import { PITY_THRESHOLD } from '../../../src/sim/items/rarityPacing';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { killEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import { getSector1FloorDescent, getSector2FloorDescent } from '../../../src/sim/systems/flow';
import { ensureSector1State, ensureSector2State } from '../../../src/sim/systems/flowState';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { rarityPacingOf } from '../../../src/sim/systems/rarityProgress';
import { grantXp, xpForLevel } from '../../../src/sim/systems/rating';
import { noActions } from '../../../src/sim/world/actions';
import { Drop, Run } from '../../../src/sim/world/traits';
import { deployZone, descend, killAll, summonBoss } from '../fixtures/campaignRun';
import { must } from './helpers';

function setLevel(sim: SimInternal, level: number): void {
  const r = must(sim.world.get(Run));
  sim.world.set(Run, { ...r, level, xp: 0, xpNext: xpForLevel(level) });
}

/** Takes the items off the floor and gives their tiers. */
function takeTiers(sim: SimInternal): number[] {
  const tiers: number[] = [];
  for (const e of sim.world.query(Drop)) {
    const item = e.get(Drop)?.item;
    if (!item) continue;
    tiers.push(item.tier);
    e.destroy();
  }
  return tiers;
}

/** Kills elites one by one and gives the tiers of their items, at a fixed character level. */
function killElites(sim: SimInternal, level: number, n: number): number[] {
  const { x, z } = sim.level.start;
  const tiers: number[] = [];
  for (let i = 0; i < n; i++) {
    setLevel(sim, level);
    killEnemy(sim, spawnEnemy(sim, 'enforcer', x + 2, z, { pack: 900 + i, elite: true, level }), false);
    tiers.push(...takeTiers(sim));
  }
  return tiers;
}

/** Marks every Zone of Sectors 1 and 2 cleared, so each of them can be deployed. */
function openZones(sim: SimInternal): void {
  for (const { progress } of [ensureSector1State(sim), ensureSector2State(sim)]) {
    for (const zone of Object.values(progress.zones) as { status: string }[]) zone.status = 'cleared';
  }
}

/** Clears a Zone at `level` and gives the tiers its boss drops when it dies. */
function killZoneBoss(sim: SimInternal, zone: string, level: number): number[] {
  deployZone(sim, zone);
  for (;;) {
    killAll(sim);
    const d = must(getSector1FloorDescent(sim) ?? getSector2FloorDescent(sim));
    if (d.currentFloor >= d.totalFloors) break;
    step(sim, noActions());
    descend(sim);
  }
  const boss = summonBoss(sim);
  takeTiers(sim);
  setLevel(sim, level);
  killAll(sim, [boss]);
  return takeTiers(sim);
}

const hub = (seed = 7) => {
  const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
  openZones(sim);
  return sim;
};

describe('Deterministic Bad-Luck Pity Protection', () => {
  test('Dry-spell counter increments on missed chase tier and triggers guaranteed pity drop', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
    const start = PITY_THRESHOLD[3] - 2;
    sim.rarityPacing = { ...rarityPacingOf(sim), pity: { misses: start, chaseTier: 3 } };
    const [missed] = killElites(sim, 9, 1);
    expect(missed).toBeLessThan(3);
    expect(summarize(sim).pity).toEqual({ misses: start + 1, chaseTier: 3 });
    const [given] = killElites(sim, 9, 1);
    expect(given).toBe(3);
    expect(summarize(sim).pity).toEqual({ misses: 0, chaseTier: 3 });
  });

  test('off while only Common items can fall', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
    expect(new Set(killElites(sim, 2, 80))).toEqual(new Set([1]));
    expect(summarize(sim).pity.misses).toBe(0);
  });

  test('Pity counter resets on chase tier drop and replays identically per seed', () => {
    const play = () => {
      const first = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
      const tiers = killElites(first, 9, 40);
      const before = summarize(first).pity;
      const save = must(parseSave(JSON.parse(JSON.stringify(toSave(first)))));
      const second = createSim({ seed: 7, scene: 'tenement', save }) as SimInternal;
      expect(summarize(second).pity).toEqual(before);
      tiers.push(...killElites(second, 9, 120));
      return { tiers, pity: summarize(second).pity };
    };
    const a = play();
    expect(a.tiers).toContain(3);
    expect(play()).toEqual(a);
  });
});

describe('Boss First-Kill Guaranteed Tier Milestone', () => {
  test('First kill of a sector boss guarantees its milestone tier', () => {
    const sim = hub();
    const tiers = killZoneBoss(sim, 'amber_dew', 12);
    expect(Math.max(...tiers)).toBe(5);
    expect(summarize(sim).bossMilestones).toEqual(['inst2_foundry']);
    const save = must(parseSave(JSON.parse(JSON.stringify(toSave(sim)))));
    const loaded = createSim({ seed: 7, scene: 'hub', save }) as SimInternal;
    expect(summarize(loaded).bossMilestones).toEqual(['inst2_foundry']);
    destroySim(sim);
  });

  test('First kill below the level gate', () => {
    const sim = hub();
    expect(Math.max(...killZoneBoss(sim, 'cyanotype_vault', 5))).toBe(4);
    expect(summarize(sim).bossMilestones).toEqual(['inst1_capstone']);
    destroySim(sim);
  });

  test('Subsequent kills of the same boss still guarantee Legendary', () => {
    let withTier5 = 0;
    const seeds = [1, 2, 3, 4, 5, 6];
    for (const seed of seeds) {
      const sim = hub(seed);
      const pacing = rarityPacingOf(sim);
      sim.rarityPacing = { ...pacing, bossMilestones: { ...pacing.bossMilestones, inst2_foundry: true } };
      if (killZoneBoss(sim, 'amber_dew', 12).includes(5)) withTier5++;
      destroySim(sim);
    }
    expect(withTier5).toBe(seeds.length);
  });
});

test('a level-up that raises the ceiling is announced once', () => {
  const sim = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
  const unlocked = () => sim.events.flatMap((e) => (e.type === 'rarityUnlock' ? [e.tier] : []));
  grantXp(sim, xpForLevel(1));
  expect(unlocked()).toEqual([]);
  grantXp(sim, xpForLevel(2));
  expect(unlocked()).toEqual([2]);
  grantXp(sim, xpForLevel(3));
  expect(unlocked()).toEqual([2]);
});

// Scenario: Rank rewards
test('campaign equipment can reach Artifact for every rank and never by pity', () => {
  const weights = ([false, true, 'boss'] as const).map(
    (rank) =>
      tierWeights({
        level: 25,
        elite: rank === true,
        boss: rank === 'boss',
        friction: 0,
        campaignEliteSource: 'campaign_elite',
      })[6],
  );
  const [common = 0, elite = 0, boss = 0] = weights;
  expect(common).toBeGreaterThan(0);
  expect(elite).toBeGreaterThan(common);
  expect(boss).toBeGreaterThan(elite);
  expect(recordDropForPity({ chaseTier: 6, misses: 999 }, 1, 6).tier).toBeLessThan(6);
  for (const [zone, min] of [
    ['corroded_noir', 2],
    ['sodium_lightbox', 3],
  ] as const) {
    const sim = hub();
    openZones(sim);
    deployZone(sim, zone);
    const tiers = killElites(sim, 1, 6);
    expect(tiers.length).toBeGreaterThanOrEqual(6);
    expect(Math.min(...tiers)).toBeGreaterThanOrEqual(min);
    destroySim(sim);
  }
});
