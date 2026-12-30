import { createRng, deriveSeed, type Rng, type SkillId } from '../core';
import { ACTION_GEAR, applyActionGear } from './actionGear';
import { affixPool } from './affixes';
import type { AffixDef, AffixGroup } from './affixTypes';
import { BASE_BY_ID, type BaseDef, basesFor, GEMS, type GemDef, PROP_BRICK_BASE } from './bases';
import {
  BRICK_NAME,
  BRICK_TELLS,
  CREW_CODES,
  GEM_TELLS,
  RELICS,
  type RelicDef,
  T2_PREFIXES,
  T3_PREFIXES,
  T5_PREFIXES,
  T6_PREFIXES,
  TELLS,
} from './flavor';
import { artifactAffixes, fixArtifact, normalRange } from './gearBudget';
import { peakRollOf } from './rarityRoles';
import { withResistance } from './resistRoll';
import { rollTierRole } from './rollTierRole';
import { computeValue } from './stats';
import { rollTier } from './tier';
import {
  clampLevel,
  EXOTIC_WEIGHT,
  KIND_WEIGHTS,
  LEVEL_SCALED_STATS,
  levelScale,
  PARADOX_COUNT,
  PARADOX_FACTOR,
  TIER_STAT_MULT,
  type TierTable,
} from './tuning';
import type { Affix, InventoryState, Item, ItemKind, ItemSlot, Stats, Tier, WeaponClass } from './types';
import { ITEM_SLOTS, STAT_KEYS } from './types';
import { settleWorkshop } from './workshopRules';

export interface GenOptions {
  tier?: Tier;
  level: number;
  kind?: ItemKind;
  weaponClass?: WeaponClass;
  /** 0..100. Tier 6 is only possible above 0. */
  friction?: number;
  /** Allow the exotic Prop-Tool base at any tier (vending machine). */
  allowExotic?: boolean;
  /** Force a base id (starter kit, tests). */
  base?: string;
  /** Make exactly this tier 4 relic. */
  relic?: RelicDef;
}

const NORMAL_CLASSES: readonly WeaponClass[] = ['halberd', 'baton', 'shotgun', 'rifle'];

const WEAPON_PRIMARY_SKILL: Record<WeaponClass, SkillId> = {
  halberd: 'rebar_sweep',
  baton: 'arc_discharge',
  shotgun: 'pneumatic_breach',
  rifle: 'rail_overwatch',
  proptool: 'sodium_flare',
};

const WEAPON_SECONDARY_SKILLS: Record<WeaponClass, readonly SkillId[]> = {
  halberd: [
    'sodium_flare',
    'hydraulic_surge',
    'arc_discharge',
    'cryo_vent',
    'telemetry_ping',
    'void_shutter',
    'rig_overclock',
  ],
  baton: [
    'telemetry_ping',
    'hydraulic_surge',
    'sodium_flare',
    'void_shutter',
    'cryo_vent',
    'rig_overclock',
    'return_policy',
    'capacitor_overdrive',
  ],
  shotgun: [
    'sodium_flare',
    'cryo_vent',
    'arc_discharge',
    'hydraulic_surge',
    'void_shutter',
    'rig_overclock',
    'slurry_trench',
  ],
  rifle: [
    'telemetry_ping',
    'void_shutter',
    'cryo_vent',
    'sodium_flare',
    'arc_discharge',
    'hydraulic_surge',
    'rail_lock',
  ],
  proptool: [
    'void_shutter',
    'arc_discharge',
    'cryo_vent',
    'telemetry_ping',
    'hydraulic_surge',
    'rig_overclock',
    'capacitor_overdrive',
  ],
};

const ARMOR_UTILITY_SKILLS: Record<Exclude<ItemSlot, 'weapon'>, readonly [SkillId, ...SkillId[]]> = {
  head: ['cryo_vent', 'telemetry_ping', 'void_shutter', 'rail_lock'],
  chest: ['rig_overclock', 'sodium_flare', 'cryo_vent', 'capacitor_overdrive'],
  gloves: ['void_shutter', 'sodium_flare', 'arc_discharge', 'return_policy'],
  boots: ['hydraulic_surge', 'void_shutter', 'slurry_trench'],
  lanyard: ['telemetry_ping', 'rig_overclock', 'void_shutter'],
};

/** Crafting keeps a rolled skill and adds one when a promotion crosses the Rare threshold. */
export function ensureGearAction(item: Item, base: BaseDef): void {
  if (item.tier < 3 || item.grantedSkills?.length) return;
  item.grantedSkills = [
    base.kind === 'weapon'
      ? WEAPON_PRIMARY_SKILL[base.weaponClass ?? 'baton']
      : ARMOR_UTILITY_SKILLS[base.kind][0],
  ];
}

