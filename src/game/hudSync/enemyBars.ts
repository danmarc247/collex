/** What the bar over an enemy shows: level, health, second bar and name. */
import type { TraitRecord } from 'koota';
import type { getEnemyLiveState } from '../../sim/systems/combat';
import type { Enemy } from '../../sim/traits';
import { ENEMY_STATS } from '../../sim/tuning';
import { enemyLabel } from '../enemyLabel';
import { UNNAMED_BOSS_NAME } from '../hud/bossHudState';
import { bossDisplayName } from '../hud/bossName';

export type LiveState = ReturnType<typeof getEnemyLiveState>;
/** The values of an enemy that its bar needs. */
export type EnemyValues = Pick<TraitRecord<typeof Enemy>, 'kind' | 'elite' | 'level' | 'attackCooldown'>;

const percent = (share: number): number => Math.max(0, Math.min(100, Math.round(share * 100)));

/** The level the enemy came with; the level of the run when it has none. */
export function barLevel(E: EnemyValues, live: LiveState, runLevel: number): number {
  const level = live?.spawnLevel ?? (E.level > 0 ? E.level : runLevel);
  return typeof level === 'number' && Number.isFinite(level) && level > 0
    ? Math.max(1, Math.floor(level))
    : Math.max(1, Math.floor(runLevel));
}

/** Bosses, casters and shielded enemies have a second bar. */
export function hasEnergyBar(E: EnemyValues, live: LiveState, boss: boolean): boolean {
  const caster = E.kind === 'heretic' || E.kind === 'drone';
  const shielded = Boolean(
    live?.affixes.includes('shield_projector') || live?.affixes.includes('arc_capacitor'),
  );
  return boss || caster || shielded;
}

/** The second bar fills while the next attack gets ready. */
export function energyPercent(E: EnemyValues): number {
  const full = Math.max(1, ENEMY_STATS[E.kind]?.cooldown ?? 60);
  const left = Math.max(0, E.attackCooldown);
  return percent(1 - Math.min(left, full) / full);
}

export function healthPercent(hp: number, max: number): number {
  return percent(hp / Math.max(1, max));
}

export function barName(
  E: EnemyValues,
  live: LiveState,
  boss: boolean,
  tilesetId: string | undefined,
): string {
  if (boss) return bossDisplayName(live?.archetypeId, tilesetId, UNNAMED_BOSS_NAME);
  const label =
    live?.archetypeId && live.archetypeId !== 'understudy'
      ? enemyLabel(live.archetypeId)
      : enemyLabel(E.kind);
  return E.elite ? `ELITE ${label}` : label;
}
