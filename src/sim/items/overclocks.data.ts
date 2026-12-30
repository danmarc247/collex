/** What a Cipher Key can force out of a piece of gear: one benefit and the price that always comes with it. */
import type { DrawbackDef } from './tierRoles.types';
import type { ItemSlot, OverclockId, StatKey } from './types';

export interface OverclockDef {
  readonly name: string;
  readonly kinds: readonly ItemSlot[];
  readonly stat: StatKey;
  readonly value: number;
  /** The benefit in words. */
  readonly text: string;
  readonly down: DrawbackDef;
}

/** Every slot has at least two, so a key is not a foregone conclusion. */
export const OVERCLOCKS = {
  redline: {
    name: 'Redline',
    kinds: ['weapon'],
    stat: 'damagePct',
    value: 12,
    text: '+12% Damage',
    down: { stat: 'damageTakenPct', value: 10, text: '+10% damage taken' },
  },
  hair_trigger: {
    name: 'Hair Trigger',
    kinds: ['weapon', 'gloves'],
    stat: 'attackSpeedPct',
    value: 10,
    text: '+10% Attack Speed',
    down: { stat: 'energyRegenPct', value: -15, text: '-15% energy regeneration' },
  },
  tunnel_vision: {
    name: 'Tunnel Vision',
    kinds: ['head'],
    stat: 'critPct',
    value: 7,
    text: '+7% Crit Chance',
    down: { stat: 'moveSpeedPct', value: -5, text: '-5% Move Speed' },
  },
  bare_wire: {
    name: 'Bare Wire',
    kinds: ['head', 'gloves'],
    stat: 'critDamagePct',
    value: 20,
    text: '+20% Crit Damage',
    down: { stat: 'selfDamagePctOnCrit', value: 1, text: 'crits cost 1% of their damage as Retention' },
  },
  loose_governor: {
    name: 'Loose Governor',
    kinds: ['chest', 'boots', 'lanyard'],
    stat: 'moveSpeedPct',
    value: 7,
    text: '+7% Move Speed',
    down: { stat: 'damageTakenPct', value: 8, text: '+8% damage taken' },
  },
  short_cycle: {
    name: 'Short Cycle',
    kinds: ['chest', 'boots', 'lanyard'],
    stat: 'cooldownPct',
    value: 12,
    text: '+12% Dodge Cooldown Refund',
    down: { stat: 'energyRegenPct', value: -12, text: '-12% energy regeneration' },
  },
} as const satisfies Record<OverclockId, OverclockDef>;

export const overclockOf = (item: { overclock?: OverclockId | undefined }): OverclockDef | null =>
  item.overclock ? OVERCLOCKS[item.overclock] : null;
