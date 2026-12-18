import type { Command } from '../actions';
import type { SimEvent } from '../events';
import {
  addItem,
  equip,
  findOwned,
  generateItem,
  MAX_CALIBRATION,
  makeGem,
  makePropBrick,
  recomputeValue,
  removeItem,
  rerollAffix,
  SCRAP_PER_LEVEL,
  TIER_SCRAP,
  tierWeights,
  unequip,
} from '../items';
import {
  INVENTORY_CAPACITY,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  MAX_STIMS,
  type Tier,
} from '../items/types';
import type { StationKind } from '../level/schema';
import type { Rng } from '../rng';
import type { StockEntry } from '../traits';
import {
  BUY_MARKUP,
  CALIBRATE_BASE,
  CALIBRATE_STEP,
  DEATH_ARMOR_BIAS,
  DEATH_MAX_CALIBRATION,
  GAFFER_COUNT,
  GAFFER_TIER,
  GAMBLE_BRICK_CHANCE,
  GAMBLE_PRICE_BASE,
  GAMBLE_PRICE_GROWTH,
  GAMBLE_TIER_WEIGHT,
  MERCHANT_COUNT,
  MERCHANT_TIER_WEIGHT,
  REDACTION_PRICE_BASE,
  REDACTION_PRICE_PER_3_LEVELS,
  REROLL_BASE,
  REROLL_PER_LEVEL,
  REROLL_TIER_MULT,
  RESOCKET_BASE,
  RESOCKET_PER_LEVEL,
  STIM_PRICE_BASE,
  STIM_PRICE_GROWTH,
  STRIP_PAINT_BASE,
  STRIP_PAINT_CELLS_PER_TAPE,
  SUPERVISOR_COUNT,
  SUPERVISOR_TIER,
} from './tuning';

const PAINT_VOID = 7;

/** The value type of the VendorStock trait. */
export interface StockShape {
  merchant: StockEntry[];
  gaffer: StockEntry[];
  supervisor: StockEntry[];
  gamblePrice: number;
  stimPrice: number;
}

export interface EconomyCtx {
  inv: InventoryState;
  stock: StockShape;
  rng: Rng;
  near: StationKind | '';
  events: SimEvent[];
  level: number;
  friction: number;
  /** Paint cells of the current level (one byte per cell). Needed for Strip Paint. */
  paint?: Uint8Array;
}

/* ---------- prices ---------- */

export function priceOf(item: Item): number {
  return Math.max(1, Math.ceil(item.value * BUY_MARKUP));
}

export function scrapValue(item: Item): number {
  const level = Math.max(1, item.level);
  return Math.max(1, Math.round((1 + SCRAP_PER_LEVEL * level) * TIER_SCRAP[item.tier]) + item.calibration);
}

export function calibrateCost(item: Item): number {
  return Math.max(1, Math.round((CALIBRATE_BASE + item.level) * (1 + CALIBRATE_STEP * item.calibration)));
}

export function rerollCost(item: Item): number {
  return Math.round((REROLL_BASE + REROLL_PER_LEVEL * item.level) * REROLL_TIER_MULT[item.tier]);
}

export function resocketCost(item: Item): number {
  return Math.round((RESOCKET_BASE + RESOCKET_PER_LEVEL * item.level) * REROLL_TIER_MULT[item.tier]);
}

/** Cells that Strip Paint would clear (every painted cell except VOID). */
export function paintedCells(paint: Uint8Array): number {
  let n = 0;
  for (const c of paint) if (c !== 0 && c !== PAINT_VOID) n++;
  return n;
}

export function stripPaintCost(cells: number): number {
  return STRIP_PAINT_BASE + Math.ceil(cells / STRIP_PAINT_CELLS_PER_TAPE);
}

/* ---------- restock ---------- */

const ARMOR_KINDS: readonly ItemSlot[] = ['head', 'chest', 'gloves', 'boots', 'lanyard'];

