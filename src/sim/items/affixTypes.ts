import type { ItemSlot, StatKey, WeaponClass } from './types';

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
  /** Rolled from the item itself (resistRoll.ts), never drawn from the pool. */
  ownStream?: true;
  /** Roll range at level 1 (and the normal cap before level scaling). */
  min: number;
  max: number;
  /** Growth per item level. */
  perLevel: number;
  /** Tooltip text; {v} is the value. */
  text: string;
}