function rollGrantedSkills(rng: Rng, kind: ItemSlot, wc: WeaponClass | null, tier: Tier): SkillId[] {
  if (kind === 'weapon') {
    const weaponClass: WeaponClass = wc ?? 'baton';
    const primary = WEAPON_PRIMARY_SKILL[weaponClass];
    if (tier <= 2) return [primary];
    const targetCount =
      tier === 3 ? rng.int(1, 2) : tier === 4 ? rng.int(2, 3) : rng.int(tier === 6 ? 3 : 2, 4);
    const out: SkillId[] = [primary];
    const pool = WEAPON_SECONDARY_SKILLS[weaponClass].filter((id) => id !== primary);
    while (out.length < targetCount && pool.length > 0) {
      const picked = rng.pick(pool);
      pool.splice(pool.indexOf(picked), 1);
      out.push(picked);
    }
    return out;
  }
  if (tier < 3) return [];
  const chance = tier >= 5 ? 0.85 : tier === 4 ? 0.7 : 0.5;
  // Keep the old chance draw and only consume a pick when the old roll did.
  if (!rng.chance(chance)) return [];
  return [rng.pick(ARMOR_UTILITY_SKILLS[kind])];
}

export function fill(rng: Rng, template: string, vars: Record<string, string> = {}): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => {
    if (key in vars) return vars[key] as string;
    switch (key) {
      case 'n':
      case 'n2':
        return String(rng.int(1000, 9999));
      case 'k':
        return rng.pick(CREW_CODES);
      case 't':
        return String(rng.int(2, 40));
      default:
        return m;
    }
  });
}

/** Level 1 roll scaled to the item level, integer, at least 1. */
function rollValue(rng: Rng, def: AffixDef, level: number, paradox: boolean): number {
  const scale = levelScale(level, def.perLevel);
  if (paradox) {
    return Math.max(1, Math.round(def.max * scale * rng.range(PARADOX_FACTOR[0], PARADOX_FACTOR[1])));
  }
  return Math.max(1, Math.round(rng.range(def.min, def.max) * scale));
}

export function makeAffix(rng: Rng, def: AffixDef, level: number): Affix {
  const paradox = def.group === 'paradox';
  return { id: def.id, stat: def.stat, value: rollValue(rng, def, level, paradox), paradox };
}

function pickDistinct(rng: Rng, pool: AffixDef[], count: number, taken: Set<string>): AffixDef[] {
  const out: AffixDef[] = [];
  const left = pool.filter((d) => !taken.has(d.id));
  while (out.length < count && left.length > 0) {
    const d = rng.pick(left);
    left.splice(left.indexOf(d), 1);
    taken.add(d.id);
    out.push(d);
  }
  return out;
}

// Keep the campaign loot stream stable: candidate draws also determine later
// bases, skill grants and drop tiers. Selection uses only the item's own seed.
const CANDIDATES: Record<Tier, [number, number]> = {
  1: [0, 0],
  2: [1, 2],
  3: [3, 4],
  4: [3, 4],
  5: [4, 5],
  6: [5, 6],
};

function rollCandidates(
  rng: Rng,
  kind: ItemSlot,
  wc: WeaponClass | null,
  tier: Tier,
  level: number,
): Affix[] {
  const [lo, hi] = CANDIDATES[tier];
  const count = rng.int(lo, hi);
  const taken = new Set<string>();
  const defs: AffixDef[] = [];
  const pool = (groups?: readonly AffixGroup[]) => affixPool(kind, wc, tier, groups);

  if (tier === 3 || tier === 5 || tier === 6) {
    defs.push(...pickDistinct(rng, pool(['refund']), 1, taken));
  }
  if (tier === 6) {
    const n = rng.int(PARADOX_COUNT[0], PARADOX_COUNT[1]);
    defs.push(...pickDistinct(rng, affixPool(kind, wc, 6, ['paradox']), n, taken));
  }
  defs.push(...pickDistinct(rng, tier === 2 ? pool(['flat', 'plain']) : pool(), count - defs.length, taken));
  return defs.map((d) => makeAffix(rng, d, level));
}

