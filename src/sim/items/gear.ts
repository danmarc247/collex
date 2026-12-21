/**
 * Tier 1–3 Armor & Lanyard progression, defensive resistance caps, lanyard active perks,
 * and deterministic Sector 01 Contraband loot-curve pacing.
 *
 * Pure TypeScript simulation logic: zero Three.js, zero DOM, zero non-deterministic RNG, zero wall clock.
 */

import { linear } from '../curves';
import { createRng, type Rng } from '../rng';
import { generateItem } from './generate';
import { computeValue, sheet } from './stats';
import { clampLevel, levelScale } from './tuning';
import {
  type Affix,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  type Stats,
  type Tier,
} from './types';

/** Sector 01 gear tiers: Tier 1 (Scrap-Grade), Tier 2 (Outpost-Grade), Tier 3 (Contraband-Grade). */
export const SECTOR1_TIERS = [1, 2, 3] as const;
export type Sector1Tier = (typeof SECTOR1_TIERS)[number];

export const SECTOR1_TIER_GRADES: Readonly<Record<Sector1Tier, string>> = {
  1: 'Scrap-Grade',
  2: 'Outpost-Grade',
  3: 'Contraband-Grade',
};

export const ARMOR_AND_LANYARD_SLOTS = ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
export type ArmorAndLanyardSlot = (typeof ARMOR_AND_LANYARD_SLOTS)[number];

export const RESIST_KINDS = ['physical', 'poison', 'burn', 'shock'] as const;
export type ResistKind = (typeof RESIST_KINDS)[number];
export type ResistMap = Record<ResistKind, number>;

/** Maximum percentage any defensive resistance can reach after stacking gear. */
export const RESIST_CAP_PCT = 75;
/** Maximum percentage cooldown reduction from gear and lanyard affixes. */
export const COOLDOWN_REDUCTION_CAP_PCT = 60;

/** Canonical id for the Tier 2+ lanyard affix that reduces stim/skill cooldowns by 15%. */
export const OVERCLOCK_CIRCUIT_AFFIX_ID = 'overclock_circuit';
export const OVERCLOCK_CIRCUIT_COOLDOWN_PCT = 15;

export interface Sector1GearTemplate {
  readonly id: string;
  readonly base: string;
  readonly name: string;
  readonly slot: ArmorAndLanyardSlot;
  readonly tier: Sector1Tier;
  readonly stats: Stats;
  readonly resists: Readonly<Partial<ResistMap>>;
  readonly affixes: readonly Affix[];
  readonly flavor: string;
}

const makeAffix = (id: string, stat: Affix['stat'], value: number): Affix => ({
  id,
  stat,
  value,
  paradox: false,
});

/**
 * Curated Tier 1–3 Sector 01 armor and lanyard templates.
 * Note: Tier 2 chest ("Outpost Rig") provides +15 armor and +25% poison resistance.
 */