function stimPrice(level: number): number {
  return Math.round(STIM_PRICE_BASE * (1 + STIM_PRICE_GROWTH * (Math.max(1, level) - 1)));
}
function gamblePrice(level: number): number {
  return Math.round(GAMBLE_PRICE_BASE * (1 + GAMBLE_PRICE_GROWTH * (Math.max(1, level) - 1)));
}

function pickTier(rng: Rng): Tier {
  const tiers: (1 | 2 | 3)[] = [1, 2, 3];
  return rng.weighted(tiers, (t) => MERCHANT_TIER_WEIGHT[t]);
}

/**
 * Refills all three vendors. After a death the merchant stocks mostly armour and retention gear,
 * already calibrated to taste.
 */
export function restock(
  rng: Rng,
  stock: StockShape,
  inv: InventoryState,
  ctx: { level: number; deaths: number },
): void {
  const level = Math.max(1, ctx.level);
  const merchant: StockEntry[] = [];
  const count = rng.int(MERCHANT_COUNT[0], MERCHANT_COUNT[1]);
  const lean = ctx.deaths > 0;
  for (let i = 0; i < count; i++) {
    const tier = pickTier(rng);
    let item: Item;
    if (i === 0) {
      item = generateItem(rng, inv, { level, tier, kind: 'weapon' });
    } else {
      const kinds: ItemSlot[] = ['weapon', ...ARMOR_KINDS];
      const kind = rng.weighted(kinds, (k) => (k === 'weapon' ? 1.5 : lean ? DEATH_ARMOR_BIAS : 1));
      item = generateItem(rng, inv, { level, tier, kind });
      if (lean && kind !== 'weapon') {
        item.calibration = Math.min(ctx.deaths, DEATH_MAX_CALIBRATION);
        recomputeValue(item);
      }
    }
    merchant.push({ item, price: priceOf(item), currency: 'scrip' });
  }
  const gaffer = pickGems(rng, inv, 'lens', level, GAFFER_COUNT, GAFFER_TIER).map(
    (item): StockEntry => ({ item, price: priceOf(item), currency: 'scrip' }),
  );
  const redactionPrice = REDACTION_PRICE_BASE + Math.floor(level / 3) * REDACTION_PRICE_PER_3_LEVELS;
  const supervisor = pickGems(rng, inv, 'cue', level, SUPERVISOR_COUNT, SUPERVISOR_TIER).map(
    (item): StockEntry => ({ item, price: redactionPrice, currency: 'redactions' }),
  );
  stock.merchant = merchant;
  stock.gaffer = gaffer;
  stock.supervisor = supervisor;
  stock.stimPrice = stimPrice(level);
  stock.gamblePrice = gamblePrice(level);
}

