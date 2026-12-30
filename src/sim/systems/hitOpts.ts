import type { EnemyAilmentId } from './ailmentCombos';

/** How a hit of the player lands on an enemy. */
export interface HitOpts {
  /** Roll a crit with the player's stats. */
  crit?: boolean;
  /** Crit decided by the caller (delayed hits). */
  forceCrit?: boolean;
  environment?: boolean;
  dirX: number;
  dirZ: number;
  knockback: number;
  stagger: number;
  /**
   * Part of the enemy's armour this hit loses, default 1. An attack that hits in several parts passes the
   * damage share of the part, so armour counts once for the whole attack.
   */
  armorShare?: number;
  /** Heal the player by leechPct of the damage. */
  leech?: boolean;
  /** A delayed Triple Strike Lens hit: never crits and never causes a kill shockwave. */
  delayed?: boolean;
  /** Secondary perk/splash hit (seismic shockwave, arc chain, harmonic burst): never recurses. */
  secondary?: boolean;
  /** Optional elemental ailment buildup values to apply on hit. */
  ailments?: Partial<Record<EnemyAilmentId, number>>;
  /** Set on a melee finisher: any object that stands for the attack, the same one for all its hits. */
  finisher?: object;
  /** Optional tileset ID override for Sector 2+ combo gate resolution. */
  tilesetId?: string;
}