export const SECTOR1_GEAR_TEMPLATES: readonly Sector1GearTemplate[] = [
  // Tier 1: Scrap-Grade
  {
    id: 'scrap_visor',
    base: 'plastic_visor',
    name: 'Scrap-Grade Visor',
    slot: 'head',
    tier: 1,
    stats: { armor: 4, detection: 1 },
    resists: { physical: 5 },
    affixes: [makeAffix('flat_armor', 'armor', 2)],
    flavor: 'Scratched polycarbonate taped over an old shift helmet.',
  },
  {
    id: 'scrap_coat',
    base: 'utility_coat',
    name: 'Scrap-Grade Coat',
    slot: 'chest',
    tier: 1,
    stats: { armor: 8, retention: 15 },
    resists: { physical: 8, poison: 5 },
    affixes: [makeAffix('flat_armor', 'armor', 2)],
    flavor: 'Stiff canvas stiffened further by dried concrete slurry.',
  },
  {
    id: 'scrap_grips',
    base: 'work_grips',
    name: 'Scrap-Grade Grips',
    slot: 'gloves',
    tier: 1,
    stats: { armor: 2, attackSpeedPct: 3 },
    resists: { shock: 5 },
    affixes: [makeAffix('flat_armor', 'armor', 2)],
    flavor: 'Rubberized palms scarred from hauling cable reels.',
  },
  {
    id: 'scrap_treads',
    base: 'rubber_treads',
    name: 'Scrap-Grade Treads',
    slot: 'boots',
    tier: 1,
    stats: { armor: 3, moveSpeedPct: 3 },
    resists: { poison: 5 },
    affixes: [makeAffix('flat_move_speed', 'moveSpeedPct', 2)],
    flavor: 'Thick soles cut from conveyor belting.',
  },
  {
    id: 'scrap_pass',
    base: 'visitor_pass',
    name: 'Scrap-Grade Lanyard',
    slot: 'lanyard',
    tier: 1,
    stats: { armor: 1, scripPct: 4 },
    resists: { shock: 5 },
    affixes: [makeAffix('flat_move_speed', 'moveSpeedPct', 2)],
    flavor: 'Laminated badge held together with electrical tape.',
  },

  // Tier 2: Outpost-Grade
  {
    id: 'outpost_optic',
    base: 'ranging_optic',
    name: 'Outpost Optic',
    slot: 'head',
    tier: 2,
    stats: { armor: 7, critPct: 4, detection: 2 },
    resists: { physical: 10, shock: 12 },
    affixes: [makeAffix('crit_chance', 'critPct', 4), makeAffix('detection', 'detection', 1)],
    flavor: 'Outpost-04 telemetry monocle calibrated for wet alleys.',
  },
  {
    id: 'outpost_rig',
    base: 'kevlar_rig',
    name: 'Outpost Rig',
    slot: 'chest',
    tier: 2,
    stats: { armor: 15, retention: 25 },
    resists: { physical: 12, poison: 25 },
    affixes: [makeAffix('retention', 'retention', 12), makeAffix('armor_in_paint', 'armor', 4)],
    flavor: 'Outpost-04 sealed harness built to shed chemical runoff.',
  },
  {
    id: 'outpost_gloves',
    base: 'rigging_gloves',
    name: 'Outpost Rigging Gloves',
    slot: 'gloves',
    tier: 2,
    stats: { armor: 5, attackSpeedPct: 6, splatterPct: 10 },
    resists: { burn: 15, shock: 10 },
    affixes: [makeAffix('attack_speed', 'attackSpeedPct', 5), makeAffix('splatter', 'splatterPct', 10)],
    flavor: 'Insulated cuffs issued to Outpost-04 stage hands.',
  },
  {
    id: 'outpost_waders',
    base: 'slurry_waders',
    name: 'Outpost Slurry Waders',
    slot: 'boots',
    tier: 2,
    stats: { armor: 7, dodgeDistancePct: 8, moveSpeedPct: 4 },
    resists: { poison: 20, burn: 10 },
    affixes: [
      makeAffix('dodge_distance', 'dodgeDistancePct', 6),
      makeAffix('speed_after_dodge', 'moveSpeedPct', 5),
    ],
    flavor: 'High-calf chemical boots sealed at every seam.',
  },
  {
    id: 'outpost_overclock_lanyard',
    base: 'press_credentials',
    name: 'Outpost Overclock Lanyard',
    slot: 'lanyard',
    tier: 2,
    stats: { armor: 3, retention: 15, detection: 2 },
    resists: { shock: 15 },
    affixes: [
      makeAffix(OVERCLOCK_CIRCUIT_AFFIX_ID, 'cooldownPct', OVERCLOCK_CIRCUIT_COOLDOWN_PCT),
      makeAffix('scrip_find', 'scripPct', 8),
    ],
    flavor: 'Spliced copper shunt clipped directly into the badge strap.',
  },

  // Tier 3: Contraband-Grade
  {
    id: 'contraband_goggles',
    base: 'safety_goggles',
    name: 'Contraband Recon Mask',
    slot: 'head',
    tier: 3,
    stats: { armor: 11, critPct: 7, detection: 3 },
    resists: { physical: 15, shock: 20, burn: 12 },
    affixes: [
      makeAffix('crit_chance', 'critPct', 6),
      makeAffix('crit_damage', 'critDamagePct', 16),
      makeAffix('cooldown_refund', 'cooldownPct', 8),
    ],
    flavor: 'Stolen perimeter optics with the serial plate acid-washed.',
  },
  {
    id: 'contraband_carapace',
    base: 'kevlar_rig',
    name: 'Contraband Riot Carapace',
    slot: 'chest',
    tier: 3,
    stats: { armor: 24, retention: 45 },
    resists: { physical: 24, poison: 30, burn: 20 },
    affixes: [
      makeAffix('retention', 'retention', 20),
      makeAffix('flat_armor', 'armor', 5),
      makeAffix('leech', 'leechPct', 2),
    ],
    flavor: 'Unmarked sector security plating re-stitched for heavy shifts.',
  },
  {
    id: 'contraband_gauntlets',
    base: 'rigging_gloves',
    name: 'Contraband Arc Forearm Rig',
    slot: 'gloves',
    tier: 3,
    stats: { armor: 8, attackSpeedPct: 10, splatterPct: 16 },
    resists: { shock: 28, burn: 18 },
    affixes: [
      makeAffix('attack_speed', 'attackSpeedPct', 8),
      makeAffix('crit_damage', 'critDamagePct', 18),
      makeAffix('leech', 'leechPct', 2),
    ],
    flavor: 'High-voltage knuckles pulled from an impounded maintenance locker.',
  },
  {
    id: 'contraband_greaves',
    base: 'steel_toe_treads',
    name: 'Contraband Mag-Treads',
    slot: 'boots',
    tier: 3,
    stats: { armor: 10, moveSpeedPct: 8, dodgeDistancePct: 12 },
    resists: { physical: 14, poison: 25, shock: 18 },
    affixes: [
      makeAffix('dodge_distance', 'dodgeDistancePct', 10),
      makeAffix('caffeine', 'caffeine', 10),
      makeAffix('cooldown_refund', 'cooldownPct', 8),
    ],
    flavor: 'Magnetic heel-locks that bite wet grates before every lunge.',
  },
  {
    id: 'contraband_lanyard',
    base: 'unpaid_intern',
    name: 'Contraband Clearance Pass',
    slot: 'lanyard',
    tier: 3,
    stats: { armor: 5, retention: 25, caffeine: 12, scripPct: 10 },
    resists: { shock: 22, poison: 15, burn: 15 },
    affixes: [
      makeAffix(OVERCLOCK_CIRCUIT_AFFIX_ID, 'cooldownPct', OVERCLOCK_CIRCUIT_COOLDOWN_PCT),
      makeAffix('scrip_find', 'scripPct', 12),
      makeAffix('leech', 'leechPct', 2),
    ],
    flavor: 'Master-key badge still warm from the last courier.',
  },
];

