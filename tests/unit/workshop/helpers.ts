import { createRng } from '../../../src/sim/core';
import type { SimInternal } from '../../../src/sim/create';
import {
  commitWorkshop,
  previewWorkshop,
  type WorkshopOrder,
  type WorkshopPreview,
} from '../../../src/sim/economy';
import {
  AFFIX_BY_ID,
  type Affix,
  generateItem,
  type InventoryState,
  type Item,
  type ItemSlot,
  makeAffix,
  recomputeValue,
  starterInventory,
  type Tier,
} from '../../../src/sim/items';
import { step } from '../../../src/sim/step';
import { actions, inv, makeSim, must, placePlayer } from '../sim/helpers';

export const RICH = { scrip: 100_000, tape: 10_000, redactions: 50 };

export function richBag(currencies = RICH): InventoryState {
  const bag = starterInventory(createRng(1));
  Object.assign(bag.currencies, currencies);
  return bag;
}

export function affix(id: string, level: number, seed = 1): Affix {
  return makeAffix(createRng(seed), must(AFFIX_BY_ID.get(id)), level);
}

export interface GearOptions {
  level?: number;
  seed?: number;
  /** Replaces the rolled affixes. */
  affixes?: readonly string[];
}

/** Puts a new piece of gear into the bag. */
export function gear(bag: InventoryState, kind: ItemSlot, tier: Tier, o: GearOptions = {}): Item {
  const { level = 12, seed = 1 } = o;
  const item = generateItem(createRng(seed), bag, { level, tier, kind, friction: tier === 6 ? 60 : 0 });
  if (o.affixes) item.affixes = o.affixes.map((id, i) => affix(id, level, i + 1));
  recomputeValue(item);
  bag.items.push(item);
  return item;
}

/** Preview and confirm, the way the panel does it. */
export function confirm(bag: InventoryState, order: WorkshopOrder): WorkshopPreview {
  const preview = previewWorkshop(bag, order);
  const done = commitWorkshop(bag, order, preview.token);
  if ((preview.refusal === null) !== (done !== null)) throw new Error('commit and preview disagree');
  return preview;
}

/** Hub sim with the hero at the Reforge Terminal and a full purse. */
export function atTerminal(): SimInternal {
  const sim = makeSim();
  const at = must(sim.level.stations.find((s) => s.kind === 'dubbing'));
  placePlayer(sim, at.x + 1, at.z);
  Object.assign(inv(sim).currencies, RICH);
  step(sim, actions());
  return sim;
}

/** Sends the order through step() with the token of its preview. Returns the vendor actions of that step. */
export function send(sim: SimInternal, order: WorkshopOrder, token = previewWorkshop(inv(sim), order).token) {
  step(sim, actions({ commands: [{ type: 'workshop', order, token }] }));
  return sim.events.flatMap((e) => (e.type === 'vendor' ? [e.action] : []));
}