/** Level and tier scaled base stats of a base def. Simulations pass another tier table to compare it. */
export function scaledBaseStats(
  def: BaseDef,
  level: number,
  tier: Tier,
  table: TierTable = TIER_STAT_MULT,
): Stats {
  const out: Stats = {};
  const mult = levelScale(level) * table[tier];
  for (const k of STAT_KEYS) {
    const v = def.stats[k];
    if (v === undefined) continue;
    out[k] = LEVEL_SCALED_STATS.includes(k) ? Math.max(1, Math.round(v * mult)) : v;
  }
  return out;
}

function pickKind(rng: Rng): ItemSlot {
  return rng.weighted(KIND_WEIGHTS, (e) => e[1])[0];
}

function pickBase(rng: Rng, kind: ItemSlot, tier: Tier, opts: GenOptions): BaseDef {
  if (opts.base) {
    const forced = BASE_BY_ID.get(opts.base);
    if (forced && forced.kind === kind) return forced;
  }
  let wc: WeaponClass | null = null;
  if (kind === 'weapon') {
    const exoticOk = tier >= 5 || opts.allowExotic === true;
    if (opts.weaponClass) wc = opts.weaponClass;
    else {
      const classes: WeaponClass[] = [...NORMAL_CLASSES];
      if (exoticOk) classes.push('proptool');
      wc = rng.weighted(classes, (c) => (c === 'proptool' ? EXOTIC_WEIGHT : 1));
    }
  }
  return rng.pick(basesFor(kind, wc, tier >= 5 || opts.allowExotic === true));
}

function pickRelic(rng: Rng, kind: ItemSlot, opts: GenOptions): RelicDef {
  const exoticOk = opts.allowExotic === true || opts.weaponClass === 'proptool' || opts.base !== undefined;
  let list = RELICS.filter((r) => {
    const b = BASE_BY_ID.get(r.base);
    return (
      b !== undefined &&
      b.kind === kind &&
      (!opts.weaponClass || b.weaponClass === opts.weaponClass) &&
      (exoticOk || !b.exotic)
    );
  });
  if (opts.base) {
    const forced = list.filter((r) => r.base === opts.base);
    if (forced.length > 0) list = forced;
  }
  if (list.length === 0) {
    // No relic for this slot and class: fall back to any relic of the slot.
    list = RELICS.filter((r) => {
      const b = BASE_BY_ID.get(r.base);
      return b !== undefined && b.kind === kind && (exoticOk || !b.exotic);
    });
  }
  return rng.pick(list);
}

/** Where new item ids come from: the bag's counter, or a vendor stock's own counter. */
export type IdSource = Pick<InventoryState, 'nextId'>;

export function makePropBrick(rng: Rng, inv: IdSource, level: number): Item {
  const id = inv.nextId++;
  return {
    id,
    kind: 'prop',
    base: PROP_BRICK_BASE,
    name: BRICK_NAME,
    tier: 1,
    level: clampLevel(level),
    weaponClass: null,
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: rng.pick(BRICK_TELLS),
    value: 0,
  };
}

export function makeGem(
  rng: Rng,
  inv: IdSource,
  kind: 'lens' | 'cue',
  level: number,
  tier: Tier,
  defId?: string,
): Item {
  const id = inv.nextId++;
  const lv = clampLevel(level);
  const candidates = GEMS.filter((g) => g.kind === kind);
  const def: GemDef = (defId ? candidates.find((g) => g.id === defId) : undefined) ?? rng.pick(candidates);
  const stats: Stats = {
    [def.stat.key]: Math.max(1, Math.round(def.stat.base + def.stat.perLevel * (lv - 1))),
  };
  const item: Item = {
    id,
    kind,
    base: def.id,
    name: def.name,
    tier,
    level: lv,
    weaponClass: null,
    stats,
    affixes: [],
    effects: [def.effect],
    sockets: null,
    calibration: 0,
    flavor: fill(rng, rng.pick(GEM_TELLS[kind] ?? [])),
    value: 0,
  };
  item.value = computeValue(item);
  return item;
}

