import type { ParadoxDownsideStat } from './craftingParadox/rules';

export interface AffixPairDef {
  readonly affixes: readonly [string, string];
  readonly name: string;
  /** Why the two belong together, one sentence. */
  readonly why: string;
}

export interface SkillChangeDef {
  readonly name: string;
  readonly cooldown: number;
  readonly energy: number;
  readonly damage: number;
}

export interface DrawbackDef {
  readonly stat: ParadoxDownsideStat;
  readonly value: number;
  readonly text: string;
}
