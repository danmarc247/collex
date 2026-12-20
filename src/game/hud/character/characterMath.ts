/**
 * Pure maths of the character screen: damage waterfall, radar axes, swap deltas, affix ranges and XP
 * progress. Every game number comes from the simulation's own exported functions and constants; this
 * file only arranges them for drawing. No DOM, no D3, no state.
 */
import { AFFIXES } from '../../../sim/items/affixes';
import { affixCap } from '../../../sim/items/generate';
import { itemEffects, sheet } from '../../../sim/items/stats';
import { levelScale, MAX_LEVEL, PARADOX_FACTOR } from '../../../sim/items/tuning';
import type {
  Affix,
  EffectId,
  InventoryState,
  Item,
  ItemSlot,
  StatKey,
  Stats,
  WeaponClass,
} from '../../../sim/items/types';
import { ITEM_SLOTS, STAT_KEYS, WEAPON_CLASS_NAMES } from '../../../sim/items/types';
import {
  sheetCritChance,
  sheetCritMult,
  sheetWeaponDamage,
  weaponLevelMult,
} from '../../../sim/sheetNumbers';
import {
  AILMENT_DEFS,
  AILMENT_IDS,
  AILMENT_PAINT_SYNERGY,
  AILMENT_RESIST_BOUNDS,
  type AilmentId,
  type AilmentState,
  type AilmentsSnapshot,
  ailmentHealMult,
  ailmentIncomingDamageMult,
  type ResistStatKey,
} from '../../../sim/systems/ailments';
import { streakAttackSpeedPct } from '../../../sim/systems/player';
import { maxHpFor, xpForLevel } from '../../../sim/systems/rating';
import { getSkillSpec } from '../../../sim/systems/skillCatalog';
import {
  SKILL_DEFS,
  type SkillGrantingItem,
  type SkillId,
  type SkillLoadoutState,
  type SkillSlotIndex,
  type SkillSourceSlot,
} from '../../../sim/systems/skills';
import {
  createPassiveSkillsState,
  PASSIVE_DEFS,
  type PassiveSkillsState,
  type PassiveUnlockInput,
  type PassiveUnlockSource,
  recomputePassiveUnlocks,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from '../../../sim/systems/survivalPassives';
import {
  DODGE,
  LEVEL_DAMAGE_GROWTH,
  PAINT_RULES,
  PLAYER,
  SHEARING,
  STATIC_DEBT,
  UNARMED_DAMAGE_SHARE,
  WEAPONS,
} from '../../../sim/tuning';

/** Chassis Profile identifiers used across the HUD (never referred to as "class"). */
export type ChassisProfileId = 'vanguard_breacher' | 'arc_technician' | 'optic_marksman';

export const CHASSIS_PROFILE_LABELS: Record<ChassisProfileId, string> = {
  vanguard_breacher: 'VANGUARD BREACHER',
  arc_technician: 'ARC TECHNICIAN',
  optic_marksman: 'OPTIC MARKSMAN',
};

export function formatChassisProfileLabel(profileId?: ChassisProfileId | string | null): string {
  if (profileId && Object.hasOwn(CHASSIS_PROFILE_LABELS, profileId)) {
    return CHASSIS_PROFILE_LABELS[profileId as ChassisProfileId];
  }
  return CHASSIS_PROFILE_LABELS.vanguard_breacher;
}

/** What the character screen needs besides equipment: copied read-only from the Run and Player traits. */
export interface CharacterInfo {
  level: number;
  xp: number;
  xpNext: number;
  weaponClass: WeaponClass;
  hasWeapon: boolean;
  chassisProfileId?: ChassisProfileId;
}

export const DEFAULT_CHARACTER: CharacterInfo = {
  level: 1,
  xp: 0,
  xpNext: xpForLevel(1),
  weaponClass: 'baton',
  hasWeapon: false,
  chassisProfileId: 'vanguard_breacher',
};

/** Damage per hit of a sheet: the simulation's own `sheetWeaponDamage`, nothing repeated here. */
export const simWeaponDamage = sheetWeaponDamage;

/** Crit chance (0..1, capped) and multiplier of a sheet, from the simulation's `sheetNumbers`. */
export function critOf(stats: Stats): { chance: number; mult: number } {
  return { chance: sheetCritChance(stats), mult: sheetCritMult(stats) };
}

export type SegmentKey = 'base' | 'flat' | 'level' | 'pct' | 'crit';

export interface Segment {
  key: SegmentKey;
  label: string;
  /** Start and end of the segment on the running total. */
  from: number;
  to: number;
  value: number;
}

export interface Waterfall {
  segments: Segment[];
  /** Hit before crits (base, flat, level, percentage). */
  hit: number;
  /** Expected hit including crits. */
  expected: number;
  critChance: number;
  critMult: number;
}

const SEGMENT_LABELS: Record<SegmentKey, string> = {
  base: 'WEAPON BASE',
  flat: 'FLAT AFFIXES',
  level: 'LEVEL SCALING',
  pct: 'DAMAGE %',
  crit: 'CRIT EXPECT.',
};

/**
 * Damage per hit before combo multipliers, split into consecutive segments. `weaponBase` is the
 * equipped weapon's own calibrated damage; the rest of the sheet's flat damage counts as affixes.
 */
export function waterfall(
  stats: Stats,
  weaponBase: number,
  level: number,
  weaponClass: WeaponClass,
  hasWeapon: boolean,
): Waterfall {
  const flatTotal = stats.damage ?? 0;
  const noPct: Stats = { ...stats, damagePct: 0 };
  const baseOnly: Stats = { ...noPct, damage: Math.min(weaponBase, flatTotal) };
  const d0 = simWeaponDamage(baseOnly, 1, weaponClass, hasWeapon);
  const d1 = simWeaponDamage(noPct, 1, weaponClass, hasWeapon);
  const d2 = simWeaponDamage(noPct, level, weaponClass, hasWeapon);
  const d3 = simWeaponDamage(stats, level, weaponClass, hasWeapon);
  const { chance, mult } = critOf(stats);
  const d4 = d3 * (1 + chance * (mult - 1));
  const steps: [SegmentKey, number, number][] = [
    ['base', 0, d0],
    ['flat', d0, d1],
    ['level', d1, d2],
    ['pct', d2, d3],
    ['crit', d3, d4],
  ];
  return {
    segments: steps.map(([key, from, to]) => ({
      key,
      label: SEGMENT_LABELS[key],
      from,
      to,
      value: to - from,
    })),
    hit: d3,
    expected: d4,
    critChance: chance,
    critMult: mult,
  };
}

/** Calibrated base damage of the equipped weapon (0 when none), from the sim's sheet of that one item. */
export function weaponBaseDamage(weapon: Item | null): number {
  if (!weapon) return 0;
  const only = { weapon, head: null, chest: null, gloves: null, boots: null, lanyard: null };
  const withAffixes = sheet(only).damage ?? 0;
  const affixFlat = weapon.affixes.filter((a) => a.stat === 'damage').reduce((s, a) => s + a.value, 0);
  return Math.max(0, withAffixes - affixFlat);
}

export const RADAR_AXES = ['HIT', 'CRIT', 'ATK SPD', 'MITIG.', 'HEALTH', 'MOVE'] as const;
export type RadarAxis = (typeof RADAR_AXES)[number];

/** One radar shape: raw values per axis, in RADAR_AXES order. */
export type RadarValues = [number, number, number, number, number, number];

export function radarValues(
  stats: Stats,
  weaponBase: number,
  level: number,
  weaponClass: WeaponClass,
  hasWeapon: boolean,
): RadarValues {
  const wf = waterfall(stats, weaponBase, level, weaponClass, hasWeapon);
  const armor = Math.max(0, stats.armor ?? 0);
  return [
    wf.expected,
    wf.critChance * 100,
    100 + (stats.attackSpeedPct ?? 0),
    (1 - PLAYER.armorScale / (PLAYER.armorScale + armor)) * 100,
    maxHpFor(level, stats.retention ?? 0),
    100 + (stats.moveSpeedPct ?? 0),
  ];
}

/** Lower bound of each axis' outer ring, so a fresh character does not fill the chart. */
const AXIS_FLOOR: RadarValues = [40, 40, 160, 50, 250, 160];

/** Shared per-axis maximum over several shapes, at least the floor, with 10 % headroom. */
export function radarDomain(shapes: readonly RadarValues[]): RadarValues {
  return AXIS_FLOOR.map((floor, i) =>
    Math.max(floor, ...shapes.map((s) => (s[i] ?? 0) * 1.1)),
  ) as RadarValues;
}

export type Equipped = InventoryState['equipped'];

/** Which slot an item would go to, or null for gems and the prop brick. */
export function slotOf(item: Item): ItemSlot | null {
  return (ITEM_SLOTS as readonly string[]).includes(item.kind) ? (item.kind as ItemSlot) : null;
}

/** Equipment with `item` swapped into its slot (the sim's equip rule), or null when it cannot go in a slot. */
export function swapped(equipped: Equipped, item: Item): Equipped | null {
  const slot = slotOf(item);
  if (!slot) return null;
  return { ...equipped, [slot]: item };
}

export interface StatDelta {
  stat: StatKey;
  delta: number;
}

/** Per-stat `after - before` of two sheets, non-zero only, in STAT_KEYS order. */
export function sheetDeltas(before: Stats, after: Stats): StatDelta[] {
  const out: StatDelta[] = [];
  for (const k of STAT_KEYS) {
    const d = (after[k] ?? 0) - (before[k] ?? 0);
    if (Math.abs(d) > 1e-9) out.push({ stat: k, delta: d });
  }
  return out;
}

/** Deltas of the whole build when `item` is equipped, from the sim's `sheet`. Empty when it has no slot. */
export function swapDeltas(equipped: Equipped, item: Item): StatDelta[] {
  const next = swapped(equipped, item);
  if (!next) return [];
  return sheetDeltas(sheet(equipped), sheet(next));
}

export interface AffixRange {
  min: number;
  max: number;
  /** Where the roll sits, 0..1 (clamped). */
  t: number;
  paradox: boolean;
  /** False for affix ids missing from the table (old saves): no bar is drawn. */
  known: boolean;
}

/** Lowest and highest roll of an affix at an item level, from the affix table and the sim's scaling. */
export function affixRange(affix: Affix, level: number): AffixRange {
  const def = AFFIXES.find((d) => d.id === affix.id);
  if (!def) return { min: affix.value, max: affix.value, t: 1, paradox: affix.paradox, known: false };
  const scale = levelScale(level, def.perLevel);
  let min: number;
  let max: number;
  if (affix.paradox) {
    min = Math.max(1, Math.round(def.max * scale * PARADOX_FACTOR[0]));
    max = Math.max(1, Math.round(def.max * scale * PARADOX_FACTOR[1]));
  } else {
    min = Math.max(1, Math.round(def.min * scale));
    max = Math.max(min, affixCap(def, level));
  }
  const t = max > min ? Math.max(0, Math.min(1, (affix.value - min) / (max - min))) : 1;
  return { min, max, t, paradox: affix.paradox, known: true };
}

export interface XpProgress {
  /** 0..1 fill of the ring. */
  frac: number;
  /** Whole percent, rounded down. */
  pct: number;
  atCap: boolean;
}

export function xpProgress(level: number, xp: number, xpNext: number): XpProgress {
  if (level >= MAX_LEVEL) return { frac: 1, pct: 100, atCap: true };
  const frac = xpNext > 0 ? Math.max(0, Math.min(1, xp / xpNext)) : 0;
  return { frac, pct: Math.floor(frac * 100), atCap: false };
}

/** Two-digit zero-padded level label, e.g. "LV 03". */
export function levelLabel(level: number): string {
  return `LV ${String(Math.max(1, Math.floor(level))).padStart(2, '0')}`;
}

/** One decimal, always shown, e.g. 43.2 or 20.0. */
export function fmt1(v: number): string {
  return (Math.round(v * 10) / 10).toFixed(1);
}

/** Signed one-decimal segment label, e.g. "+19.2". */
export function fmtSigned1(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r < 0 ? '-' : '+'}${Math.abs(r).toFixed(1)}`;
}

/* ---------- extended combat profile & 1-2-3-4 skill preview ---------- */

const STEPS_PER_SECOND = 60;

export type CombatStatsInput = Stats & Partial<Record<ResistStatKey, number>>;

export interface GrantedSkillBadge {
  readonly slot: 1 | 2 | 3 | 4;
  readonly id: string;
  readonly name: string;
  readonly tag: string;
  readonly summary: string;
}

export type SkillEquipItemLike = (Item | SkillGrantingItem) & {
  readonly name?: string;
  readonly stats?: CombatStatsInput;
  readonly affixes?: readonly { readonly id: string; readonly stat: string; readonly value: number }[];
  readonly grantedSkill?: GrantedSkillBadge | null;
  readonly grantedSkills?: readonly string[];
  readonly sockets?: {
    readonly lens?:
      | ((Item | SkillGrantingItem) & {
          readonly name?: string;
          readonly stats?: CombatStatsInput;
          readonly grantedSkill?: GrantedSkillBadge | null;
          readonly grantedSkills?: readonly string[];
        })
      | null;
    readonly cue?:
      | ((Item | SkillGrantingItem) & {
          readonly name?: string;
          readonly stats?: CombatStatsInput;
          readonly grantedSkill?: GrantedSkillBadge | null;
          readonly grantedSkills?: readonly string[];
        })
      | null;
  } | null;
};

export type EquippedOrSkillMap = Partial<Record<ItemSlot, SkillEquipItemLike | null>>;

export interface CombatProfileInput {
  readonly equipped?: Equipped;
  /** Optional stat sheet override (defaults to `sheet(equipped)`). */
  readonly stats?: CombatStatsInput;
  readonly character?: Partial<CharacterInfo>;
  /** Active kill streak for streak attack-speed bonus (default 0). */
  readonly streak?: number;
  /** Current HP (defaults to computed `hpMax`). */
  readonly hp?: number;
  /** Optional `hpMax` override (defaults to `maxHpFor(level, retention)`). */
  readonly hpMax?: number;
  /** Current energy (defaults to computed `energyMax`). */
  readonly energy?: number;
  /** Optional `energyMax` override (defaults to `PLAYER.baseEnergy + caffeine`). */
  readonly energyMax?: number;
  /** Optional explicit resistance overrides in percentage points. */
  readonly resistances?: Partial<Record<AilmentId, number>>;
  /** Read-only active ailments snapshot or state. */
  readonly ailments?: AilmentsSnapshot | AilmentState | null;
  /** Read-only survival passives state. */
  readonly passives?: PassiveSkillsState | null;
  /** Optional Rig Frame modules used for passive unlock resolution when `passives` is omitted. */
  readonly rigModules?: PassiveUnlockInput['rigModules'];
  /** Optional explicit passive unlocks used when `passives` is omitted. */
  readonly explicitPassives?: readonly SurvivalPassiveId[];
  /** Optional initial passive unlock map used when `passives` is omitted. */
  readonly unlockedPassives?: Partial<Record<SurvivalPassiveId, boolean | readonly PassiveUnlockSource[]>>;
  /** When true and `stats` is omitted, merges `PASSIVE_DEFS[id].staticStats` for unlocked passives. */
  readonly includePassiveStaticStats?: boolean;
  /** Optional live 1-2-3-4 skill loadout state from simulation. */
  readonly skillLoadout?: SkillLoadoutState | null;
  /** Optional weapon base damage override (defaults to `weaponBaseDamage(equipped.weapon)`). */
  readonly weaponBaseDamage?: number;
}

export type CombatFormulaKey =
  | 'dps'
  | 'expectedHit'
  | 'baseHit'
  | 'critChance'
  | 'critMult'
  | 'attackSpeed'
  | 'ehp'
  | 'hpMax'
  | 'armorMitigation'
  | 'shield'
  | 'energyMax'
  | 'resistBurn'
  | 'resistPoison'
  | 'resistShock'
  | 'moveSpeed'
  | 'dodgeDistance'
  | 'dodgeCooldown';

export interface CombatFormulaEntry {
  readonly key: CombatFormulaKey;
  readonly label: string;
  readonly equation: string;
  readonly expanded: string;
  readonly valueText: string;
}

export interface CombatOffenseSummary {
  readonly dps: number;
  readonly comboDps: number;
  readonly expectedHit: number;
  readonly baseHit: number;
  readonly weaponBase: number;
  readonly damagePct: number;
  readonly critChance: number;
  readonly critChancePct: number;
  readonly critMult: number;
  readonly attackSpeedPct: number;
  readonly streakAttackSpeedPct: number;
  readonly effectiveAttackSpeedPct: number;
  readonly attackSpeedScalePct: number;
  readonly attacksPerSec: number;
  readonly comboCycleSteps: number;
  readonly comboHits: readonly [number, number, number];
  readonly avgComboMult: number;
  readonly staggerPct: number;
  readonly leechPct: number;
  readonly waterfall: Waterfall;
  readonly formulas: {
    readonly dps: string;
    readonly expectedHit: string;
    readonly baseHit: string;
    readonly critChance: string;
    readonly critMult: string;
    readonly attackSpeed: string;
  };
}

export interface ResistanceSummary {
  readonly id: AilmentId;
  readonly label: string;
  readonly statKey: ResistStatKey;
  readonly rawPct: number;
  readonly effectivePct: number;
  readonly buildupMult: number;
  readonly capPct: number;
  readonly formula: string;
}

export interface CombatSurvivalSummary {
  readonly hp: number;
  readonly hpMax: number;
  readonly ehp: number;
  readonly effectiveEhp: number;
  readonly armor: number;
  readonly baseArmor: number;
  readonly bonusArmor: number;
  readonly armorMitigation: number;
  readonly armorMitigationPct: number;
  readonly passiveDrPct: number;
  readonly capacitorShield: number;
  readonly capacitorShieldMax: number;
  readonly overShield: number;
  readonly overShieldMax: number;
  readonly totalShield: number;
  readonly totalShieldMax: number;
  readonly energy: number;
  readonly energyMax: number;
  readonly energyRegenPerSec: number;
  readonly resistances: Record<AilmentId, ResistanceSummary>;
  readonly formulas: {
    readonly ehp: string;
    readonly hpMax: string;
    readonly armor: string;
    readonly shield: string;
    readonly energyMax: string;
    readonly resistBurn: string;
    readonly resistPoison: string;
    readonly resistShock: string;
  };
}

export interface CombatMobilitySummary {
  readonly moveSpeedMps: number;
  readonly baseMoveSpeedMps: number;
  readonly moveSpeedPct: number;
  readonly moveSpeedBonusPct: number;
  readonly moveSpeedScalePct: number;
  readonly dodgeDistanceM: number;
  readonly baseDodgeDistanceM: number;
  readonly dodgeDistancePct: number;
  readonly dodgeCooldownSteps: number;
  readonly dodgeCooldownSec: number;
  readonly dodgeRecoverySteps: number;
  readonly dodgeRecoverySec: number;
  readonly cooldownPct: number;
  readonly dodgeIframesSteps: number;
  readonly dodgeIframesSec: number;
  readonly dodgeEnergyCost: number;
  readonly formulas: {
    readonly moveSpeed: string;
    readonly dodgeDistance: string;
    readonly dodgeCooldown: string;
  };
}

export interface SurvivalPassiveSummary {
  readonly id: SurvivalPassiveId;
  readonly code: string;
  readonly name: string;
  readonly unlockLevel: number | null;
  readonly unlocked: boolean;
  readonly active: boolean;
  readonly sources: readonly PassiveUnlockSource[];
  readonly cooldownSteps: number;
  readonly cooldownSec: number;
  readonly statusText: string;
  readonly effectSummary: string;
}

export interface CombatPassivesSummary {
  readonly items: readonly SurvivalPassiveSummary[];
  readonly unlocked: readonly SurvivalPassiveSummary[];
  readonly active: readonly SurvivalPassiveSummary[];
  readonly unlockedCount: number;
  readonly activeCount: number;
  readonly summaryText: string;
}

export interface AilmentMasteryEntry {
  readonly id: AilmentId;
  readonly label: string;
  readonly active: boolean;
  readonly stacks: number;
  readonly maxStacks: number;
  readonly buildup: number;
  readonly threshold: number;
  readonly buildupPct: number;
  readonly remainingSteps: number;
  readonly remainingSec: number;
  readonly immunitySteps: number;
  readonly immunitySec: number;
  readonly resistPct: number;
  readonly resistBuildupMult: number;
  readonly thermalGroundingMult: number;
  readonly buildupMult: number;
  readonly dotMult: number;
  readonly formula: string;
}

export interface AilmentSynergySummary {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

export interface AilmentMasterySummary {
  readonly ailments: Record<AilmentId, AilmentMasteryEntry>;
  readonly activeCount: number;
  readonly dominantAilment: AilmentId | null;
  readonly incomingDamageMult: number;
  readonly healMult: number;
  readonly thermalGroundingActive: boolean;
  readonly thermalBuildupMult: number;
  readonly thermalDotMult: number;
  readonly splatterPct: number;
  readonly staggerPct: number;
  readonly cyanPaintSynergy: {
    readonly shockBuildupMult: number;
    readonly burnDecayMult: number;
  };
  readonly synergies: readonly AilmentSynergySummary[];
  readonly formula: string;
}

export interface GrantedSkillPreviewSlot {
  readonly slot: 1 | 2 | 3 | 4;
  readonly slotIndex: SkillSlotIndex;
  readonly empty: boolean;
  readonly skillId: string | null;
  readonly name: string;
  readonly description: string;
  readonly tag: string;
  readonly sourceItemId: number | null;
  readonly sourceItemName: string | null;
  readonly sourceSlot: SkillSourceSlot | null;
  readonly energyCost: number;
  readonly cooldownSteps: number;
  readonly baseCooldownSteps: number;
  readonly cooldownSec: number;
  readonly charges: number;
  readonly maxCharges: number;
  readonly damageMult: number;
  readonly estimatedDamage: number;
  readonly dodgeCancelable: boolean;
  readonly channeled: boolean;
  readonly formula: string;
}

export type GrantedSkillPreviewTuple = readonly [
  GrantedSkillPreviewSlot,
  GrantedSkillPreviewSlot,
  GrantedSkillPreviewSlot,
  GrantedSkillPreviewSlot,
];

export interface CombatProfileViewModel {
  readonly character: {
    readonly level: number;
    readonly xp: number;
    readonly xpNext: number;
    readonly weaponClass: WeaponClass;
    readonly weaponClassName: string;
    readonly hasWeapon: boolean;
  };
  readonly stats: CombatStatsInput;
  readonly offense: CombatOffenseSummary;
  readonly survival: CombatSurvivalSummary;
  readonly mobility: CombatMobilitySummary;
  readonly survivalPassives: CombatPassivesSummary;
  readonly ailmentMastery: AilmentMasterySummary;
  readonly grantedSkills: GrantedSkillPreviewTuple;
  readonly formulas: Record<CombatFormulaKey, CombatFormulaEntry>;
  readonly radar: {
    readonly base: RadarValues;
    readonly build: RadarValues;
  };
}

const AILMENT_LABELS: Readonly<Record<AilmentId, string>> = {
  burn: 'BURN',
  poison: 'POISON',
  shock: 'SHOCK',
};

const SOURCE_SLOT_NAMES: Readonly<Record<SkillSourceSlot, string>> = {
  weapon: 'Weapon',
  head: 'Headgear',
  chest: 'Rig Frame',
  gloves: 'Gloves',
  boots: 'Boots',
  lanyard: 'Lanyard',
  lens: 'Lens Module',
  cue: 'Cue Core',
};

const PASSIVE_EFFECT_SUMMARIES: Readonly<Record<SurvivalPassiveId, string>> = {
  emergency_capacitor: 'Cheat-death at 15% HP + 50% HP shield (45.0s CD)',
  reactive_carapace: 'On hit: +8 Armor & +7% DR per stack (max 5 stacks / 35% DR)',
  kinetic_siphon: 'Crit +3 HP/+6 Shield · Kill +6 HP/+12 Shield',
  thermal_grounding: '-30% Ailment buildup & -25% DoT tick damage',
  evade_phase: '1.5s post-dodge: 30% DR & 1 projectile deflection',
  adrenaline_surge: 'Below 35% HP: +25% Move Speed, +40% Energy Regen, 1.5x Dodge CD rate',
  auto_stim_injector: 'Below 20% HP: auto-triggers Stim (10.0s CD)',
  reinforced_bulkhead: 'Cover/stillness regenerates Over-Shield up to 30% HP',
};

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : Math.min(v, max);
}

function finiteOrZero(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function normalizeEquipped(equipped?: Equipped): Equipped {
  return {
    weapon: equipped?.weapon ?? null,
    head: equipped?.head ?? null,
    chest: equipped?.chest ?? null,
    gloves: equipped?.gloves ?? null,
    boots: equipped?.boots ?? null,
    lanyard: equipped?.lanyard ?? null,
  };
}

function collectEquippedResistance(equipped: Equipped, key: ResistStatKey): number {
  let total = 0;
  const addFromItem = (item: SkillEquipItemLike | null | undefined): void => {
    if (!item) return;
    total += finiteOrZero(item.stats?.[key]);
    if (Array.isArray(item.affixes)) {
      for (const af of item.affixes) {
        if ((af.stat as string) === key) total += finiteOrZero(af.value);
      }
    }
    if (item.sockets) {
      addFromItem(item.sockets.lens);
      addFromItem(item.sockets.cue);
    }
  };
  for (const slot of ITEM_SLOTS) {
    addFromItem(equipped[slot] as SkillEquipItemLike | null);
  }
  return total;
}

function collectPassiveStaticStats(unlocked: Readonly<Record<SurvivalPassiveId, boolean>>): Stats {
  const staticStats: Stats = {};
  for (const id of SURVIVAL_PASSIVE_IDS) {
    if (!unlocked[id]) continue;
    const defStats = PASSIVE_DEFS[id].staticStats;
    for (const k of STAT_KEYS) {
      const val = defStats[k];
      if (val !== undefined) staticStats[k] = (staticStats[k] ?? 0) + val;
    }
  }
  return staticStats;
}

function resolvePassivesSnapshot(
  equipped: Equipped,
  level: number,
  input: CombatProfileInput,
): { state: PassiveSkillsState; staticStats: Stats } {
  if (input.passives) {
    return { state: input.passives, staticStats: collectPassiveStaticStats(input.passives.unlocked) };
  }

  const state = createPassiveSkillsState();
  recomputePassiveUnlocks(state, {
    equipped,
    rigModules: input.rigModules,
    level,
    explicit: input.explicitPassives,
  });

  if (input.unlockedPassives) {
    for (const id of SURVIVAL_PASSIVE_IDS) {
      const entry = input.unlockedPassives[id];
      if (!entry) continue;
      if (entry === true) {
        state.unlocked[id] = true;
        if (state.sources[id].length === 0) state.sources[id] = ['debug'];
      } else if (Array.isArray(entry) && entry.length > 0) {
        state.unlocked[id] = true;
        for (const src of entry) {
          if (!state.sources[id].includes(src)) state.sources[id].push(src);
        }
      }
    }
  }

  return { state, staticStats: collectPassiveStaticStats(state.unlocked) };
}

function mergeStats(base: CombatStatsInput, extra: Stats): CombatStatsInput {
  const out: CombatStatsInput = { ...base };
  for (const k of STAT_KEYS) {
    const val = extra[k];
    if (val !== undefined) out[k] = (out[k] ?? 0) + val;
  }
  return out;
}

function formatSkillTitleFromId(skillId: string): string {
  return skillId
    .split('_')
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(' ');
}

function lookupSourceItemName(
  equipped: EquippedOrSkillMap,
  sourceItemId: number | null,
  sourceSlot: SkillSourceSlot | null,
): string | null {
  if (sourceItemId !== null) {
    for (const slot of ITEM_SLOTS) {
      const item = equipped[slot];
      if (!item) continue;
      if (item.id === sourceItemId && typeof item.name === 'string' && item.name.trim().length > 0) {
        return item.name.trim();
      }
      const lens = item.sockets?.lens;
      if (lens && lens.id === sourceItemId && typeof lens.name === 'string' && lens.name.trim().length > 0) {
        return lens.name.trim();
      }
      const cue = item.sockets?.cue;
      if (cue && cue.id === sourceItemId && typeof cue.name === 'string' && cue.name.trim().length > 0) {
        return cue.name.trim();
      }
    }
  }
  if (sourceSlot) return SOURCE_SLOT_NAMES[sourceSlot];
  return null;
}

function buildEmptySkillSlot(slotIndex: SkillSlotIndex): GrantedSkillPreviewSlot {
  const slot = (slotIndex + 1) as 1 | 2 | 3 | 4;
  return {
    slot,
    slotIndex,
    empty: true,
    skillId: null,
    name: 'EMPTY',
    description: 'No active skill granted.',
    tag: 'EMPTY',
    sourceItemId: null,
    sourceItemName: null,
    sourceSlot: null,
    energyCost: 0,
    cooldownSteps: 0,
    baseCooldownSteps: 0,
    cooldownSec: 0,
    charges: 0,
    maxCharges: 0,
    damageMult: 0,
    estimatedDamage: 0,
    dodgeCancelable: false,
    channeled: false,
    formula: `Slot ${slot}: Unbound`,
  };
}

interface SkillCandidate {
  readonly skillId: string;
  readonly preferredSlotIndex: SkillSlotIndex | null;
  readonly sourceItemId: number | null;
  readonly sourceItemName: string | null;
  readonly sourceSlot: SkillSourceSlot | null;
  readonly badge?: GrantedSkillBadge | null;
}

function buildGrantedSlotEntry(
  slotIndex: SkillSlotIndex,
  skillId: string,
  sourceItemId: number | null,
  sourceItemName: string | null,
  sourceSlot: SkillSourceSlot | null,
  cdrPct: number,
  baseHit: number,
  badge?: GrantedSkillBadge | null,
  liveSlot?: { charges: number; maxCharges: number; cooldownSteps: number },
): GrantedSkillPreviewSlot {
  const slot = (slotIndex + 1) as 1 | 2 | 3 | 4;
  const cdrMult = Math.max(0.2, 1 - cdrPct / 100);

  if (Object.hasOwn(SKILL_DEFS, skillId)) {
    const def = SKILL_DEFS[skillId as SkillId];
    const baseCd = def.cooldownSteps;
    const effCd = Math.max(1, Math.round(baseCd * cdrMult));
    const cdSec = effCd / STEPS_PER_SECOND;
    const estDmg = baseHit * def.damageMult;
    const maxCharges = liveSlot?.maxCharges ?? def.maxCharges;
    const charges = liveSlot?.charges ?? maxCharges;
    return {
      slot,
      slotIndex,
      empty: false,
      skillId,
      name: badge?.name || def.name,
      description: badge?.summary || def.description,
      tag: badge?.tag || def.delivery.toUpperCase(),
      sourceItemId,
      sourceItemName,
      sourceSlot,
      energyCost: def.energyCost,
      cooldownSteps: liveSlot?.cooldownSteps ?? effCd,
      baseCooldownSteps: baseCd,
      cooldownSec: cdSec,
      charges,
      maxCharges,
      damageMult: def.damageMult,
      estimatedDamage: estDmg,
      dodgeCancelable: def.dodgeCancelable,
      channeled: def.channeled,
      formula: `${badge?.name || def.name}: ${def.damageMult.toFixed(2)}× Hit (${fmt1(estDmg)}), ${def.energyCost} Energy, ${cdSec.toFixed(1)}s CD`,
    };
  }

  const spec = getSkillSpec(skillId);
  if (spec) {
    const baseCd = spec.cooldownSteps;
    const effCd = Math.max(1, Math.round(baseCd * cdrMult));
    const cdSec = effCd / STEPS_PER_SECOND;
    const estDmg = baseHit * spec.damageMult;
    const maxCharges = liveSlot?.maxCharges ?? spec.maxCharges;
    const charges = liveSlot?.charges ?? maxCharges;
    return {
      slot,
      slotIndex,
      empty: false,
      skillId,
      name: badge?.name || spec.name,
      description: badge?.summary || spec.description,
      tag: badge?.tag || spec.category.toUpperCase(),
      sourceItemId,
      sourceItemName,
      sourceSlot,
      energyCost: spec.energyCost,
      cooldownSteps: liveSlot?.cooldownSteps ?? effCd,
      baseCooldownSteps: baseCd,
      cooldownSec: cdSec,
      charges,
      maxCharges,
      damageMult: spec.damageMult,
      estimatedDamage: estDmg,
      dodgeCancelable: spec.dodgeCancelable,
      channeled: false,
      formula: `${badge?.name || spec.name}: ${spec.damageMult.toFixed(2)}× Hit (${fmt1(estDmg)}), ${spec.energyCost} Energy, ${cdSec.toFixed(1)}s CD`,
    };
  }

  const fallbackName = badge?.name?.trim() || formatSkillTitleFromId(skillId);
  const fallbackDesc = badge?.summary?.trim() || 'Item-granted active skill.';
  const fallbackTag = badge?.tag?.trim() || 'SKILL';
  return {
    slot,
    slotIndex,
    empty: false,
    skillId,
    name: fallbackName,
    description: fallbackDesc,
    tag: fallbackTag,
    sourceItemId,
    sourceItemName,
    sourceSlot,
    energyCost: 0,
    cooldownSteps: liveSlot?.cooldownSteps ?? 0,
    baseCooldownSteps: 0,
    cooldownSec: (liveSlot?.cooldownSteps ?? 0) / STEPS_PER_SECOND,
    charges: liveSlot?.charges ?? 1,
    maxCharges: liveSlot?.maxCharges ?? 1,
    damageMult: 1,
    estimatedDamage: baseHit,
    dodgeCancelable: true,
    channeled: false,
    formula: `${fallbackName}: ${fallbackDesc}`,
  };
}

/**
 * Resolves the 1-2-3-4 Granted Skill Preview slots deterministically from equipped items,
 * socketed Lens/Cue modules, and optional live `SkillLoadoutState`.
 */
export function resolveGrantedSkillPreview(
  equippedInput: EquippedOrSkillMap,
  options?: {
    readonly skillLoadout?: SkillLoadoutState | null;
    readonly cooldownPct?: number;
    readonly baseHit?: number;
  },
): GrantedSkillPreviewTuple {
  const cdrPct = options?.cooldownPct ?? 0;
  const baseHit = options?.baseHit ?? 0;
  const loadout = options?.skillLoadout ?? null;

  if (loadout?.slots.some((s) => s.skillId !== null)) {
    const out: GrantedSkillPreviewSlot[] = [];
    for (let i = 0; i < 4; i++) {
      const idx = i as SkillSlotIndex;
      const slotState = loadout.slots[idx];
      if (!slotState?.skillId) {
        out.push(buildEmptySkillSlot(idx));
        continue;
      }
      const sourceName = lookupSourceItemName(equippedInput, slotState.sourceItemId, slotState.sourceSlot);
      out.push(
        buildGrantedSlotEntry(
          idx,
          slotState.skillId,
          slotState.sourceItemId,
          sourceName,
          slotState.sourceSlot,
          cdrPct,
          baseHit,
          null,
          {
            charges: slotState.charges,
            maxCharges: slotState.maxCharges,
            cooldownSteps: slotState.cooldownSteps,
          },
        ),
      );
    }
    return [
      out[0] ?? buildEmptySkillSlot(0),
      out[1] ?? buildEmptySkillSlot(1),
      out[2] ?? buildEmptySkillSlot(2),
      out[3] ?? buildEmptySkillSlot(3),
    ];
  }

  const candidates: SkillCandidate[] = [];
  const pushCarrier = (
    carrier:
      | {
          readonly id?: number;
          readonly name?: string;
          readonly grantedSkill?: GrantedSkillBadge | null;
          readonly grantedSkills?: readonly string[];
        }
      | null
      | undefined,
    sourceSlot: SkillSourceSlot,
  ): void => {
    if (!carrier) return;
    const sourceItemId = typeof carrier.id === 'number' ? carrier.id : null;
    const sourceItemName =
      typeof carrier.name === 'string' && carrier.name.trim().length > 0
        ? carrier.name.trim()
        : SOURCE_SLOT_NAMES[sourceSlot];

    if (carrier.grantedSkill && typeof carrier.grantedSkill.id === 'string' && carrier.grantedSkill.id) {
      const preferred =
        carrier.grantedSkill.slot >= 1 && carrier.grantedSkill.slot <= 4
          ? ((carrier.grantedSkill.slot - 1) as SkillSlotIndex)
          : null;
      candidates.push({
        skillId: carrier.grantedSkill.id,
        preferredSlotIndex: preferred,
        sourceItemId,
        sourceItemName,
        sourceSlot,
        badge: carrier.grantedSkill,
      });
    }

    if (Array.isArray(carrier.grantedSkills)) {
      for (const rawId of carrier.grantedSkills) {
        if (typeof rawId === 'string' && rawId.length > 0) {
          candidates.push({
            skillId: rawId,
            preferredSlotIndex: null,
            sourceItemId,
            sourceItemName,
            sourceSlot,
          });
        }
      }
    }
  };

  for (const slot of ITEM_SLOTS) {
    const item = equippedInput[slot];
    if (!item) continue;
    pushCarrier(item, slot);
    if (item.sockets) {
      pushCarrier(item.sockets.lens, 'lens');
      pushCarrier(item.sockets.cue, 'cue');
    }
  }

  const slots: (GrantedSkillPreviewSlot | null)[] = [null, null, null, null];
  const seenSkillIds = new Set<string>();

  // Pass 1: honor explicit 1..4 slot bindings (`grantedSkill.slot`).
  for (const c of candidates) {
    if (c.preferredSlotIndex === null || seenSkillIds.has(c.skillId)) continue;
    if (slots[c.preferredSlotIndex] !== null) continue;
    seenSkillIds.add(c.skillId);
    slots[c.preferredSlotIndex] = buildGrantedSlotEntry(
      c.preferredSlotIndex,
      c.skillId,
      c.sourceItemId,
      c.sourceItemName,
      c.sourceSlot,
      cdrPct,
      baseHit,
      c.badge,
    );
  }

  // Pass 2: assign remaining unique skills to first open slot 0..3.
  for (const c of candidates) {
    if (seenSkillIds.has(c.skillId)) continue;
    const freeIdx = slots.indexOf(null);
    if (freeIdx < 0) break;
    const idx = freeIdx as SkillSlotIndex;
    seenSkillIds.add(c.skillId);
    slots[idx] = buildGrantedSlotEntry(
      idx,
      c.skillId,
      c.sourceItemId,
      c.sourceItemName,
      c.sourceSlot,
      cdrPct,
      baseHit,
      c.badge,
    );
  }

  return [
    slots[0] ?? buildEmptySkillSlot(0),
    slots[1] ?? buildEmptySkillSlot(1),
    slots[2] ?? buildEmptySkillSlot(2),
    slots[3] ?? buildEmptySkillSlot(3),
  ];
}

function buildFormulaEntry(
  key: CombatFormulaKey,
  label: string,
  equation: string,
  expanded: string,
  valueText: string,
): CombatFormulaEntry {
  return { key, label, equation, expanded, valueText };
}

/**
 * Pure deterministic builder for the Character Sheet Combat Profile view model:
 * Offense, Survival (EHP/Armor/Shield/Resistances), Mobility, Survival Passives,
 * Ailment Mastery, hover/focus formula strings, and 1-2-3-4 Granted Skill Preview.
 */
export function buildCombatProfileViewModel(input: CombatProfileInput = {}): CombatProfileViewModel {
  const equipped = normalizeEquipped(input.equipped);
  const level = Math.max(1, Math.floor(input.character?.level ?? DEFAULT_CHARACTER.level));
  const xp = Math.max(0, input.character?.xp ?? DEFAULT_CHARACTER.xp);
  const xpNext = Math.max(1, input.character?.xpNext ?? xpForLevel(level));
  const weaponClass =
    input.character?.weaponClass ?? equipped.weapon?.weaponClass ?? DEFAULT_CHARACTER.weaponClass;
  const hasWeapon = input.character?.hasWeapon ?? equipped.weapon !== null;

  const { state: passiveState, staticStats: passiveStaticStats } = resolvePassivesSnapshot(
    equipped,
    level,
    input,
  );

  const rawSheet = input.stats ? { ...input.stats } : (sheet(equipped) as CombatStatsInput);
  const stats =
    !input.stats && input.includePassiveStaticStats ? mergeStats(rawSheet, passiveStaticStats) : rawSheet;

  // Offense
  const W = WEAPONS[weaponClass];
  const weaponBase = input.weaponBaseDamage ?? weaponBaseDamage(equipped.weapon);
  const wf = waterfall(stats, weaponBase, level, weaponClass, hasWeapon);
  const flatTotal = stats.damage ?? 0;
  const baseDamageUsed = flatTotal > 0 ? flatTotal : W.baseDamage * (hasWeapon ? 1 : UNARMED_DAMAGE_SHARE);
  const lvlMult = weaponLevelMult(level);
  const damagePct = stats.damagePct ?? 0;
  const streak = Math.max(0, Math.floor(input.streak ?? 0));
  const attackSpeedPct = stats.attackSpeedPct ?? 0;
  const streakBonusPct = streakAttackSpeedPct(streak);
  const effectiveAttackSpeedPct = attackSpeedPct + streakBonusPct;
  const attackSpeedMult = Math.max(0.1, 1 + effectiveAttackSpeedPct / 100);
  const attackSpeedScalePct = Math.max(10, 100 + effectiveAttackSpeedPct);

  let comboCycleSteps = 0;
  for (let k = 0; k < 3; k++) {
    const idx = k as 0 | 1 | 2;
    comboCycleSteps +=
      Math.max(1, Math.round(W.windup[idx] / attackSpeedMult)) +
      Math.max(1, Math.round(W.active[idx] / attackSpeedMult)) +
      Math.max(1, Math.round(W.recover[idx] / attackSpeedMult));
  }
  const attacksPerSec = (STEPS_PER_SECOND * 3) / comboCycleSteps;
  const dps = wf.expected * attacksPerSec;
  const comboHits: readonly [number, number, number] = [
    wf.expected * W.mult[0],
    wf.expected * W.mult[1],
    wf.expected * W.mult[2],
  ];
  const avgComboMult = (W.mult[0] + W.mult[1] + W.mult[2]) / 3;
  const comboDps = wf.expected * avgComboMult * attacksPerSec;

  // Survival & Armor & Shields
  const retention = stats.retention ?? 0;
  const hpMax = Math.max(1, input.hpMax ?? maxHpFor(level, retention));
  const hp = clampNum(input.hp ?? hpMax, 0, hpMax);
  const baseArmor = Math.max(0, stats.armor ?? 0);
  const bonusArmor = passiveState.unlocked.reactive_carapace
    ? passiveState.carapaceStacks * PASSIVE_DEFS.reactive_carapace.armorPerStack
    : 0;
  const armor = baseArmor + bonusArmor;
  const damageTakenFactor = PLAYER.armorScale / (PLAYER.armorScale + armor);
  const armorMitigation = 1 - damageTakenFactor;
  const armorMitigationPct = armorMitigation * 100;
  const ehp = hpMax / damageTakenFactor;

  const carapaceDr = passiveState.unlocked.reactive_carapace
    ? Math.min(
        PASSIVE_DEFS.reactive_carapace.maxDr,
        passiveState.carapaceStacks * PASSIVE_DEFS.reactive_carapace.drPerStack,
      )
    : 0;
  const evadeDr =
    passiveState.unlocked.evade_phase && passiveState.evadePhaseSteps > 0
      ? PASSIVE_DEFS.evade_phase.damageReduction
      : 0;
  const passiveDrMult = (1 - carapaceDr) * (1 - evadeDr);
  const passiveDrPct = (1 - passiveDrMult) * 100;

  const capacitorShield = Math.max(0, passiveState.capacitorShield);
  const capacitorShieldMax =
    passiveState.capacitorShieldMax > 0
      ? passiveState.capacitorShieldMax
      : passiveState.unlocked.kinetic_siphon
        ? Math.max(
            PASSIVE_DEFS.kinetic_siphon.shieldCapBase,
            Math.round(hpMax * PASSIVE_DEFS.kinetic_siphon.shieldCapPct),
          )
        : passiveState.unlocked.emergency_capacitor
          ? Math.max(
              PASSIVE_DEFS.emergency_capacitor.minShieldAmount,
              Math.round(hpMax * PASSIVE_DEFS.emergency_capacitor.shieldMaxPct),
            )
          : 0;
  const overShield = Math.max(0, passiveState.overShield);
  const overShieldMax =
    passiveState.overShieldMax > 0
      ? passiveState.overShieldMax
      : passiveState.unlocked.reinforced_bulkhead
        ? Math.max(
            PASSIVE_DEFS.reinforced_bulkhead.overShieldMaxBase,
            Math.round(hpMax * PASSIVE_DEFS.reinforced_bulkhead.overShieldMaxPct),
          )
        : 0;
  const totalShield = capacitorShield + overShield;
  const totalShieldMax = capacitorShieldMax + overShieldMax;

  const adrenalineActive = Boolean(passiveState.unlocked.adrenaline_surge && passiveState.adrenalineActive);
  const energyMax = Math.max(1, input.energyMax ?? PLAYER.baseEnergy + (stats.caffeine ?? 0));
  const energy = clampNum(input.energy ?? energyMax, 0, energyMax);
  const energyRegenPerSec =
    PLAYER.energyRegenPerSecond * (adrenalineActive ? PASSIVE_DEFS.adrenaline_surge.energyRegenMult : 1);

  // Ailments & Resistances
  const thermalGroundingActive = passiveState.unlocked.thermal_grounding;
  const thermalBuildupMult = thermalGroundingActive ? PASSIVE_DEFS.thermal_grounding.buildupMult : 1;
  const thermalDotMult = thermalGroundingActive ? PASSIVE_DEFS.thermal_grounding.dotMult : 1;

  const resistances = {} as Record<AilmentId, ResistanceSummary>;
  const ailmentEntries = {} as Record<AilmentId, AilmentMasteryEntry>;
  let activeAilmentCount = 0;
  let anyAilmentPressure = false;
  let dominantAilment: AilmentId | null = null;
  let dominantScore = -1;

  const capPct = (1 - AILMENT_RESIST_BOUNDS.minMult) * 100;

  for (const id of AILMENT_IDS) {
    const def = AILMENT_DEFS[id];
    const override = input.resistances?.[id];
    const rawPct =
      override !== undefined
        ? override
        : input.stats
          ? finiteOrZero(input.stats[def.resistStat])
          : collectEquippedResistance(equipped, def.resistStat);
    const resistBuildupMult = clampNum(
      1 - rawPct / 100,
      AILMENT_RESIST_BOUNDS.minMult,
      AILMENT_RESIST_BOUNDS.maxMult,
    );
    const effectivePct = (1 - resistBuildupMult) * 100;
    const totalBuildupMult = resistBuildupMult * thermalBuildupMult;

    const slot = input.ailments?.[id];
    const isActive = Boolean(slot?.active);
    const buildup = Math.max(0, finiteOrZero(slot?.buildup));
    const threshold =
      slot && 'threshold' in slot && typeof slot.threshold === 'number' && slot.threshold > 0
        ? slot.threshold
        : def.threshold;
    const buildupPct = clampNum(Math.round((buildup / threshold) * 100), 0, 100);
    const stacks = isActive
      ? Math.min(def.maxStacks, Math.max(0, Math.floor(finiteOrZero(slot?.stacks))))
      : 0;
    const remainingSteps = isActive ? Math.max(0, Math.floor(finiteOrZero(slot?.remainingSteps))) : 0;
    const immunitySteps = Math.max(0, Math.floor(finiteOrZero(slot?.immunitySteps)));

    if (isActive) activeAilmentCount++;
    if (isActive || buildup > 0) anyAilmentPressure = true;

    const score = isActive ? 1000 + stacks * 100 + remainingSteps : buildup > 0 ? buildupPct : -1;
    if (score > dominantScore && (isActive || buildup > 0)) {
      dominantScore = score;
      dominantAilment = id;
    }

    const resFormula = `${AILMENT_LABELS[id]} Buildup = clamp(1 - ${fmt1(rawPct)}% / 100, ${AILMENT_RESIST_BOUNDS.minMult.toFixed(2)}, ${AILMENT_RESIST_BOUNDS.maxMult.toFixed(2)}) = ${resistBuildupMult.toFixed(2)}×`;
    resistances[id] = {
      id,
      label: AILMENT_LABELS[id],
      statKey: def.resistStat,
      rawPct,
      effectivePct,
      buildupMult: resistBuildupMult,
      capPct,
      formula: resFormula,
    };

    const masteryFormula = thermalGroundingActive
      ? `${AILMENT_LABELS[id]} Buildup = ${resistBuildupMult.toFixed(2)}× × ${thermalBuildupMult.toFixed(2)} (GND) = ${totalBuildupMult.toFixed(2)}×`
      : resFormula;

    ailmentEntries[id] = {
      id,
      label: AILMENT_LABELS[id],
      active: isActive,
      stacks,
      maxStacks: def.maxStacks,
      buildup,
      threshold,
      buildupPct,
      remainingSteps,
      remainingSec: remainingSteps / STEPS_PER_SECOND,
      immunitySteps,
      immunitySec: immunitySteps / STEPS_PER_SECOND,
      resistPct: rawPct,
      resistBuildupMult,
      thermalGroundingMult: thermalBuildupMult,
      buildupMult: totalBuildupMult,
      dotMult: thermalDotMult,
      formula: masteryFormula,
    };
  }

  const incomingDamageMult = input.ailments ? ailmentIncomingDamageMult(input.ailments as AilmentState) : 1;
  const healMult = input.ailments ? ailmentHealMult(input.ailments as AilmentState) : 1;
  const effectiveEhp = (hpMax + totalShield) / (damageTakenFactor * passiveDrMult * incomingDamageMult);

  // Mobility
  const moveSpeedPct = stats.moveSpeedPct ?? 0;
  const moveSpeedBonusPct = adrenalineActive ? PASSIVE_DEFS.adrenaline_surge.moveSpeedBonusPct : 0;
  const moveSpeedMps = PLAYER.speed * (1 + moveSpeedPct / 100) * (1 + moveSpeedBonusPct / 100);
  const moveSpeedScalePct = 100 + moveSpeedPct + moveSpeedBonusPct;

  const dodgeDistancePct = stats.dodgeDistancePct ?? 0;
  const dodgeDistanceM = DODGE.distance * (1 + dodgeDistancePct / 100);
  const cooldownPct = stats.cooldownPct ?? 0;
  const cdrMult = Math.max(0.2, 1 - cooldownPct / 100);
  const dodgeRecoverySteps = Math.round(DODGE.cooldown * cdrMult);
  const dodgeCooldownSteps = DODGE.steps + dodgeRecoverySteps;
  const dodgeCooldownSec = dodgeCooldownSteps / STEPS_PER_SECOND;
  const dodgeRecoverySec = dodgeRecoverySteps / STEPS_PER_SECOND;
  const dodgeIframesSteps = DODGE.iframes;
  const dodgeIframesSec = dodgeIframesSteps / STEPS_PER_SECOND;

  // Survival Passives summary
  const hasSiphon = passiveState.unlocked.kinetic_siphon;
  const passiveItems: SurvivalPassiveSummary[] = SURVIVAL_PASSIVE_IDS.map((id) => {
    const def = PASSIVE_DEFS[id];
    const unlocked = Boolean(passiveState.unlocked[id]);
    const cdSteps = unlocked ? Math.max(0, Math.floor(passiveState.cooldowns[id] ?? 0)) : 0;
    const cdSec = cdSteps / STEPS_PER_SECOND;

    let active = false;
    let detail = '';
    if (unlocked) {
      switch (id) {
        case 'emergency_capacitor':
          if (capacitorShield > 0 && (!hasSiphon || cdSteps > 0)) {
            active = true;
            detail = `SHD ${fmt1(capacitorShield)}`;
          }
          break;
        case 'reactive_carapace':
          if (passiveState.carapaceStacks > 0) {
            active = true;
            detail = `×${passiveState.carapaceStacks}`;
          }
          break;
        case 'kinetic_siphon':
          if (capacitorShield > 0) {
            active = true;
            detail = `SHD ${fmt1(capacitorShield)}`;
          }
          break;
        case 'thermal_grounding':
          if (anyAilmentPressure) {
            active = true;
            detail = '-30% BUILDUP';
          }
          break;
        case 'evade_phase':
          if (passiveState.evadePhaseSteps > 0) {
            active = true;
            detail = passiveState.evadeDeflectReady
              ? `DEFLECT ${(passiveState.evadePhaseSteps / STEPS_PER_SECOND).toFixed(1)}s`
              : `${(passiveState.evadePhaseSteps / STEPS_PER_SECOND).toFixed(1)}s`;
          }
          break;
        case 'adrenaline_surge':
          if (adrenalineActive) {
            active = true;
            detail = '+25% SPD';
          }
          break;
        case 'auto_stim_injector':
          active = false;
          break;
        case 'reinforced_bulkhead':
          if (overShield > 0) {
            active = true;
            detail = `OVR ${fmt1(overShield)}`;
          }
          break;
      }
    }

    const statusText = !unlocked
      ? def.unlockLevel !== null
        ? `LOCKED (LV ${def.unlockLevel})`
        : 'LOCKED'
      : active
        ? detail
          ? `ACTIVE · ${detail}`
          : 'ACTIVE'
        : cdSteps > 0
          ? `CD ${cdSec.toFixed(1)}s`
          : 'READY';

    return {
      id,
      code: def.code,
      name: def.name,
      unlockLevel: def.unlockLevel,
      unlocked,
      active,
      sources: [...passiveState.sources[id]],
      cooldownSteps: cdSteps,
      cooldownSec: cdSec,
      statusText,
      effectSummary: PASSIVE_EFFECT_SUMMARIES[id],
    };
  });

  const unlockedPassives = passiveItems.filter((p) => p.unlocked);
  const activePassives = passiveItems.filter((p) => p.active);
  const summaryText =
    unlockedPassives.length === 0
      ? 'No survival passives unlocked'
      : `${unlockedPassives.length}/${passiveItems.length} unlocked (${unlockedPassives.map((p) => p.code).join(' · ')})`;

  // Ailment Mastery synergies
  const effects: EffectId[] = itemEffects(equipped);
  const synergies: AilmentSynergySummary[] = [];
  if (thermalGroundingActive) {
    synergies.push({
      id: 'thermal_grounding',
      name: 'Thermal Grounding',
      detail: `${Math.round((1 - thermalBuildupMult) * 100)}% reduced ailment buildup, ${Math.round((1 - thermalDotMult) * 100)}% reduced DoT`,
    });
  }
  if (weaponClass === 'baton' || weaponClass === 'proptool' || effects.includes('static_debt')) {
    synergies.push({
      id: 'static_debt',
      name: 'Static Debt',
      detail: `Hits charge to ${STATIC_DEBT.max} and detonate for ${STATIC_DEBT.damageMult}× damage`,
    });
  }
  if (effects.includes('sodium_overdrive')) {
    synergies.push({
      id: 'sodium_overdrive',
      name: 'Sodium Overdrive',
      detail: 'Crits leave amber paint that blinds enemies',
    });
  }
  if (effects.includes('industrial_cyan')) {
    synergies.push({
      id: 'industrial_cyan',
      name: 'Industrial Cyan',
      detail: `Cyan paint: ×${PAINT_RULES.cyanPlayerBoost} move speed, ×${AILMENT_PAINT_SYNERGY.cyanShockBuildupMult} shock buildup, ×${AILMENT_PAINT_SYNERGY.cyanBurnDecayMult} burn decay`,
    });
  }
  if (effects.includes('missed_mark')) {
    synergies.push({
      id: 'missed_mark',
      name: 'Missed Mark',
      detail: 'Enemies striking your dodge shadow freeze',
    });
  }
  if (effects.includes('cut_to_black')) {
    synergies.push({
      id: 'cut_to_black',
      name: 'Cut to Black',
      detail: 'Crit kills stamp black void tiles',
    });
  }
  if (effects.includes('chromatic_shearing')) {
    synergies.push({
      id: 'chromatic_shearing',
      name: 'Chromatic Shearing',
      detail: `Strikes hit ${SHEARING.hits}× at ${Math.round(SHEARING.share * 100)}% damage`,
    });
  }

  // Granted 1-2-3-4 skills
  const grantedSkills = resolveGrantedSkillPreview(equipped as EquippedOrSkillMap, {
    skillLoadout: input.skillLoadout,
    cooldownPct,
    baseHit: wf.hit,
  });

  // Formulas map (hover/focus tooltips)
  const formulas: Record<CombatFormulaKey, CombatFormulaEntry> = {
    dps: buildFormulaEntry(
      'dps',
      'DPS',
      'DPS = Expected Hit × Attacks/s',
      `DPS = ${fmt1(wf.expected)} × ${attacksPerSec.toFixed(2)}/s = ${fmt1(dps)}`,
      fmt1(dps),
    ),
    expectedHit: buildFormulaEntry(
      'expectedHit',
      'Expected Hit',
      'Expected Hit = Hit × (1 + Crit% × (CritMult - 1))',
      `Expected Hit = ${fmt1(wf.hit)} × (1 + ${Math.round(wf.critChance * 100)}% × (${wf.critMult.toFixed(2)} - 1)) = ${fmt1(wf.expected)}`,
      fmt1(wf.expected),
    ),
    baseHit: buildFormulaEntry(
      'baseHit',
      'Hit Damage',
      `Hit = Base × (1 + ${LEVEL_DAMAGE_GROWTH} × (Level - 1)) × (1 + Damage% / 100)`,
      `Hit = ${fmt1(baseDamageUsed)} × ${lvlMult.toFixed(2)} × (1 + ${fmt1(damagePct)}% / 100) = ${fmt1(wf.hit)}`,
      fmt1(wf.hit),
    ),
    critChance: buildFormulaEntry(
      'critChance',
      'Crit Chance',
      `Crit% = clamp(${PLAYER.baseCritPct}% + CritChance%, 0%, 100%)`,
      `Crit% = clamp(${PLAYER.baseCritPct}% + ${fmt1(stats.critPct ?? 0)}%, 0%, 100%) = ${fmt1(wf.critChance * 100)}%`,
      `${fmt1(wf.critChance * 100)}%`,
    ),
    critMult: buildFormulaEntry(
      'critMult',
      'Crit Multiplier',
      `CritMult = ${PLAYER.critMult.toFixed(2)}× + CritDamage% / 100`,
      `CritMult = ${PLAYER.critMult.toFixed(2)}× + ${fmt1(stats.critDamagePct ?? 0)}% / 100 = ${wf.critMult.toFixed(2)}×`,
      `×${wf.critMult.toFixed(2)}`,
    ),
    attackSpeed: buildFormulaEntry(
      'attackSpeed',
      'Attack Speed',
      'Attacks/s = 180 / ComboCycleSteps(AttackSpeed% + Streak%)',
      `Attacks/s = 180 / ${comboCycleSteps} steps (${fmt1(attackSpeedScalePct)}% speed) = ${attacksPerSec.toFixed(2)}/s`,
      `${attacksPerSec.toFixed(2)}/s`,
    ),
    ehp: buildFormulaEntry(
      'ehp',
      'Effective HP',
      'EHP = HP / (1 - Mitigation)',
      `EHP = ${Math.round(hpMax)} / (1 - ${fmt1(armorMitigationPct)}%) = ${Math.round(ehp)}`,
      String(Math.round(ehp)),
    ),
    hpMax: buildFormulaEntry(
      'hpMax',
      'Max Integrity (HP)',
      `HP = ${PLAYER.baseHp} + ${PLAYER.levelHp} × (Level - 1) + Retention`,
      `HP = ${PLAYER.baseHp} + ${PLAYER.levelHp} × (${level} - 1) + ${Math.round(retention)} = ${Math.round(hpMax)}`,
      String(Math.round(hpMax)),
    ),
    armorMitigation: buildFormulaEntry(
      'armorMitigation',
      'Armor Mitigation',
      `Mitigation = Armor / (${PLAYER.armorScale} + Armor)`,
      `Mitigation = ${Math.round(armor)} / (${PLAYER.armorScale} + ${Math.round(armor)}) = ${fmt1(armorMitigationPct)}%`,
      `${fmt1(armorMitigationPct)}%`,
    ),
    shield: buildFormulaEntry(
      'shield',
      'Shield Pool',
      'Shield = Capacitor Shield + Over-Shield',
      `Shield = ${fmt1(capacitorShield)} + ${fmt1(overShield)} = ${fmt1(totalShield)} / ${Math.round(totalShieldMax)}`,
      fmt1(totalShield),
    ),
    energyMax: buildFormulaEntry(
      'energyMax',
      'Max Stamina / Energy',
      `Energy = ${PLAYER.baseEnergy} + Caffeine`,
      `Energy = ${PLAYER.baseEnergy} + ${Math.round(stats.caffeine ?? 0)} = ${Math.round(energyMax)}`,
      String(Math.round(energyMax)),
    ),
    resistBurn: buildFormulaEntry(
      'resistBurn',
      'Burn Resistance',
      'Burn Buildup = clamp(1 - BurnResist% / 100, 0.10, 1.50)',
      resistances.burn.formula,
      `${fmt1(resistances.burn.effectivePct)}%`,
    ),
    resistPoison: buildFormulaEntry(
      'resistPoison',
      'Poison Resistance',
      'Poison Buildup = clamp(1 - PoisonResist% / 100, 0.10, 1.50)',
      resistances.poison.formula,
      `${fmt1(resistances.poison.effectivePct)}%`,
    ),
    resistShock: buildFormulaEntry(
      'resistShock',
      'Shock Resistance',
      'Shock Buildup = clamp(1 - ShockResist% / 100, 0.10, 1.50)',
      resistances.shock.formula,
      `${fmt1(resistances.shock.effectivePct)}%`,
    ),
    moveSpeed: buildFormulaEntry(
      'moveSpeed',
      'Move Speed',
      `Move Speed = ${PLAYER.speed} m/s × (1 + MoveSpeed% / 100)`,
      `Move Speed = ${PLAYER.speed} × (1 + ${fmt1(moveSpeedPct)}% / 100)${moveSpeedBonusPct > 0 ? ` × (1 + ${moveSpeedBonusPct}%)` : ''} = ${moveSpeedMps.toFixed(2)} m/s`,
      `${moveSpeedMps.toFixed(2)} m/s`,
    ),
    dodgeDistance: buildFormulaEntry(
      'dodgeDistance',
      'Dodge Distance',
      `Dodge Distance = ${DODGE.distance} m × (1 + DodgeDist% / 100)`,
      `Dodge Distance = ${DODGE.distance} × (1 + ${fmt1(dodgeDistancePct)}% / 100) = ${dodgeDistanceM.toFixed(2)} m`,
      `${dodgeDistanceM.toFixed(2)} m`,
    ),
    dodgeCooldown: buildFormulaEntry(
      'dodgeCooldown',
      'Dodge Cooldown',
      `Dodge CD = (${DODGE.steps} + round(${DODGE.cooldown} × max(0.2, 1 - CDR% / 100))) / 60 s`,
      `Dodge CD = (${DODGE.steps} + round(${DODGE.cooldown} × ${cdrMult.toFixed(2)})) / 60 = ${dodgeCooldownSec.toFixed(2)} s (${dodgeCooldownSteps} steps)`,
      `${dodgeCooldownSec.toFixed(2)} s`,
    ),
  };

  const radarBase = radarValues({}, 0, level, weaponClass, false);
  const radarBuild = radarValues(stats, weaponBase, level, weaponClass, hasWeapon);

  return {
    character: {
      level,
      xp,
      xpNext,
      weaponClass,
      weaponClassName: WEAPON_CLASS_NAMES[weaponClass],
      hasWeapon,
    },
    stats,
    offense: {
      dps,
      comboDps,
      expectedHit: wf.expected,
      baseHit: wf.hit,
      weaponBase,
      damagePct,
      critChance: wf.critChance,
      critChancePct: wf.critChance * 100,
      critMult: wf.critMult,
      attackSpeedPct,
      streakAttackSpeedPct: streakBonusPct,
      effectiveAttackSpeedPct,
      attackSpeedScalePct,
      attacksPerSec,
      comboCycleSteps,
      comboHits,
      avgComboMult,
      staggerPct: stats.staggerPct ?? 0,
      leechPct: stats.leechPct ?? 0,
      waterfall: wf,
      formulas: {
        dps: formulas.dps.expanded,
        expectedHit: formulas.expectedHit.expanded,
        baseHit: formulas.baseHit.expanded,
        critChance: formulas.critChance.expanded,
        critMult: formulas.critMult.expanded,
        attackSpeed: formulas.attackSpeed.expanded,
      },
    },
    survival: {
      hp,
      hpMax,
      ehp,
      effectiveEhp,
      armor,
      baseArmor,
      bonusArmor,
      armorMitigation,
      armorMitigationPct,
      passiveDrPct,
      capacitorShield,
      capacitorShieldMax,
      overShield,
      overShieldMax,
      totalShield,
      totalShieldMax,
      energy,
      energyMax,
      energyRegenPerSec,
      resistances,
      formulas: {
        ehp: formulas.ehp.expanded,
        hpMax: formulas.hpMax.expanded,
        armor: formulas.armorMitigation.expanded,
        shield: formulas.shield.expanded,
        energyMax: formulas.energyMax.expanded,
        resistBurn: formulas.resistBurn.expanded,
        resistPoison: formulas.resistPoison.expanded,
        resistShock: formulas.resistShock.expanded,
      },
    },
    mobility: {
      moveSpeedMps,
      baseMoveSpeedMps: PLAYER.speed,
      moveSpeedPct,
      moveSpeedBonusPct,
      moveSpeedScalePct,
      dodgeDistanceM,
      baseDodgeDistanceM: DODGE.distance,
      dodgeDistancePct,
      dodgeCooldownSteps,
      dodgeCooldownSec,
      dodgeRecoverySteps,
      dodgeRecoverySec,
      cooldownPct,
      dodgeIframesSteps,
      dodgeIframesSec,
      dodgeEnergyCost: DODGE.cost,
      formulas: {
        moveSpeed: formulas.moveSpeed.expanded,
        dodgeDistance: formulas.dodgeDistance.expanded,
        dodgeCooldown: formulas.dodgeCooldown.expanded,
      },
    },
    survivalPassives: {
      items: passiveItems,
      unlocked: unlockedPassives,
      active: activePassives,
      unlockedCount: unlockedPassives.length,
      activeCount: activePassives.length,
      summaryText,
    },
    ailmentMastery: {
      ailments: ailmentEntries,
      activeCount: activeAilmentCount,
      dominantAilment,
      incomingDamageMult,
      healMult,
      thermalGroundingActive,
      thermalBuildupMult,
      thermalDotMult,
      splatterPct: stats.splatterPct ?? 0,
      staggerPct: stats.staggerPct ?? 0,
      cyanPaintSynergy: {
        shockBuildupMult: AILMENT_PAINT_SYNERGY.cyanShockBuildupMult,
        burnDecayMult: AILMENT_PAINT_SYNERGY.cyanBurnDecayMult,
      },
      synergies,
      formula: `Ailment Incoming ×${incomingDamageMult.toFixed(2)} · Heal ×${healMult.toFixed(2)}${thermalGroundingActive ? ' · Thermal Grounding -30% Buildup / -25% DoT' : ''}`,
    },
    grantedSkills,
    formulas,
    radar: {
      base: radarBase,
      build: radarBuild,
    },
  };
}
