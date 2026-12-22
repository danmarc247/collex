/** What a hit tells the ailment code about itself. */
export interface ApplyEnemyAilmentOptions {
  /**
   * When `false`, ailment buildup and activation still apply normally,
   * while cross-ailment combo detonations are suppressed (e.g. Sector 1 / Lv 1–6 gate).
   * Defaults to `true`.
   */
  allowCombo?: boolean;
  /** Damage of the hit behind the build-up or impact; limits what a combo may do to a boss. */
  hitDamage?: number;
}
