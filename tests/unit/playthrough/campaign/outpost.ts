/** What the scripted player does in an outpost: sells, buys what is better, fills up on stims, improves gear. */

import { calibrateCost } from '../../../../src/sim/economy';
import { ITEM_SLOTS } from '../../../../src/sim/items';
import type { Command } from '../../../../src/sim/world/actions';
import { Inventory, VendorStock } from '../../../../src/sim/world/traits';
import { equipBetter, isBetter } from './gear';
import type { ScriptedPlayer } from './scriptedPlayer';

const WALK_LIMIT_STEPS = 60 * 60;
/** Keeps this much for stims before it buys gear. */
const STIMS_KEPT = 5;

function visit(p: ScriptedPlayer, kind: 'merchant' | 'proptable'): boolean {
  const station = p.sim.level.stations.find((s) => s.kind === kind);
  if (!station) return false;
  for (let i = 0; i < WALK_LIMIT_STEPS; i++) if (p.walkTo(station.x, station.z, 1.2)) return true;
  return false;
}

const inventoryOf = (p: ScriptedPlayer) => p.sim.world.get(Inventory);

/** Sends one command and lets one step pass. */
function send(p: ScriptedPlayer, ...commands: Command[]): void {
  const pos = p.position();
  p.walkTo(pos.x, pos.z, 1, commands);
}

function wearBest(p: ScriptedPlayer): void {
  for (let i = 0; i < 40; i++) {
    const put = equipBetter(p.sim, p.weapon);
    if (put.length === 0) return;
    send(p, ...put);
  }
}

function trade(p: ScriptedPlayer): void {
  for (const item of [...(inventoryOf(p)?.items ?? [])]) send(p, { type: 'sell', itemId: item.id });
  send(p, { type: 'quick_prep' });
  for (let i = 0; i < 8; i++) {
    const inv = inventoryOf(p);
    const stock = p.sim.world.get(VendorStock);
    if (!inv || !stock) return;
    const reserve = stock.stimPrice * STIMS_KEPT;
    const index = stock.merchant.findIndex(
      ({ item, price, currency }) =>
        currency === 'scrip' && price + reserve <= inv.currencies.scrip && isBetter(p.sim, item, p.weapon),
    );
    if (index < 0) break;
    send(p, { type: 'buy', station: 'merchant', index });
    wearBest(p);
  }
}

/** Spends Tape & Bolts on the worn piece with the lowest calibration. */
function improve(p: ScriptedPlayer): void {
  for (let i = 0; i < 60; i++) {
    const inv = inventoryOf(p);
    if (!inv) return;
    const worn = ITEM_SLOTS.flatMap((slot) => inv.equipped[slot] ?? []);
    const next = worn.sort((a, b) => calibrateCost(a) - calibrateCost(b))[0];
    if (!next || calibrateCost(next) > inv.currencies.tape) return;
    send(p, { type: 'calibrate', itemId: next.id });
  }
}

/** Half of the spare gear is sold for scrip, the other half becomes Tape & Bolts. */
export function visitOutpost(p: ScriptedPlayer): void {
  wearBest(p);
  const spare = inventoryOf(p)?.items ?? [];
  const toScrap = new Set(spare.filter((_, i) => i % 2 === 1).map((i) => i.id));
  if (visit(p, 'proptable')) {
    for (const id of toScrap) send(p, { type: 'scrap', itemId: id });
    improve(p);
  }
  if (visit(p, 'merchant')) trade(p);
}
