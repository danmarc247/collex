import type { Rng } from '../core';
import { linear, rounded, stepped } from '../core';
import type { IdSource } from '../items';
import {
  addItem,
  equip,
  exchangeSocketGem,
  findOwned,
  freezeReturns,
  generateItem,
  INVENTORY_CAPACITY,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  isItemOrSocketLocked,
  limitPurchase,
  MAX_CALIBRATION,
  MAX_STIMS,
  makePropBrick,
  maxEligibleTierForLevel,
  recomputeValue,
  removeItem,
  rerollAffix,
  scrapValue,
  type Tier,
  tierWeights,
  toggleItemLock,
  unequip,
} from '../items';
import type { StationKind } from '../level';
import type { Command } from '../world/actions';
import type { SimEvent } from '../world/events';
import type { StockEntry } from '../world/traits';
import { calibrateCost, replaceDoubledBases, stimPrice } from './pricing';
import {
  BUY_MARKUP,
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
  REDACTION_PRICE_STEP,
  REROLL_BASE,
  REROLL_PER_LEVEL,
  REROLL_TIER_MULT,
  RESTOCK_PRICE_BASE,
  SUPERVISOR_COUNT,
  SUPERVISOR_TIER,
} from './tuning';

export { type CraftRefusal, craftRefusal, TUNE_MAX_TIER } from './craftAccess';
export {
  applyLoadoutPreset,
  createEmptyLoadouts,
  LOADOUT_PRESET_COUNT,
  type LoadoutPreset,
  saveLoadoutPreset,
} from './loadouts';
export { isCalibratableItem } from './outpost';
export { restockContext } from './pricing';
export {
  type BulkScrapResult,
  bulkScrapUnlockedTier1,
  createEmptyStash,
  depositToStash,
  executeQuickPrep,
  type QuickPrepSummary,
  quickPrepSummary,
  STASH_SLOTS_PER_TAB,
  STASH_TABS,
  type StashItem,
  type StashState,
  type StashTransferFailReason,
  scrapQuote,
  selectStashTab,
  withdrawFromStash,
} from './stash';
export { GAFFER_TIER, SUPERVISOR_TIER } from './tuning';
export { calibrateCost, stimPrice };

/** The value type of the VendorStock trait. */
export interface StockShape {
  buyback?: StockEntry[];
  merchant: StockEntry[];
  gaffer: StockEntry[];
  supervisor: StockEntry[];
  gamblePrice: number;
  stimPrice: number;
  /** Price of ordering another restock; set by every restock. */
  restockPrice?: number;
  /** First id of the latest restock (stock ids are negative and only go down). */
  lowestId?: number;
}

export interface EconomyCtx {
  inv: InventoryState;
  stock: StockShape;
  rng: Rng;
  near: StationKind | '';
  events: SimEvent[];
  /** Item level and prices of the shops. */
  level: number;
  /** The character's level: the rarity ceiling. */
  characterLevel: number;
  friction: number;
}

/* ---------- prices ---------- */

export function priceOf(item: Item): number {
  return Math.max(1, Math.ceil(item.value * BUY_MARKUP));
}

export { scrapValue } from '../items';

export function rerollCost(item: Item): number {
  return Math.round(linear(REROLL_BASE, REROLL_PER_LEVEL, item.level) * REROLL_TIER_MULT[item.tier]);
}

/* ---------- restock ---------- */

const ARMOR_KINDS: readonly ItemSlot[] = ['head', 'chest', 'gloves', 'boots', 'lanyard'];

export function redactionPriceFor(level: number): number {
  return stepped(REDACTION_PRICE_BASE, REDACTION_PRICE_PER_3_LEVELS, level, REDACTION_PRICE_STEP);
}
export function gamblePrice(level: number): number {
  return rounded(GAMBLE_PRICE_BASE * linear(1, GAMBLE_PRICE_GROWTH, Math.max(1, level) - 1));
}
export function restockPrice(level: number): number {
  return rounded(RESTOCK_PRICE_BASE * linear(1, GAMBLE_PRICE_GROWTH, Math.max(1, level) - 1));
}

