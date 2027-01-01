import { type Entity, getStore } from 'koota';
import type { Sector2EntityMetadataContract } from '../content/contracts';
import { entityIndex, hexToWorld, worldToHex } from '../core';
import {
  ACT2_TIER4_RELIC_CATALOG,
  type Act2RewardProfileId,
  resolveAct2BossId,
  resolveAct2Tier4Relic,
  rollAct2RewardDrop,
} from '../enemies';
import {
  addItem,
  DETECTION_METRES,
  type DropRoll,
  generateItem,
  type ItemSlot,
  type LootMult,
  MAX_STIMS,
  NO_LOOT_MULT,
  RELICS,
  wholeTimes,
} from '../items';
import { PICKUP } from '../tuning';
import { isLineClear, type NavGrid, walkable } from '../world/nav';
import type { Sim } from '../world/sim';
import { Drop, Health, Player, Position, PrevPosition } from '../world/traits';
import { campaignFloorZone } from './campaignXp';
import { foundryItemTiers } from './foundryTiers';
import { emit, inventory, must, run, type SimInternal } from './internal';
import { rarityPacingOf } from './rarityProgress';
import { noteGearDrop } from './zoneRuns';

/** Auto-vacuum radius in metres for currency drops (Scrip, Alloy & Bolts, Cipher Keys). */
export const CURRENCY_VACUUM_RADIUS = 2.5;

/** How far the hero pulls in currency now, in metres: the base radius plus 0.1 m per point of detection. */
export function currencyReach(sim: Sim): number {
  return CURRENCY_VACUUM_RADIUS + detectionReach(sim as SimInternal);
}

function detectionReach(sim: SimInternal): number {
  return Math.max(0, sim.p.stats.detection ?? 0) * DETECTION_METRES;
}

/** Manual pickup radius in metres for floor gear/equipment (`what === 'item'`) drops. */
export const MANUAL_GEAR_PICKUP_RADIUS = 2.6;

function nearestWalkable(nav: NavGrid, x: number, z: number): { x: number; z: number } {
  if (walkable(nav, x, z)) return { x, z };
  const { col, row } = worldToHex(x, z);
  const maxRing = Math.max(nav.w, nav.h);
  const pt = { x: 0, z: 0 };
  let bestX = x;
  let bestZ = z;
  let bestD2 = Number.POSITIVE_INFINITY;
  for (let r = 1; r <= maxRing; r++) {
    let found = false;
    for (let dr = -r; dr <= r; dr++) {
      const rr = row + dr;
      if (rr < 0 || rr >= nav.h) continue;
      for (let dc = -r; dc <= r; dc++) {
        if (Math.abs(dr) !== r && Math.abs(dc) !== r) continue;
        const cc = col + dc;
        if (cc < 0 || cc >= nav.w) continue;
        if (nav.walk[rr * nav.w + cc] !== 1) continue;
        hexToWorld(cc, rr, pt);
        const d2 = (pt.x - x) ** 2 + (pt.z - z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestX = pt.x;
          bestZ = pt.z;
          found = true;
        }
      }
    }
    if (found) return { x: bestX, z: bestZ };
  }
  return { x, z };
}

/** Spawns drop entities scattered around a point on walkable floor and emits drop events. */
export function spawnDrops(sim: SimInternal, x: number, z: number, rolls: readonly DropRoll[]): Entity[] {
  const out: Entity[] = [];
  const rng = sim.rng.loot;
  const origin = nearestWalkable(sim.nav, x, z);
  for (const roll of rolls) {
    let px = origin.x;
    let pz = origin.z;
    for (let t = 0; t < 4; t++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0.3, PICKUP.scatter);
      const cx = origin.x + Math.sin(a) * d;
      const cz = origin.z + Math.cos(a) * d;
      if (walkable(sim.nav, cx, cz) && isLineClear(sim.nav, origin.x, origin.z, cx, cz)) {
        px = cx;
        pz = cz;
        break;
      }
    }
    // Keep the scatter draws aligned for seeded loot, but never spawn consumable stims.
    if (roll.what === 'stim') continue;
    const e = sim.world.spawn(
      Drop({ what: roll.what, amount: roll.amount, tier: roll.tier, item: roll.item, age: 0 }),
      Position({ x: px, z: pz }),
      PrevPosition({ x: px, z: pz }),
    );
    out.push(e);
    const zone = roll.item && campaignFloorZone(sim);
    if (zone && roll.item) noteGearDrop(sim, zone, roll.item.tier);
    emit(sim, {
      type: 'drop',
      entity: e as number,
      x: px,
      z: pz,
      tier: roll.tier,
      what: roll.what,
      gear: roll.item ? (roll.item.kind === 'weapon' ? 'weapon' : 'armor') : undefined,
    });
  }
  return out;
}

/**
 * Ages drops and auto-collects currency drops within CURRENCY_VACUUM_RADIUS (plus detection)
 * and stims within magnet range. Gear/equipment (`item`) drops remain strictly manual pickup.
 */
