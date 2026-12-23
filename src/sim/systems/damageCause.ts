/** What hurt the player, as the death recap names it. */
export type DamageKind = 'melee' | 'shockwave' | 'laser' | 'projectile' | 'explosion' | 'hazard' | 'ailment';

/** Who or what did the damage. The interface turns the id into a name. */
export interface DamageSource {
  /** Archetype or body kind of an enemy, model id of a boss, or the id of an ailment, hazard or prop. */
  readonly id: string;
  /** Only for enemies. */
  readonly rank?: 'normal' | 'elite' | 'boss';
  readonly affixes?: readonly string[];
}

export interface DamageCause {
  readonly kind: DamageKind;
  readonly source: DamageSource;
  /** Ailments: the enemy or hazard that caused it. */
  readonly by?: DamageSource;
}

export const hazardCause = (id: string): DamageCause => ({ kind: 'hazard', source: { id } });
