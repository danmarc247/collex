/** Playing at an outpost in tests: arrive with money, send one command, read the answer. */

import {
  awardOutpostStanding,
  type OutpostServiceHubId,
  STANDING_THRESHOLDS,
  type StandingTier,
} from '../../../src/sim/economy';
import { generateItem, type Item, type Tier } from '../../../src/sim/items';
import { step } from '../../../src/sim/step';
import type { SimInternal } from '../../../src/sim/systems/internal';
import type { Command } from '../../../src/sim/world/actions';
import { Run } from '../../../src/sim/world/traits';
import { actions, inv, makeSim, must, runState } from './helpers';

export const HUB_DEPTH: Record<OutpostServiceHubId, number> = {
  hub_foundry: 1,
  hub_gallery: 2,
  hub_bleach: 3,
  hub_collapse: 4,
};

export function fillPurse(sim: SimInternal): void {
  Object.assign(inv(sim).currencies, { scrip: 90_000, tape: 900, redactions: 90 });
}

/** In the outpost at this hub depth with plenty of money. */
export function atOutpost(depth: number, level = 30, seed = 7): SimInternal {
  const sim = makeSim({ seed, scene: 'hub', depth });
  sim.world.set(Run, { ...runState(sim), level });
  fillPurse(sim);
  return sim;
}

/** Runs one command and returns what the outpost answered. */
export function use(sim: SimInternal, command: Command) {
  step(sim, actions({ commands: [command] }));
  return must(sim.events.find((e) => e.type === 'outpost_service'));
}

export function raiseStanding(sim: SimInternal, hubId: OutpostServiceHubId, tier: StandingTier): void {
  awardOutpostStanding(must(sim.outpostServices), hubId, STANDING_THRESHOLDS[tier]);
}

export function give(sim: SimInternal, tier: Tier, kind: Item['kind'] = 'chest'): Item {
  const item = generateItem(sim.rng.loot, inv(sim), { kind, level: 20, tier });
  inv(sim).items.push(item);
  return item;
}

/** Everything a refusal must leave as it was: bag, money, shop and standing. */
export const holdings = (sim: SimInternal) => structuredClone([inv(sim), sim.outpostServices]);
