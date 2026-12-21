import type { ItemSlot, StatKey, Tier, WeaponClass } from './types';

export type AffixGroup = 'flat' | 'plain' | 'conditional' | 'refund' | 'paradox';

export type AffixCondition = 'targetStaggered' | 'targetElite' | 'rifleStill' | 'inPaint' | 'afterDodge';

export interface AffixDef {
  id: string;
  stat: StatKey;
  group: AffixGroup;
  /** Condition required for conditional affixes to contribute to stats. */
  condition?: AffixCondition;
  kinds: readonly ItemSlot[];
  /** Weapon classes it is limited to (weapons only). */
  classes?: readonly WeaponClass[];
  /** Roll range at level 1 (and the normal cap before level scaling). */
  min: number;
  max: number;
  /** Growth per item level. */
  perLevel: number;
  /** Tooltip text; {v} is the value. */
  text: string;
}

const ARMOR: readonly ItemSlot[] = ['head', 'chest', 'gloves', 'boots', 'lanyard'];
const ALL: readonly ItemSlot[] = ['weapon', ...ARMOR];

export const AFFIXES: readonly AffixDef[] = [
  // Tier 1: flat.
  {
    id: 'flat_damage',
    stat: 'damage',
    group: 'flat',
    kinds: ['weapon'],
    min: 2,
    max: 5,
    perLevel: 0.15,
    text: '+{v} Damage',
  },
  {
    id: 'flat_armor',
    stat: 'armor',
    group: 'flat',
    kinds: ARMOR,
    min: 2,
    max: 4,
    perLevel: 0.15,
    text: '+{v} Armor',
  },
  {
    id: 'flat_move_speed',
    stat: 'moveSpeedPct',
    group: 'flat',
    kinds: ['head', 'chest', 'boots', 'lanyard'],
    min: 2,
    max: 4,
    perLevel: 0.02,
    text: '+{v}% Move Speed',
  },

  // Tier 2 and up: plain.
  {
    id: 'pct_damage',
    stat: 'damagePct',
    group: 'plain',
    kinds: ['weapon'],
    min: 5,
    max: 12,
    perLevel: 0.03,
    text: '+{v}% Damage',
  },
  {
    id: 'crit_chance',
    stat: 'critPct',
    group: 'plain',
    kinds: ['weapon', 'head'],
    min: 3,
    max: 8,
    perLevel: 0.02,
    text: '+{v}% Crit Chance',
  },
  {
    id: 'crit_damage',
    stat: 'critDamagePct',
    group: 'plain',
    kinds: ['weapon', 'head', 'gloves'],
    min: 10,
    max: 25,
    perLevel: 0.03,
    text: '+{v}% Crit Damage',
  },
  {
    id: 'attack_speed',
    stat: 'attackSpeedPct',
    group: 'plain',
    kinds: ['weapon', 'gloves'],
    min: 4,
    max: 10,
    perLevel: 0.02,
    text: '+{v}% Attack Speed',
  },
  {
    id: 'retention',
    stat: 'retention',
    group: 'plain',
    kinds: ['chest', 'head', 'boots', 'lanyard'],
    min: 8,
    max: 20,
    perLevel: 0.15,
    text: '+{v} Audience Retention',
  },
  {
    id: 'caffeine',
    stat: 'caffeine',
    group: 'plain',
    kinds: ['chest', 'boots', 'lanyard'],
    min: 5,
    max: 12,
    perLevel: 0.05,
    text: '+{v} Caffeine',
  },
  {
    id: 'dodge_distance',
    stat: 'dodgeDistancePct',
    group: 'plain',
    kinds: ['boots', 'gloves'],
    min: 5,
    max: 12,
    perLevel: 0.02,
    text: '+{v}% Dodge Distance',
  },
  {
    id: 'detection',
    stat: 'detection',
    group: 'plain',
    kinds: ['head', 'lanyard'],
    min: 1,
    max: 3,
    perLevel: 0.03,
    text: '+{v} UI Clarity ({m} m pickup reach)',
  },
  {
    id: 'splatter',
    stat: 'splatterPct',
    group: 'plain',
    kinds: ['gloves', 'weapon'],
    min: 8,
    max: 20,
    perLevel: 0.03,
    text: '+{v}% Splatter Spread',
  },
  {
    id: 'scrip_find',
    stat: 'scripPct',
    group: 'plain',
    kinds: ['lanyard', 'head', 'gloves'],
    min: 5,
    max: 12,
    perLevel: 0.02,
    text: '+{v}% Scrip Found',
  },
  {
    id: 'stagger',
    stat: 'staggerPct',
    group: 'plain',
    kinds: ['weapon'],
    classes: ['baton', 'shotgun', 'proptool'],
    min: 8,
    max: 18,
    perLevel: 0.02,
    text: '+{v}% Stagger Build-up',
  },

  // Tier 4 and up: conditional.
  {
    id: 'crit_vs_staggered',
    stat: 'critPct',
    group: 'conditional',
    condition: 'targetStaggered',
    kinds: ['weapon', 'head'],
    min: 10,
    max: 22,
    perLevel: 0.03,
    text: '+{v}% Crit vs. Staggered',
  },
  {
    id: 'dmg_vs_elites',
    stat: 'damagePct',
    group: 'conditional',
    condition: 'targetElite',
    kinds: ['weapon'],
    min: 8,
    max: 18,
    perLevel: 0.03,
    text: '+{v}% Damage vs. Elites',
  },
  {
    id: 'crit_still',
    stat: 'stillCritPct',
    group: 'conditional',
    condition: 'rifleStill',
    kinds: ['weapon'],
    classes: ['rifle'],
    min: 12,
    max: 26,
    perLevel: 0.03,
    text: '+{v}% Crit Damage while standing still',
  },
  {
    id: 'armor_in_paint',
    stat: 'armor',
    group: 'conditional',
    condition: 'inPaint',
    kinds: ARMOR,
    min: 3,
    max: 7,
    perLevel: 0.15,
    text: '+{v} Armor while standing in paint',
  },
  {
    id: 'speed_after_dodge',
    stat: 'moveSpeedPct',
    group: 'conditional',
    condition: 'afterDodge',
    kinds: ['boots', 'gloves', 'lanyard', 'chest'],
    min: 4,
    max: 9,
    perLevel: 0.02,
    text: '+{v}% Move Speed for 2 s after a dodge',
  },

  // Tier 3 and up: refunds and leech.
  {
    id: 'leech',
    stat: 'leechPct',
    group: 'refund',
    kinds: ALL,
    min: 1,
    max: 3,
    perLevel: 0.02,
    text: '{v}% of damage returned as Retention',
  },
  {
    id: 'cooldown_refund',
    stat: 'cooldownPct',
    group: 'refund',
    kinds: ALL,
    min: 5,
    max: 12,
    perLevel: 0.02,
    text: '+{v}% Dodge Cooldown Refund',
  },

  // Tier 6: paradox. The roll is the normal maximum times a large factor.
  {
    id: 'paradox_splatter',
    stat: 'splatterPct',
    group: 'paradox',
    kinds: ['weapon', 'gloves'],
    min: 60,
    max: 80,
    perLevel: 0.03,
    text: '+{v}% Splash Radius',
  },
  {
    id: 'paradox_damage',
    stat: 'damagePct',
    group: 'paradox',
    kinds: ['weapon'],
    min: 12,
    max: 12,
    perLevel: 0.03,
    text: '+{v}% Damage',
  },
  {
    id: 'paradox_crit_damage',
    stat: 'critDamagePct',
    group: 'paradox',
    kinds: ['weapon', 'head'],
    min: 25,
    max: 25,
    perLevel: 0.03,
    text: '+{v}% Crit Damage',
  },
  {
    id: 'paradox_still',
    stat: 'stillCritPct',
    group: 'paradox',
    kinds: ['weapon'],
    classes: ['rifle'],
    min: 50,
    max: 60,
    perLevel: 0.03,
    text: '+{v}% Crit Damage while standing completely still',
  },
  {
    id: 'paradox_attack_speed',
    stat: 'attackSpeedPct',
    group: 'paradox',
    kinds: ['weapon', 'gloves'],
    min: 10,
    max: 10,
    perLevel: 0.02,
    text: '+{v}% Attack Speed',
  },
  {
    id: 'paradox_move',
    stat: 'moveSpeedPct',
    group: 'paradox',
    kinds: ['boots', 'chest', 'lanyard'],
    min: 8,
    max: 9,
    perLevel: 0.02,
    text: '+{v}% Move Speed',
  },
  {
    id: 'paradox_retention',
    stat: 'retention',
    group: 'paradox',
    kinds: ['chest', 'lanyard', 'head'],
    min: 20,
    max: 20,
    perLevel: 0.15,
    text: '+{v} Audience Retention',
  },
  {
    id: 'paradox_armor',
    stat: 'armor',
    group: 'paradox',
    kinds: ARMOR,
    min: 4,
    max: 4,
    perLevel: 0.15,
    text: '+{v} Armor',
  },
  {
    id: 'paradox_leech',
    stat: 'leechPct',
    group: 'paradox',
    kinds: ['weapon', 'gloves', 'lanyard'],
    min: 3,
    max: 3,
    perLevel: 0.02,
    text: '{v}% of damage returned as Retention',
  },
];

export const AFFIX_BY_ID: ReadonlyMap<string, AffixDef> = new Map(AFFIXES.map((d) => [d.id, d]));

export function isConditional(id: string): boolean {
  return AFFIX_BY_ID.get(id)?.group === 'conditional';
}

const GROUP_MIN_TIER: Record<AffixGroup, Tier> = { flat: 1, plain: 2, conditional: 4, refund: 3, paradox: 6 };

/** Affix defs that may appear on an item. `group` filters to one or more groups. */
export function affixPool(
  kind: ItemSlot,
  weaponClass: WeaponClass | null,
  tier: Tier,
  groups?: readonly AffixGroup[],
): AffixDef[] {
  return AFFIXES.filter(
    (d) =>
      d.kinds.includes(kind) &&
      (!d.classes || (weaponClass !== null && d.classes.includes(weaponClass))) &&
      (groups ? groups.includes(d.group) : d.group !== 'paradox') &&
      GROUP_MIN_TIER[d.group] <= tier,
  );
}