export const SECTOR1_GEAR_BY_ID: ReadonlyMap<string, Sector1GearTemplate> = new Map(
  SECTOR1_GEAR_TEMPLATES.map((t) => [t.id, t]),
);

const SECTOR1_GEAR_BY_KEY: ReadonlyMap<string, Sector1GearTemplate> = new Map(
  SECTOR1_GEAR_TEMPLATES.map((t) => [`${t.slot}:${t.tier}:${t.name}`, t]),
);

export interface Sector1LanyardAffixDef {
  readonly id: string;
  readonly name: string;
  readonly stat: Affix['stat'];
  readonly value: number;
  readonly minTier: Sector1Tier;
  readonly text: string;
}

export const SECTOR1_LANYARD_AFFIXES: readonly Sector1LanyardAffixDef[] = [
  {
    id: OVERCLOCK_CIRCUIT_AFFIX_ID,
    name: 'Overclock Circuit',
    stat: 'cooldownPct',
    value: OVERCLOCK_CIRCUIT_COOLDOWN_PCT,
    minTier: 2,
    text: 'Overclock Circuit: reduces stim and active skill cooldown by {v}%',
  },
  {
    id: 'scrip_skimmer',
    name: 'Scrip Skimmer',
    stat: 'scripPct',
    value: 10,
    minTier: 1,
    text: 'Scrip Skimmer: +{v}% Scrip found',
  },
  {
    id: 'clarity_beacon',
    name: 'Clarity Beacon',
    stat: 'detection',
    value: 2,
    minTier: 2,
    text: 'Clarity Beacon: +{v} UI Clarity ({m} m pickup reach)',
  },
];

const GEAR_LEVEL_GROWTH = 0.14;

/** Scales base armor/retention stats for a Sector 01 template at `level` (`level 1` = exact base). */
export function scaleSector1GearStats(template: Sector1GearTemplate, level = 1): Stats {
  const lv = clampLevel(level);
  const mult = levelScale(lv, GEAR_LEVEL_GROWTH);
  const out: Stats = {};
  for (const [k, v] of Object.entries(template.stats) as [keyof Stats, number][]) {
    if (k === 'armor' || k === 'retention') {
      out[k] = lv === 1 ? v : Math.max(1, Math.round(v * mult));
    } else {
      out[k] = v;
    }
  }
  return out;
}

