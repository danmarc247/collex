/** What the upper tiers bring besides numbers: affix pairs, skill changes and drawbacks. Pure data. */
import type { AffixPairDef, DrawbackDef, SkillChangeDef } from './tierRoles.types';
import type { DrawbackId, SkillChangeId } from './types';

/** Two affixes that make each other worth more. An Epic drop always carries one pair of its slot. */
export const AFFIX_PAIRS: readonly AffixPairDef[] = [
  {
    affixes: ['crit_chance', 'crit_damage'],
    name: 'Precedent',
    why: 'More crits, and each one hits harder.',
  },
  { affixes: ['flat_damage', 'attack_speed'], name: 'Piecework', why: 'A heavier hit, more often.' },
  {
    affixes: ['stagger', 'crit_vs_staggered'],
    name: 'Kick Them Down',
    why: 'Staggers sooner, then crits what is staggered.',
  },
  {
    affixes: ['crit_still', 'crit_damage'],
    name: 'Long Exposure',
    why: 'Stand still and every crit counts twice.',
  },
  {
    affixes: ['crit_vs_staggered', 'crit_damage'],
    name: 'Unfair Dismissal',
    why: 'Crits the staggered more often, and harder.',
  },
  { affixes: ['flat_armor', 'retention'], name: 'Job Security', why: 'More to lose, and it is lost slower.' },
  {
    affixes: ['retention', 'leech'],
    name: 'Sick Pay',
    why: 'A larger pool, refilled by the damage you deal.',
  },
  {
    affixes: ['dodge_distance', 'speed_after_dodge'],
    name: 'Early Leave',
    why: 'A longer dodge, then a faster exit.',
  },
  {
    affixes: ['cooldown_refund', 'speed_after_dodge'],
    name: 'Flexitime',
    why: 'Dodge sooner, so the speed after it lasts.',
  },
  {
    affixes: ['attack_speed', 'crit_damage'],
    name: 'Overtime',
    why: 'More swings for the crits to land in.',
  },
  { affixes: ['splatter', 'armor_in_paint'], name: 'Wet Floor', why: 'More paint, and it protects you.' },
  {
    affixes: ['detection', 'scrip_find'],
    name: 'Petty Cash',
    why: 'More Scrip, picked up from further away.',
  },
];

/** Factors on one skill. A change that costs damage has no price on a skill without damage. */
export const SKILL_CHANGES = {
  quick: { name: 'Short Fuse', cooldown: 0.75, energy: 1, damage: 0.9 },
  heavy: { name: 'Heavy Hand', cooldown: 1.2, energy: 1, damage: 1.3 },
  lean: { name: 'Low Power', cooldown: 1, energy: 0.6, damage: 0.9 },
  /** For skills without damage. */
  drill: { name: 'Drill Routine', cooldown: 0.8, energy: 1, damage: 1 },
} as const satisfies Record<SkillChangeId, SkillChangeDef>;

/** Skills that deal no damage themselves. A test compares this list with the skill table. */
export const UTILITY_SKILLS: ReadonlySet<string> = new Set(['capacitor_overdrive']);

/** The price of an Artifact drop whose own affixes have none. */
export const DRAWBACKS = {
  exposed: { stat: 'damageTakenPct', value: 12, text: '+12% damage taken' },
  drained: { stat: 'energyRegenPct', value: -18, text: '-18% energy regeneration' },
  heavy: { stat: 'moveSpeedPct', value: -8, text: '-8% Move Speed' },
  bloodprice: { stat: 'selfDamagePctOnCrit', value: 2, text: 'crits cost 2% of their damage as Retention' },
} as const satisfies Record<DrawbackId, DrawbackDef>;