/** Distinct gems of one kind (each effect at most once). */
function pickGems(
  rng: Rng,
  inv: InventoryState,
  kind: 'lens' | 'cue',
  level: number,
  range: [number, number],
  tier: Tier,
): Item[] {
  const count = rng.int(range[0], range[1]);
  const out: Item[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (out.length < count && guard++ < 40) {
    const gem = generateItem(rng, inv, { level, tier, kind });
    if (seen.has(gem.base)) continue;
    seen.add(gem.base);
    out.push(gem);
  }
  return out;
}

/* ---------- commands ---------- */

function emit(
  ctx: EconomyCtx,
  station: StationKind,
  action: Extract<SimEvent, { type: 'vendor' }>['action'],
  item: Item | null,
): void {
  ctx.events.push({ type: 'vendor', station, action, item });
}

function deny(ctx: EconomyCtx, station: StationKind): false {
  emit(ctx, station, 'denied', null);
  return false;
}

function bagFull(inv: InventoryState): boolean {
  return inv.items.length >= INVENTORY_CAPACITY;
}

export function buyStim(ctx: EconomyCtx): boolean {
  const { inv, stock } = ctx;
  if (ctx.near !== 'merchant') return deny(ctx, 'merchant');
  if (inv.stims >= MAX_STIMS || inv.currencies.scrip < stock.stimPrice) return deny(ctx, 'merchant');
  inv.currencies.scrip -= stock.stimPrice;
  inv.stims += 1;
  emit(ctx, 'merchant', 'buy', null);
  return true;
}

function buy(cmd: Extract<Command, { type: 'buy' }>, ctx: EconomyCtx): boolean {
  const station = cmd.station;
  if (station !== 'merchant' && station !== 'gaffer' && station !== 'supervisor') return deny(ctx, station);
  if (cmd.index === -1) return station === 'merchant' ? buyStim(ctx) : deny(ctx, station);
  if (ctx.near !== station) return deny(ctx, station);
  const entry = ctx.stock[station][cmd.index];
  if (!entry || ctx.inv.currencies[entry.currency] < entry.price || bagFull(ctx.inv))
    return deny(ctx, station);
  ctx.inv.currencies[entry.currency] -= entry.price;
  ctx.stock[station].splice(cmd.index, 1);
  addItem(ctx.inv, entry.item);
  emit(ctx, station, 'buy', entry.item);
  return true;
}

function sell(itemId: number, ctx: EconomyCtx): boolean {
  if (ctx.near !== 'merchant') return deny(ctx, 'merchant');
  const item = removeItem(ctx.inv, itemId);
  if (!item) return deny(ctx, 'merchant');
  ctx.inv.currencies.scrip += item.value;
  emit(ctx, 'merchant', 'sell', item);
  return true;
}

function gamble(ctx: EconomyCtx): boolean {
  const { inv, rng } = ctx;
  if (ctx.near !== 'vending') return deny(ctx, 'vending');
  if (inv.currencies.scrip < ctx.stock.gamblePrice || bagFull(inv)) return deny(ctx, 'vending');
  inv.currencies.scrip -= ctx.stock.gamblePrice;
  let item: Item;
  if (rng.chance(GAMBLE_BRICK_CHANCE)) {
    item = makePropBrick(rng, inv, ctx.level);
  } else {
    const friction = Math.max(0, Math.min(100, ctx.friction));
    const w = tierWeights({ level: ctx.level, elite: false, friction });
    const tiers: Tier[] = [2, 3, 4, 5, 6];
    const tier = rng.weighted(tiers, (t) => (t === 6 ? w[6] : GAMBLE_TIER_WEIGHT[t as 2 | 3 | 4 | 5]));
    item = generateItem(rng, inv, { level: ctx.level, tier, friction, allowExotic: true });
  }
  addItem(inv, item);
  emit(ctx, 'vending', 'gamble', item);
  return true;
}

function isGear(item: Item): boolean {
  return (ITEM_SLOTS as readonly string[]).includes(item.kind);
}

function scrap(itemId: number, ctx: EconomyCtx): boolean {
  if (ctx.near !== 'proptable') return deny(ctx, 'proptable');
  const item = ctx.inv.items.find((it) => it.id === itemId);
  if (!item) return deny(ctx, 'proptable');
  removeItem(ctx.inv, itemId);
  ctx.inv.currencies.tape += item.kind === 'prop' ? 1 : scrapValue(item);
  emit(ctx, 'proptable', 'scrap', item);
  return true;
}

function calibrate(itemId: number, ctx: EconomyCtx): boolean {
  if (ctx.near !== 'proptable') return deny(ctx, 'proptable');
  const item = findOwned(ctx.inv, itemId);
  if (!item || !isGear(item) || item.calibration >= MAX_CALIBRATION) return deny(ctx, 'proptable');
  const cost = calibrateCost(item);
  if (ctx.inv.currencies.tape < cost) return deny(ctx, 'proptable');
  ctx.inv.currencies.tape -= cost;
  item.calibration += 1;
  recomputeValue(item);
  emit(ctx, 'proptable', 'calibrate', item);
  return true;
}

function reroll(itemId: number, affixIndex: number, ctx: EconomyCtx): boolean {
  if (ctx.near !== 'dubbing') return deny(ctx, 'dubbing');
  const item = findOwned(ctx.inv, itemId);
  if (!item || !isGear(item) || !item.affixes[affixIndex]) return deny(ctx, 'dubbing');
  const cost = rerollCost(item);
  if (ctx.inv.currencies.scrip < cost) return deny(ctx, 'dubbing');
  if (!rerollAffix(ctx.rng, item, affixIndex)) return deny(ctx, 'dubbing');
  ctx.inv.currencies.scrip -= cost;
  emit(ctx, 'dubbing', 'reroll', item);
  return true;
}

function socket(frameId: number, gemId: number, ctx: EconomyCtx): boolean {
  if (ctx.near !== 'proptable') return deny(ctx, 'proptable');
  const frame = findOwned(ctx.inv, frameId);
  const gem = ctx.inv.items.find((it) => it.id === gemId);
  if (!frame?.sockets || !gem || (gem.kind !== 'lens' && gem.kind !== 'cue')) return deny(ctx, 'proptable');
  const old = frame.sockets[gem.kind];
  removeItem(ctx.inv, gemId);
  frame.sockets[gem.kind] = gem;
  if (old) addItem(ctx.inv, old);
  emit(ctx, 'proptable', 'socket', frame);
  return true;
}

function stripPaint(ctx: EconomyCtx): boolean {
  if (ctx.near !== 'proptable' || !ctx.paint) return deny(ctx, 'proptable');
  const cells = paintedCells(ctx.paint);
  if (cells === 0) return deny(ctx, 'proptable');
  const cost = stripPaintCost(cells);
  if (ctx.inv.currencies.tape < cost) return deny(ctx, 'proptable');
  ctx.inv.currencies.tape -= cost;
  for (let i = 0; i < ctx.paint.length; i++) if (ctx.paint[i] !== PAINT_VOID) ctx.paint[i] = 0;
  emit(ctx, 'proptable', 'stripPaint', null);
  ctx.events.push({ type: 'paintStripped', cells });
  return true;
}

function resocket(frameId: number, ctx: EconomyCtx): boolean {
  if (ctx.near !== 'proptable') return deny(ctx, 'proptable');
  const frame = findOwned(ctx.inv, frameId);
  const sk = frame?.sockets;
  if (!frame || !sk || (!sk.lens && !sk.cue)) return deny(ctx, 'proptable');
  const cost = resocketCost(frame);
  if (ctx.inv.currencies.tape < cost) return deny(ctx, 'proptable');
  ctx.inv.currencies.tape -= cost;
  for (const kind of ['lens', 'cue'] as const) {
    const old = sk[kind];
    if (old) sk[kind] = makeGem(ctx.rng, ctx.inv, kind, old.level, old.tier);
  }
  recomputeValue(frame);
  emit(ctx, 'proptable', 'resocket', frame);
  return true;
}

/** Applies one economy command. Returns true when state changed; other commands return false untouched. */
export function applyEconomyCommand(cmd: Command, ctx: EconomyCtx): boolean {
  switch (cmd.type) {
    case 'equip': {
      const item = ctx.inv.items.find((it) => it.id === cmd.itemId);
      if (!item || !equip(ctx.inv, cmd.itemId)) return false;
      ctx.events.push({ type: 'equip', item });
      return true;
    }
    case 'unequip':
      return unequip(ctx.inv, cmd.slot);
    case 'buy':
      return buy(cmd, ctx);
    case 'sell':
      return sell(cmd.itemId, ctx);
    case 'gamble':
      return gamble(ctx);
    case 'scrap':
      return scrap(cmd.itemId, ctx);
    case 'calibrate':
      return calibrate(cmd.itemId, ctx);
    case 'reroll':
      return reroll(cmd.itemId, cmd.affixIndex, ctx);
    case 'socket':
      return socket(cmd.frameId, cmd.gemId, ctx);
    case 'stripPaint':
      return stripPaint(ctx);
    case 'resocket':
      return resocket(cmd.frameId, ctx);
    default:
      return false;
  }
}