/** Creates an `Item` from a Sector 01 gear template id (`scrap_coat`, `outpost_rig`, etc.). */
export function makeSector1GearItem(
  inv: Pick<InventoryState, 'nextId'>,
  templateId: string,
  level = 1,
  extraAffixes: readonly Affix[] = [],
): Item {
  const template = SECTOR1_GEAR_BY_ID.get(templateId);
  if (!template) {
    throw new Error(`Unknown Sector 01 gear template: ${templateId}`);
  }
  const lv = clampLevel(level);
  const item: Item = {
    id: inv.nextId++,
    kind: template.slot,
    base: template.base,
    name: template.name,
    tier: template.tier,
    level: lv,
    weaponClass: null,
    stats: scaleSector1GearStats(template, lv),
    affixes: [...template.affixes.map((a) => ({ ...a })), ...extraAffixes.map((a) => ({ ...a }))],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: template.flavor,
    value: 0,
  };
  item.value = computeValue(item);
  return item;
}

/** Creates a Tier 2 or Tier 3 lanyard guaranteed to carry the `Overclock Circuit` (-15% cooldown) affix. */
export function makeLanyardWithOverclockCircuit(
  inv: Pick<InventoryState, 'nextId'>,
  tier: 2 | 3 = 2,
  level = 1,
): Item {
  const templateId = tier === 3 ? 'contraband_lanyard' : 'outpost_overclock_lanyard';
  return makeSector1GearItem(inv, templateId, level);
}

/** Clamps a single resistance percentage into `[0, RESIST_CAP_PCT]`. */
export function capResistPct(rawPct: number): number {
  if (!Number.isFinite(rawPct)) return 0;
  return Math.max(0, Math.min(RESIST_CAP_PCT, rawPct));
}

/** Resolves the Sector 01 defensive resistances of an item (template match or deterministic tier baseline). */
export function getItemResists(item: Pick<Item, 'kind' | 'name' | 'tier'>): ResistMap {
  const empty: ResistMap = { physical: 0, poison: 0, burn: 0, shock: 0 };
  if (!(ARMOR_AND_LANYARD_SLOTS as readonly string[]).includes(item.kind)) {
    return empty;
  }
  const slot = item.kind as ArmorAndLanyardSlot;
  const clampedTier = Math.max(1, Math.min(3, item.tier)) as Sector1Tier;
  const matched =
    SECTOR1_GEAR_BY_KEY.get(`${slot}:${clampedTier}:${item.name}`) ??
    SECTOR1_GEAR_TEMPLATES.find((t) => t.slot === slot && t.tier === clampedTier);

  if (matched) {
    return {
      physical: matched.resists.physical ?? 0,
      poison: matched.resists.poison ?? 0,
      burn: matched.resists.burn ?? 0,
      shock: matched.resists.shock ?? 0,
    };
  }
  return empty;
}

export interface Sector1GearSummary {
  readonly stats: Stats;
  readonly rawResists: ResistMap;
  readonly resists: ResistMap;
  readonly cooldownReductionPct: number;
}

/** Computes total equipped stats, capped resistances (`0..75%`), and cooldown reduction (`0..60%`). */
export function computeSector1GearSummary(equipped: InventoryState['equipped']): Sector1GearSummary {
  const stats = sheet(equipped);
  const rawResists: ResistMap = { physical: 0, poison: 0, burn: 0, shock: 0 };
  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    const itemResists = getItemResists(item);
    for (const kind of RESIST_KINDS) {
      rawResists[kind] += itemResists[kind];
    }
  }
  const resists: ResistMap = {
    physical: capResistPct(rawResists.physical),
    poison: capResistPct(rawResists.poison),
    burn: capResistPct(rawResists.burn),
    shock: capResistPct(rawResists.shock),
  };
  const rawCd = Math.max(0, stats.cooldownPct ?? 0);
  const cooldownReductionPct = Math.min(COOLDOWN_REDUCTION_CAP_PCT, rawCd);
  return {
    stats,
    rawResists,
    resists,
    cooldownReductionPct,
  };
}

/** Applies deterministic cooldown reduction (`0..60%`) to a base cooldown step count. */
export function applyCooldownReduction(baseCooldownSteps: number, cooldownPct: number): number {
  if (!Number.isFinite(baseCooldownSteps) || baseCooldownSteps <= 0) return 0;
  const clampedPct = Number.isFinite(cooldownPct)
    ? Math.max(0, Math.min(COOLDOWN_REDUCTION_CAP_PCT, cooldownPct))
    : 0;
  return Math.max(1, Math.round(baseCooldownSteps * (1 - clampedPct / 100)));
}