function pickTier(rng: Rng, ceiling: Tier): Tier {
  const tiers = ([1, 2, 3] as const).filter((t) => t <= ceiling);
  return rng.weighted(tiers, (t) => MERCHANT_TIER_WEIGHT[t]);
}

/**
 * Room for one restock's ids: up to 8 merchant entries plus up to 40 gem draws (rejected repeats
 * included) at each of the two gem vendors.
 */
const STOCK_ID_SPAN = 100;

/**
 * Stock items take ids from the stock, not from the bag, so a restock (every hub arrival, a load
 * included) leaves the bag's nextId alone and save then load reproduces it. The ids are negative,
 * so they never meet a bag id, and each restock starts below the one before, so they never repeat
 * within a run. A bought item gets the bag's next id.
 */
function stockIds(stock: StockShape): IdSource {
  const start = (stock.lowestId ?? 0) - STOCK_ID_SPAN;
  stock.lowestId = start;
  return { nextId: start };
}

/**
 * Refills all three vendors. After a death the merchant stocks mostly armour and retention gear,
 * already calibrated to taste. Nothing is above the rarity ceiling of the character's level, so the
 * two gem vendors have no stock before their tier is unlocked.
 */
export function restock(
  rng: Rng,
  stock: StockShape,
  _inv: InventoryState,
  ctx: { level: number; characterLevel: number; deaths: number },
): void {
  const level = Math.max(1, ctx.level);
  const ceiling = maxEligibleTierForLevel(ctx.characterLevel);
  const inv = stockIds(stock);
  const wares: Item[] = [];
  const count = rng.int(MERCHANT_COUNT[0], MERCHANT_COUNT[1]);
  const lean = ctx.deaths > 0;
  for (let i = 0; i < count; i++) {
    const tier = pickTier(rng, ceiling);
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
    wares.push(item);
  }
  const merchant = replaceDoubledBases(wares).map(
    (item): StockEntry => ({ item, price: priceOf(item), currency: 'scrip' }),
  );
  const lenses = GAFFER_TIER <= ceiling ? pickGems(rng, inv, 'lens', level, GAFFER_COUNT, GAFFER_TIER) : [];
  const gaffer = lenses.map((item): StockEntry => ({ item, price: priceOf(item), currency: 'scrip' }));
  const redactionPrice = redactionPriceFor(level);
  const cues =
    SUPERVISOR_TIER <= ceiling ? pickGems(rng, inv, 'cue', level, SUPERVISOR_COUNT, SUPERVISOR_TIER) : [];
  const supervisor = cues.map(
    (item): StockEntry => ({ item, price: redactionPrice, currency: 'redactions' }),
  );
  stock.merchant = merchant;
  stock.gaffer = gaffer;
  stock.supervisor = supervisor;
  stock.stimPrice = stimPrice(level);
  stock.gamblePrice = gamblePrice(level);
  stock.restockPrice = restockPrice(level);
}

/** Distinct gems of one kind (each effect at most once). */
function pickGems(
  rng: Rng,
  inv: IdSource,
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
  // Stock ids are the stock's own (negative); a bought item takes the next id of the bag.
  entry.item.id = ctx.inv.nextId++;
  limitPurchase(entry.item, entry.currency === 'scrip' ? entry.price : 0);
  addItem(ctx.inv, entry.item);
  emit(ctx, station, 'buy', entry.item);
  return true;
}

