/** What a hit tells the ailment code about itself. */
export interface ApplyEnemyAilmentOptions {
  /**
   * When `false`, ailment buildup and activation still apply normally,
   * while cross-ailment combo detonations are suppressed (e.g. Sector I before the combo unlock).
   * Defaults to `true`.
   */
  allowCombo?: boolean;
  /** Damage of the hit behind the build-up or impact; limits what a combo may do to a boss. */
  hitDamage?: number;
}

export interface CombatAilmentOpts extends Pick<ApplyEnemyAilmentOptions, 'hitDamage'> {
  /** Secondary splash/proc: suppresses cross-ailment combo detonation so combos never recurse. */
  secondary?: boolean;
  /** Optional telemetry source label. */
  source?: string;
  /** Optional tileset ID override for Sector 2+ combo gate resolution. */
  tilesetId?: string;
}