/* ---------- Contraband loot pacing & guaranteed upgrade drops ---------- */

export const SECTOR1_LOOT_PACING = {
  standardRunEncounters: 6,
  minUpgradesPerRun: 3,
  contrabandTier: 3 as Sector1Tier,
  /** Encounters by which at least 1, 2, and 3 upgrades must have dropped. */
  upgradeCheckpoints: [2, 4, 6] as const,
} as const;

/** Deterministic power score for comparing two items in the same slot. */
export function gearPowerScore(item: Item | null): number {
  if (!item) return 0;
  const armor = item.stats.armor ?? 0;
  const damage = item.stats.damage ?? 0;
  const retention = item.stats.retention ?? 0;
  const baseStatScore = damage * 2 + armor * 2 + retention * 0.5;
  const calMult = linear(1, 0.06, item.calibration);
  return (
    Math.round((item.tier * 100 + item.level * 12 + baseStatScore * calMult + item.affixes.length * 8) * 10) /
    10
  );
}

function pickUpgradeSlot(rng: Rng, equipped: InventoryState['equipped'], preferredSlot?: ItemSlot): ItemSlot {
  if (preferredSlot) return preferredSlot;
  const emptySlots = ITEM_SLOTS.filter((slot) => equipped[slot] === null);
  if (emptySlots.length > 0) {
    // Prefer armor/lanyard slots before overwriting an already-equipped starter weapon.
    const emptyArmor = emptySlots.filter((s) => s !== 'weapon');
    return emptyArmor.length > 0 ? rng.pick(emptyArmor) : (emptySlots[0] as ItemSlot);
  }
  let weakestSlot: ItemSlot = ITEM_SLOTS[0];
  let weakestScore = Number.POSITIVE_INFINITY;
  for (const slot of ITEM_SLOTS) {
    const score = gearPowerScore(equipped[slot]);
    if (score < weakestScore) {
      weakestScore = score;
      weakestSlot = slot;
    }
  }
  return weakestSlot;
}

export interface GuaranteedUpgradeOptions {
  readonly tier?: Sector1Tier;
  readonly level?: number;
  readonly slot?: ItemSlot;
}

/**
 * Generates a deterministic Sector 01 item guaranteed to be an upgrade over the item currently
 * equipped in the chosen slot (filling empty slots first or out-tiering/out-scoring the weakest slot).
 */
export function createGuaranteedUpgradeDrop(
  rng: Rng,
  inv: InventoryState,
  opts: GuaranteedUpgradeOptions = {},
): Item {
  const slot = pickUpgradeSlot(rng, inv.equipped, opts.slot);
  const current = inv.equipped[slot];
  const minTier = current ? (Math.min(3, current.tier + 1) as Sector1Tier) : 1;
  const targetTier: Sector1Tier = opts.tier
    ? (Math.max(opts.tier, minTier) as Sector1Tier)
    : (Math.max(2, minTier) as Sector1Tier);
  const targetLevel = clampLevel(Math.max(opts.level ?? 1, current?.level ?? 1));

  if (slot !== 'weapon') {
    const candidates = SECTOR1_GEAR_TEMPLATES.filter((t) => t.slot === slot && t.tier === targetTier);
    if (candidates.length > 0) {
      const chosen = rng.pick(candidates);
      const item = makeSector1GearItem(inv, chosen.id, targetLevel);
      if (current && gearPowerScore(item) <= gearPowerScore(current)) {
        item.level = clampLevel(current.level + 1);
        item.stats = scaleSector1GearStats(chosen, item.level);
        item.value = computeValue(item);
      }
      return item;
    }
  }

  const generated = generateItem(rng, inv, {
    kind: slot,
    tier: targetTier,
    level: targetLevel,
  });
  if (current && gearPowerScore(generated) <= gearPowerScore(current)) {
    generated.tier = Math.min(3, Math.max(generated.tier, current.tier)) as Tier;
    generated.level = clampLevel(current.level + 1);
    generated.value = computeValue(generated);
  }
  return generated;
}

export interface Sector1LootPacerState {
  readonly seed: number;
  readonly rng: Rng;
  encountersCleared: number;
  elitesDefeated: number;
  contrabandDrops: number;
  upgradesGranted: number;
  upgradedSlots: ItemSlot[];
}