function buyback(itemId: number, ctx: EconomyCtx): boolean {
  const { stock, inv } = ctx;
  const entry = stock.buyback?.find((e) => e.item.id === itemId);
  if (ctx.near !== 'merchant' || !entry || inv.currencies.scrip < entry.price || bagFull(inv))
    return deny(ctx, 'merchant');
  inv.currencies.scrip -= entry.price;
  stock.buyback = stock.buyback?.filter((e) => e !== entry) ?? [];
  addItem(inv, entry.item);
  emit(ctx, 'merchant', 'buy', entry.item);
  return true;
}

function sell(itemId: number, ctx: EconomyCtx): boolean {
  if (ctx.near !== 'merchant') return deny(ctx, 'merchant');
  const item = ctx.inv.items.find((it) => it.id === itemId);
  if (!item) return deny(ctx, 'merchant');
  if (isItemOrSocketLocked(item)) {
    emit(ctx, 'merchant', 'denied', item);
    ctx.events.push({ type: 'bark', speaker: 'K-04', line: 'Item is locked — unlock before selling.' });
    return false;
  }
  removeItem(ctx.inv, itemId);
  ctx.inv.currencies.scrip += item.value;
  const sale: StockEntry = { item, price: item.value, currency: 'scrip' };
  ctx.stock.buyback = [sale, ...(ctx.stock.buyback ?? [])].slice(0, 10);
  emit(ctx, 'merchant', 'sell', item);
  return true;
}

/** Tier 2 or better, but never above the ceiling; Common only while nothing else is unlocked. */
function vendingTier(ctx: EconomyCtx, friction: number): Tier {
  const ceiling = maxEligibleTierForLevel(ctx.characterLevel);
  if (ceiling === 1) return 1;
  const artifact = tierWeights({ level: ctx.characterLevel, elite: false, friction })[6];
  const tiers = ([2, 3, 4, 5, 6] as const).filter((t) => t <= ceiling);
  return ctx.rng.weighted(tiers, (t) => (t === 6 ? artifact : GAMBLE_TIER_WEIGHT[t]));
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
    const tier = vendingTier(ctx, friction);
    item = generateItem(rng, inv, { level: ctx.level, tier, friction, allowExotic: true });
  }
  limitPurchase(item, ctx.stock.gamblePrice);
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
  if (isItemOrSocketLocked(item)) {
    emit(ctx, 'proptable', 'denied', item);
    ctx.events.push({ type: 'bark', speaker: 'K-04', line: 'Item is locked — unlock before scrapping.' });
    return false;
  }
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
  freezeReturns(item);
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
  if (
    !frame?.sockets ||
    !gem ||
    (gem.kind !== 'lens' && gem.kind !== 'cue') ||
    frame.locked ||
    gem.locked ||
    frame.sockets[gem.kind]?.locked
  ) {
    return deny(ctx, 'proptable');
  }
  if (!exchangeSocketGem(ctx.inv, frame.sockets, gem.kind, gem)) return deny(ctx, 'proptable');
  emit(ctx, 'proptable', 'socket', frame);
  return true;
}

function guardLockedDrop(itemId: number, ctx: EconomyCtx): boolean {
  const item = findOwned(ctx.inv, itemId);
  if (isItemOrSocketLocked(item)) {
    ctx.events.push({ type: 'bark', speaker: 'K-04', line: 'Item is locked — unlock before dropping.' });
  }
  return false;
}

export * from './outpostServices';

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
    case 'buyback':
      return buyback(cmd.itemId, ctx);
    case 'mark_junk':
    case 'clear_junk': {
      let changed = false;
      for (const item of ctx.inv.items) {
        if (cmd.type === 'mark_junk' && item.tier > cmd.through) continue;
        const mark = cmd.type === 'mark_junk' && !isItemOrSocketLocked(item);
        if (Boolean(item.junk) === mark) continue;
        item.junk = mark;
        changed = true;
      }
      return changed;
    }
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
    case 'toggle_lock':
      return toggleItemLock(ctx.inv, cmd.itemId);
    case 'drop':
      return guardLockedDrop(cmd.itemId, ctx);
    default:
      return false;
  }
}