export function generateItem(rng: Rng, inv: IdSource, opts: GenOptions): Item {
  const level = clampLevel(opts.level);
  if (opts.kind === 'prop') return makePropBrick(rng, inv, level);
  if (opts.kind === 'lens' || opts.kind === 'cue') {
    return makeGem(rng, inv, opts.kind, level, opts.tier ?? 3);
  }
  const id = inv.nextId++;
  const tier = opts.tier ?? rollTier(rng, { level, elite: false, friction: opts.friction ?? 0 });
  const kind: ItemSlot = opts.kind ?? pickKind(rng);

  let base: BaseDef;
  let relic: RelicDef | null = null;
  if (tier === 4) {
    relic = opts.relic ?? pickRelic(rng, kind, opts);
    base = BASE_BY_ID.get(relic.base) as BaseDef;
  } else {
    base = pickBase(rng, kind, tier, opts);
  }

  const candidates = rollCandidates(rng, kind, base.weaponClass, tier, level);
  const own = createRng(
    deriveSeed(id, `gear:${base.id}:${level}:${candidates.map((a) => a.value).join(',')}`),
  );
  const [lo, hi] = normalRange(tier, level);
  const count = lo < hi && own.chance(0.2) ? hi : lo;
  const rolled =
    tier === 6 ? artifactAffixes(base.id, level) : candidates.slice(tier === 5 ? 1 : 0).slice(0, count);
  if (tier === 4 && rolled.length < count) {
    const choices = affixPool(kind, base.weaponClass, tier).filter((d) => !rolled.some((a) => a.id === d.id));
    rolled.push(makeAffix(own, own.pick(choices), level));
  }
  const affixes = withResistance({ id, base: base.id, kind, tier, level, affixes: rolled }, makeAffix);
  let name: string;
  let flavor: string;
  switch (tier) {
    case 1:
      name = base.name;
      flavor = fill(rng, rng.pick(TELLS[1]));
      break;
    case 2:
      name = `${rng.pick(T2_PREFIXES)} ${base.name}`;
      flavor = fill(rng, rng.pick(TELLS[2]));
      break;
    case 3:
      name = `${rng.pick(T3_PREFIXES)} ${base.name}`;
      flavor = fill(rng, rng.pick(TELLS[3]));
      break;
    case 4:
      name = (relic as RelicDef).name;
      flavor = `${(relic as RelicDef).flavor} ${fill(rng, rng.pick(TELLS[4]))}`;
      break;
    case 5:
      name = `${rng.pick(T5_PREFIXES)} ${base.name}`;
      // Names once held a batch number. The draw stays, so a seed still gives the same items.
      fill(rng, '{t}');
      flavor = fill(rng, rng.pick(TELLS[5]));
      break;
    default:
      name = `${rng.pick(T6_PREFIXES)} ${base.name}`;
      flavor = fill(rng, rng.pick(TELLS[6]));
      break;
  }

  const item: Item = {
    id,
    kind,
    base: base.id,
    name,
    tier,
    level,
    weaponClass: base.weaponClass,
    stats: scaledBaseStats(base, level, tier),
    affixes,
    effects: relic ? [relic.effect] : [],
    sockets: tier === 5 ? { lens: null, cue: null } : null,
    calibration: 0,
    flavor,
    value: 0,
    grantedSkills: rollGrantedSkills(rng, kind, base.weaponClass, tier),
  };
  if (tier === 6) item.grantedSkills = [];
  if (tier === 3 && !item.grantedSkills?.length) item.reserveAction = true;
  ensureGearAction(item, base);
  applyActionGear(item);

  rollTierRole(item, makeAffix);
  item.value = computeValue(item);
  return item;
}

export function imbueArtifact(item: Item): void {
  const base = BASE_BY_ID.get(item.base);
  if (!base || item.tier !== 6) return;
  fixArtifact(item);
  item.grantedSkills = [];
  ensureGearAction(item, base);
  const design = ACTION_GEAR.find((d) => d.tier === 6 && d.base === item.base);
  if (design) {
    item.name = design.name;
    item.grantedSkills = [design.action];
  } else item.name = base.name;
}

/** What a bench calls after it raised the tier of an item: the item gets the role a drop of that tier has. */
export function grantTierRole(item: Item): void {
  // An imprinted peak could only get worse.
  if (item.tier === 2 && peakRollOf(item)) return;
  rollTierRole(item, makeAffix);
}

/**
 * Replaces the affix at `index` with a different valid affix id. Paradox affixes stay paradox.
 * Returns false when no alternative exists or the index is out of range.
 */
export function rerollAffix(rng: Rng, item: Item, index: number): boolean {
  if (item.tier === 6 || item.tier === 1) return false;
  const old = item.affixes[index];
  if (!old || !(ITEM_SLOTS as readonly string[]).includes(item.kind)) return false;
  const kind = item.kind as ItemSlot;
  const taken = new Set(item.affixes.map((a) => a.id));
  const tier: Tier = old.paradox ? 6 : item.tier;
  const pool = affixPool(kind, item.weaponClass, tier, old.paradox ? ['paradox'] : undefined).filter(
    (d) => !taken.has(d.id),
  );
  if (pool.length === 0) return false;
  item.affixes[index] = makeAffix(rng, rng.pick(pool), item.level);
  settleWorkshop(item);
  item.value = computeValue(item);
  return true;
}
