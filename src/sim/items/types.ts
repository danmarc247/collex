/** Item model shared by the simulation, the HUD and saves. Plain JSON only. */
import type { ItemKind, ItemSlot, Tier, WeaponClass } from '../../shared/worldVocab';
import { ITEM_SLOTS, WEAPON_CLASSES } from '../../shared/worldVocab';

export type { ItemKind, ItemSlot, Tier, WeaponClass };
export { ITEM_SLOTS, WEAPON_CLASSES };

/**
 * Display name of each weapon class (HUD labels). The ids above are stable save and simulation
 * keys; these names follow the industrial weapon set the hero carries (ref-49).
 */
export const WEAPON_CLASS_NAMES: Record<WeaponClass, string> = {
  halberd: 'Sonic Hammer',
  baton: 'Arc-Baton',
  shotgun: 'Pneumatic Shotgun',
  rifle: 'Rail-Rifle',
  proptool: 'Floodlight',
};

/** Numeric stats. Flat values add; values ending in Pct are percentages that add, then multiply. */
export const STAT_KEYS = [
  'damage', // flat weapon damage
  'damagePct',
  'armor', // flat damage reduction rating
  'retention', // max HP ("Retention")
  'caffeine', // max energy
  'critPct', // crit chance
  'critDamagePct',
  'attackSpeedPct',
  'moveSpeedPct',
  'dodgeDistancePct',
  'cooldownPct', // dodge cooldown reduction
  'stimHealPct',
  'leechPct', // damage returned as HP
  'splatterPct', // paint radius ("Splatter Spread")
  'scripPct', // extra scrip found
  'detection', // UI Clarity: each point adds DETECTION_METRES to the pickup reach
  'stillCritPct', // crit damage while standing still (rifles)
  'staggerPct', // stagger build-up
  'resistBurnPct', // slower burn build-up, less heat from vents
  'resistPoisonPct', // slower poison build-up
  'resistShockPct', // slower shock build-up
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Partial<Record<StatKey, number>>;

export interface Affix {
  /** Stable id from the affix table, for example 'flat_damage'. */
  id: string;
  stat: StatKey;
  value: number;
  /** Paradox affixes (Tier 6) ignore stat caps and are shown corrupted. */
  paradox: boolean;
}

/** Effects of the relics that only one zone boss drops (signatureRelics.data.ts). */
export type SignatureEffectId =
  | 'mirror_clause' // melee: the third combo hit repeats from the opposite side
  | 'blot_treads' // boots: a dodge across paint staggers
  | 'feedback_loop' // gloves: a skill that hits many gets cooldown back
  | 'dead_channel' // head: shots come back, each pass at 70 %
  | 'load_bearing_line' // rifle: a crit leaves a line that staggers
  | 'blueprint_harness' // chest: heavy losses block projectiles
  | 'clean_acquittal' // head: an evaded attack readies the dodge
  | 'opposite_poles' // gloves: a hit pulls a second enemy into the first
  | 'overflow_valve' // lanyard: a slain enemy passes its ailments on
  | 'uv_reserve' // baton: after a pause the next hit reaches behind the target
  | 'three_party_accord' // chest: three attacks on three enemies stagger them all
  | 'return_angle' // shotgun: shots bounce off a wall once
  | 'blank_allowance' // gloves: a stim erases enemy shots and pushes enemies away
  | 'plotted_course' // boots: a long run makes the next hit throw an enemy
  | 'frost_escrow' // rifle: a slain enemy leaves a column of ice that stops enemy shots
  | 'borrowed_skin' // chest: a dodge leaves a decoy that carries your ailments
  | 'negative_space' // pole-cannon: every third strike pulls, every strike costs energy
  | 'fault_memory'; // lanyard: a detonation repeats once at half damage

/** Special rule ids implemented by systems. Unknown ids are ignored by the sim and shown as text. */
export type EffectId =
  | 'sodium_overdrive' // lens: crits leave amber paint
  | 'chromatic_shearing' // lens: melee strikes hit three times at reduced damage
  | 'industrial_cyan' // lens: paint is cyan and speeds the player
  | 'monochrome_bleach' // lens: paint is white, kills raise more Compliance
  | 'missed_mark' // cue: enemies that hit your dodge shadow freeze
  | 'budget_cut' // cue: 5 kills in 3 s makes the next pack fragile
  | 'second_take' // cue: slain trash returns as a harmless decoy that bursts into paint
  | 'cut_to_black' // cue: crit kills leave a black void tile
  | 'cardboard_decoy' // relic: dodge leaves a decoy that draws aggro
  | 'static_debt' // batons: hits build charge that detonates
  | SignatureEffectId;

export const SKILL_CHANGE_IDS = ['quick', 'heavy', 'lean', 'drill'] as const;
export type SkillChangeId = (typeof SKILL_CHANGE_IDS)[number];
export const DRAWBACK_IDS = ['exposed', 'drained', 'heavy', 'bloodprice'] as const;
export type DrawbackId = (typeof DRAWBACK_IDS)[number];
export const OVERCLOCK_IDS = [
  'redline',
  'hair_trigger',
  'tunnel_vision',
  'bare_wire',
  'loose_governor',
  'short_cycle',
] as const;
export type OverclockId = (typeof OVERCLOCK_IDS)[number];

/** Paid rerolls of one affix. What was rolled is derived from `roll` (economy/workshop/rolls.ts), not stored. */
export interface RerollProgress {
  affix: string;
  /** Rolls paid and turned down in a row. */
  rejected: number;
  /** Number of the latest paid roll of this item. */
  roll: number;
  /** That roll still waits for an answer. */
  open: boolean;
}

/** What the workshop did to an item. */
export interface ItemWork {
  /** Craft slots used. */
  imprints?: number;
  /** Id of the one affix that no bench may change. */
  shielded?: string;
  /** Paid rerolls of this item so far. */
  rolls?: number;
  rerolls?: RerollProgress[];
}

/** An affix taken out of a donor, waiting for an item of the same slot. */
export interface StoredAffix {
  id: string;
  value: number;
  kind: ItemSlot;
  /** Level of the donor. */
  level: number;
}

export interface WorkshopState {
  /** Confirmed orders so far; makes every confirmation token good for one use. */
  orders: number;
  stored?: StoredAffix;
}

export interface Item {
  /** Unique per run, assigned by the generator from the loot RNG domain. */
  id: number;
  kind: ItemKind;
  /** Stable id of the base type, for example 'rebar_halberd'. Used for icons and models. */
  base: string;
  name: string;
  tier: Tier;
  /** Item level; scales rolls. */
  level: number;
  weaponClass: WeaponClass | null;
  /** Base stats of the item type at this level, before calibration. */
  stats: Stats;
  affixes: Affix[];
  /** Rule rewrites: relic effects, or the effect of a lens gem or cue core. */
  effects: EffectId[];
  /** Legendary Rig Frames and legacy Artifacts with gems to recover: socketed lens gem and cue core. */
  sockets: { lens: Item | null; cue: Item | null } | null;
  /** Rig Calibration Level, 0..15. */
  calibration: number;
  /** The narrative tell shown in the tooltip. */
  flavor: string;
  /** Scrip value when sold. */
  value: number;
  resale?: { scrip: number; tape: number };
  /** Optional player lock preventing accidental scrap, sell, or drop. */
  locked?: boolean;
  /** Optional player junk flag for atomic quick-salvage; mutually exclusive with locked. */
  junk?: boolean;
  /** Optional active skill IDs granted while this item is equipped or socketed. */
  grantedSkills?: string[];
  /** Tier 5: how it changes one of its skills. Unset on items from before the tier roles. */
  skillChange?: { skill: string; change: SkillChangeId };
  /** Tier 6: what wearing it costs, when no affix has a price of its own. Unset on older items. */
  drawback?: DrawbackId;
  /** Unset on items the workshop never touched. */
  workshop?: ItemWork;
  /** Forced out with a Cipher Key: a benefit and its price (overclocks.data.ts). */
  overclock?: OverclockId;
  /** A reserve action can be bound in Skills without changing the bar on equip. */
  reserveAction?: boolean;
}

export interface Currencies {
  scrip: number;
  /** Shown as in currencyNames.ts. */
  tape: number;
  redactions: number;
}

export const RECOVERY_CAPACITY = 12;

/** Everything the player owns. Lives in the Inventory world trait. */
export interface InventoryState {
  /** Set once on the first Sovereign victory. Later Friction changes never alter this reward. */
  sovereignCatalysts?: 'standard' | 'friction';
  recovery?: Item[];
  /** Unset until the first order at the workshop. */
  workshop?: WorkshopState;
  items: Item[];
  equipped: Record<ItemSlot, Item | null>;
  /** Legacy supply count, retained for older saves. */
  stims: number;
  stimCooldown?: number;
  currencies: Currencies;
  /** Next item id. */
  nextId: number;
}

export const INVENTORY_CAPACITY = 40;
export const MAX_STIMS = 5;