export function pickupStep(sim: SimInternal, collectScrip = true): void {
  const drops = sim.world.query(Drop, Position);
  if (drops.length === 0) return;

  const pe = sim.player;
  const posStore = getStore(sim.world, Position);
  const dropStore = getStore(sim.world, Drop);

  let canPickup = false;
  let px = 0;
  let pz = 0;
  if (pe) {
    const pRow = entityIndex(pe as number);
    const hasPos = pe.has(Position);
    const alive =
      (getStore(sim.world, Health).hp[pRow] as number) > 0 &&
      getStore(sim.world, Player).state[pRow] !== 'dead';
    if (hasPos && alive) {
      canPickup = true;
      px = posStore.x[pRow] as number;
      pz = posStore.z[pRow] as number;
    }
  }

  const stimReach = PICKUP.magnet + detectionReach(sim);
  const reach = currencyReach(sim);
  const noPickupResetDist = PICKUP.magnet + 0.4;
  const eps = 1e-6;
  const stimHiSq = (stimReach + eps) * (stimReach + eps);
  const stimLo = Math.max(0, stimReach - eps);
  const stimLoSq = stimLo * stimLo;
  const reachHiSq = (reach + eps) * (reach + eps);
  const reachLo = Math.max(0, reach - eps);
  const reachLoSq = reachLo * reachLo;
  const resetHiSq = (noPickupResetDist + eps) * (noPickupResetDist + eps);
  const resetLo = Math.max(0, noPickupResetDist - eps);
  const resetLoSq = resetLo * resetLo;

  const inv = inventory(sim.world);
  for (let i = 0; i < drops.length; i++) {
    const e = drops[i];
    if (!e) continue;
    const row = entityIndex(e as number);
    const age = (dropStore.age[row] as number) + 1;
    dropStore.age[row] = age;
    if (!canPickup || age < PICKUP.minAge) continue;

    const x = posStore.x[row] as number;
    const z = posStore.z[row] as number;
    const dx = x - px;
    const dz = z - pz;
    const distSq = dx * dx + dz * dz;

    if (sim.noPickup.has(e)) {
      if (distSq > resetHiSq || (distSq >= resetLoSq && Math.hypot(dx, dz) > noPickupResetDist)) {
        sim.noPickup.delete(e);
      }
      continue;
    }

    const what = dropStore.what[row];
    if (what === 'item' || (what === 'scrip' && !collectScrip)) continue;

    const amount = dropStore.amount[row] as number;
    if (what === 'stim') {
      if (inv.stims >= MAX_STIMS) continue;
      if (distSq > stimHiSq || (distSq >= stimLoSq && Math.hypot(dx, dz) > stimReach)) continue;
      inv.stims = Math.min(MAX_STIMS, inv.stims + amount);
    } else {
      if (distSq > reachHiSq || (distSq >= reachLoSq && Math.hypot(dx, dz) > reach)) continue;
      if (what === 'scrip') inv.currencies.scrip += amount;
      else if (what === 'tape') inv.currencies.tape += amount;
      else if (what === 'redaction') inv.currencies.redactions += amount;
      else continue;
    }

    emit(sim, { type: 'pickup', what, amount, item: dropStore.item[row] ?? null, x, z });
    sim.noPickup.delete(e);
    e.destroy();
  }
}

/**
 * Manually collects a floor gear/equipment (`what === 'item'`) drop within `radius` metres.
 * If `dropEntityId` is provided, only that drop entity is considered; otherwise the nearest
 * eligible item drop is chosen (tie-breaking deterministically by lowest entity id).
 * If inventory is full, leaves the drop on the floor and emits a bark feedback event.
 */
export function pickupNearestItemDrop(
  sim: SimInternal,
  radius = MANUAL_GEAR_PICKUP_RADIUS,
  dropEntityId?: number,
): boolean {
  const pe = sim.player;
  if (!pe) return false;
  const pp = pe.get(Position);
  const alive = must(pe.get(Health)).hp > 0 && must(pe.get(Player)).state !== 'dead';
  if (!pp || !alive) return false;

  let bestEntity: Entity | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const e of sim.world.query(Drop, Position)) {
    const d = must(e.get(Drop));
    if (d.what !== 'item' || !d.item) continue;
    if (dropEntityId !== undefined && (e as number) !== dropEntityId) continue;
    const pos = must(e.get(Position));
    const dist = Math.hypot(pos.x - pp.x, pos.z - pp.z);
    if (dist > radius) continue;
    if (
      dist < bestDist ||
      (dist === bestDist && bestEntity !== null && (e as number) < (bestEntity as number))
    ) {
      bestEntity = e;
      bestDist = dist;
    }
  }

  if (!bestEntity) return false;

  const d = must(bestEntity.get(Drop));
  const pos = must(bestEntity.get(Position));
  if (!d.item) return false;

  const inv = inventory(sim.world);
  if (!addItem(inv, d.item)) {
    emit(sim, { type: 'bark', speaker: 'K-04', line: 'Inventory full — cannot pick up gear.' });
    return false;
  }

  emit(sim, {
    type: 'pickup',
    entity: bestEntity as number,
    what: 'item',
    amount: d.amount,
    item: d.item,
    x: pos.x,
    z: pos.z,
  });
  sim.noPickup.delete(bestEntity);
  bestEntity.destroy();
  return true;
}