/** Creates a deterministic Sector 01 loot-curve pacer bound to `seed`. */
export function createSector1LootPacer(seed: number): Sector1LootPacerState {
  return {
    seed,
    rng: createRng(seed),
    encountersCleared: 0,
    elitesDefeated: 0,
    contrabandDrops: 0,
    upgradesGranted: 0,
    upgradedSlots: [],
  };
}

export interface Sector1EncounterContext {
  readonly elite: boolean;
  readonly level: number;
  readonly preferredSlot?: ItemSlot;
}

export interface Sector1DropResult {
  readonly encounterIndex: number;
  readonly dropped: boolean;
  readonly isContraband: boolean;
  readonly isUpgrade: boolean;
  readonly item: Item | null;
  readonly tierGrade: string | null;
}

/**
 * Resolves loot for one Sector 01 encounter deterministically:
 * - Elite encounters ALWAYS drop a Tier 3 Contraband-Grade item.
 * - Pacing checkpoints guarantee at least 3 slot upgrades over a standard 6-encounter Sector 01 run.
 */
export function resolveSector1EncounterDrop(
  pacer: Sector1LootPacerState,
  inv: InventoryState,
  ctx: Sector1EncounterContext,
): Sector1DropResult {
  pacer.encountersCleared += 1;
  const idx = pacer.encountersCleared;
  const level = clampLevel(ctx.level);

  let neededByNow = 0;
  for (const checkpoint of SECTOR1_LOOT_PACING.upgradeCheckpoints) {
    if (idx >= checkpoint) neededByNow += 1;
  }
  const mustGrantUpgrade = pacer.upgradesGranted < neededByNow;

  if (ctx.elite) {
    pacer.elitesDefeated += 1;
    const item = createGuaranteedUpgradeDrop(pacer.rng, inv, {
      tier: SECTOR1_LOOT_PACING.contrabandTier,
      level,
      slot: ctx.preferredSlot,
    });
    const current = inv.equipped[item.kind as ItemSlot];
    const isUpgrade = gearPowerScore(item) > gearPowerScore(current);
    pacer.contrabandDrops += 1;
    if (isUpgrade) {
      pacer.upgradesGranted += 1;
      pacer.upgradedSlots.push(item.kind as ItemSlot);
    }
    return {
      encounterIndex: idx,
      dropped: true,
      isContraband: true,
      isUpgrade,
      item,
      tierGrade: SECTOR1_TIER_GRADES[3],
    };
  }

  if (mustGrantUpgrade) {
    const tier: Sector1Tier = idx >= 5 ? 3 : 2;
    const item = createGuaranteedUpgradeDrop(pacer.rng, inv, {
      tier,
      level,
      slot: ctx.preferredSlot,
    });
    if (tier === 3) pacer.contrabandDrops += 1;
    pacer.upgradesGranted += 1;
    pacer.upgradedSlots.push(item.kind as ItemSlot);
    return {
      encounterIndex: idx,
      dropped: true,
      isContraband: tier === 3,
      isUpgrade: true,
      item,
      tierGrade: SECTOR1_TIER_GRADES[tier],
    };
  }

  // Standard encounter roll: 45% item drop chance across Tier 1-3.
  if (!pacer.rng.chance(0.45)) {
    return {
      encounterIndex: idx,
      dropped: false,
      isContraband: false,
      isUpgrade: false,
      item: null,
      tierGrade: null,
    };
  }

  const tier = pacer.rng.weighted(SECTOR1_TIERS, (t) => (t === 1 ? 55 : t === 2 ? 32 : 13));
  const slot = ctx.preferredSlot ?? pacer.rng.pick(ITEM_SLOTS);
  const candidates =
    slot !== 'weapon' ? SECTOR1_GEAR_TEMPLATES.filter((t) => t.slot === slot && t.tier === tier) : [];
  const item =
    candidates.length > 0
      ? makeSector1GearItem(inv, pacer.rng.pick(candidates).id, level)
      : generateItem(pacer.rng, inv, { kind: slot, tier, level });

  const current = inv.equipped[slot];
  const isUpgrade = gearPowerScore(item) > gearPowerScore(current);
  if (tier === 3) pacer.contrabandDrops += 1;
  if (isUpgrade) {
    pacer.upgradesGranted += 1;
    pacer.upgradedSlots.push(slot);
  }

  return {
    encounterIndex: idx,
    dropped: true,
    isContraband: tier === 3,
    isUpgrade,
    item,
    tierGrade: SECTOR1_TIER_GRADES[tier],
  };
}
