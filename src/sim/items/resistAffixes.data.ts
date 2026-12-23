import type { AffixDef } from './affixTypes';

/** Share of tier 2 and higher armour that carries a resistance. */
export const RESIST_AFFIX_CHANCE = 0.2;

/** Every resistance rolls alike; at most three worn pieces can carry the same one. */
const ROLL = { group: 'plain', ownStream: true, min: 6, max: 12, perLevel: 0.01 } as const;

/** Slower build-up of one ailment. Not in the ordinary pool, so ordinary drops keep their rolls. */
export const RESIST_AFFIXES: readonly AffixDef[] = [
  {
    ...ROLL,
    id: 'resist_burn',
    stat: 'resistBurnPct',
    kinds: ['chest', 'gloves', 'boots'],
    text: '+{v}% Burn Resistance',
  },
  {
    ...ROLL,
    id: 'resist_poison',
    stat: 'resistPoisonPct',
    kinds: ['head', 'chest', 'lanyard'],
    text: '+{v}% Poison Resistance',
  },
  {
    ...ROLL,
    id: 'resist_shock',
    stat: 'resistShockPct',
    kinds: ['head', 'gloves', 'boots'],
    text: '+{v}% Shock Resistance',
  },
];