export interface Sector2DropRollOptions {
  readonly meta: Sector2EntityMetadataContract;
  readonly elite: boolean;
  readonly level: number;
  readonly friction: number;
  readonly scripPct?: number;
  /** See `DropContext.lootMult`. */
  readonly lootMult?: LootMult;
}

const ACT2_RELIC_BASE_BY_ID: Readonly<Record<string, string>> = {
  sodium_arbiter_visor: 'ranging_optic',
  copper_ferro_carapace: 'kevlar_rig',
  amber_crucible_lanyard: 'press_credentials',
  cobalt_leviathan_polearm: 'conduit_halberd',
};

/**
 * Deterministically rolls Foundry and boss loot from `rollAct2RewardDrop` with the simulation's
 * seeded `loot` PRNG. `foundryItemTiers` sets the rarity by the character's level.
 */
export function rollSector2Drops(sim: SimInternal, opts: Sector2DropRollOptions): DropRoll[] {
  const { meta, elite, level, friction } = opts;
  const isCapstone = meta.isCapstone || meta.archetypeId === 'cobalt_leviathan';
  const profileId: Act2RewardProfileId = isCapstone
    ? 'act2_capstone_boss'
    : meta.isBoss
      ? 'act2_zone_boss'
      : elite || meta.act2Affixes.length > 0
        ? 'act2_elite'
        : 'act2_common';

  const resolvedBossId = isCapstone ? 'cobalt_leviathan' : resolveAct2BossId(meta.bossId ?? meta.archetypeId);
  const { items, material, campaign } = opts.lootMult ?? NO_LOOT_MULT;
  const itemRolls = wholeTimes(sim.rng.loot, items);
  const materialRolls = wholeTimes(sim.rng.loot, material);
  const rewards = Array.from({ length: Math.max(itemRolls, materialRolls) }, () =>
    rollAct2RewardDrop(profileId, sim.rng.loot.int(1, 0x7ffffffe), { bossId: resolvedBossId }),
  );
  const sum = (part: 'scrip' | 'tape' | 'redactions') =>
    rewards.slice(0, materialRolls).reduce((n, reward) => n + reward[part], 0);
  const reward = {
    scrip: sum('scrip'),
    tape: sum('tape'),
    redactions: sum('redactions'),
    items: rewards.slice(0, itemRolls).flatMap((r) =>
      foundryItemTiers(sim.rng.loot, campaign ? r.items.slice(0, 1) : r.items, {
        profileId: campaign && elite ? 'act2_elite' : profileId,
        campaign,
        bossId: resolvedBossId,
        characterLevel: Math.max(1, run(sim.world).level),
        friction,
        keepGuaranteed: !rarityPacingOf(sim).bossMilestones.inst2_foundry,
      }),
    ),
  };

  const inv = inventory(sim.world);
  const rolls: DropRoll[] = [];
  const scripMult = 1 + Math.max(0, opts.scripPct ?? 0) / 100;
  const scripAmount = Math.max(1, Math.round(reward.scrip * scripMult));
  rolls.push({ what: 'scrip', amount: scripAmount, tier: 0, item: null });

  if (reward.tape > 0) {
    rolls.push({ what: 'tape', amount: reward.tape, tier: 0, item: null });
  }
  if (reward.redactions > 0) {
    rolls.push({ what: 'redaction', amount: reward.redactions, tier: 0, item: null });
  }

  const stimChance = isCapstone || meta.isBoss ? 1 : profileId === 'act2_elite' ? 0.35 : 0.1;
  if (sim.rng.loot.chance(stimChance)) {
    rolls.push({ what: 'stim', amount: 1, tier: 0, item: null });
  }

  for (const entry of reward.items) {
    const relicMeta = entry.relicId
      ? (resolveAct2Tier4Relic(entry.relicId) ?? ACT2_TIER4_RELIC_CATALOG.find((r) => r.id === entry.relicId))
      : undefined;
    const slot: ItemSlot | undefined = relicMeta ? relicMeta.slot : undefined;
    const baseId = relicMeta ? ACT2_RELIC_BASE_BY_ID[relicMeta.id] : undefined;
    const weaponClass = relicMeta?.id === 'cobalt_leviathan_polearm' ? 'halberd' : undefined;
    const item = generateItem(sim.rng.loot, inv, {
      tier: entry.tier,
      level: Math.max(1, Math.round(level)),
      kind: slot,
      weaponClass,
      base: baseId,
      friction,
    });
    if (relicMeta) {
      const base = RELICS.find((relic) => relic.name === item.name);
      item.flavor = base ? item.flavor.replace(base.flavor, relicMeta.flavor) : relicMeta.flavor;
      item.name = relicMeta.name;
    }
    rolls.push({ what: 'item', amount: 1, tier: item.tier, item });
  }

  return rolls;
}
