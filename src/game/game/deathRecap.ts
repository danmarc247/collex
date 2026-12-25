/** Says what killed the player, for the death screen. Read once, when the player dies. */

import { ENEMY_AFFIX_POOL } from '../../sim/enemies';
import { observeWorld } from '../../sim/observations';
import { type DamageCause, type DamageSource, readDamageHistory, readKillingBlow } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import { UNNAMED_BOSS_NAME } from '../contracts/bossHudState';
import { bossDisplayName } from '../contracts/bossName';
import type { DeathRecapState } from '../contracts/hudState';
import { STR } from '../contracts/strings';
import { enemyLabel } from '../enemyLabel';
import { deathHint } from './deathHint';

const MAX_ROWS = 3;

const affixName = (id: string) =>
  (
    (ENEMY_AFFIX_POOL as Record<string, { label: string } | undefined>)[id]?.label ?? enemyLabel(id)
  ).toUpperCase();

function sourceName(source: DamageSource, tilesetId: string | undefined): string {
  if (source.rank === 'boss') return bossDisplayName(source.id, tilesetId, UNNAMED_BOSS_NAME);
  // Ground fire of a Zone is stored as "act2_hazard:<zone>".
  const id = source.id.split(':')[0] ?? source.id;
  const name = STR.dead.sources[id] ?? enemyLabel(id);
  return source.rank === 'elite' ? STR.dead.elite(name) : name;
}

function causeName(cause: DamageCause, tilesetId: string | undefined): string {
  const name = sourceName(cause.source, tilesetId);
  return cause.by ? STR.dead.causedBy(name, sourceName(cause.by, tilesetId)) : name;
}

/** Null when nothing is known, as after a death by a debug command. */
export function buildDeathRecap(sim: Sim): DeathRecapState | null {
  const blow = readKillingBlow(sim);
  if (!blow) return null;
  const tilesetId = sim.level.tilesetId;
  const maxHp = Math.max(1, observeWorld(sim).players[0]?.health?.max ?? 1);
  const share = (amount: number) => Math.round((amount / maxHp) * 100);

  // One row per source and kind, however often it hit.
  const sums = new Map<string, { name: string; amount: number }>();
  for (const entry of readDamageHistory(sim)) {
    const name = causeName(entry, tilesetId);
    const key = `${entry.kind}|${name}`;
    const row = sums.get(key) ?? { name: STR.dead.row(name, STR.dead.kinds[entry.kind]), amount: 0 };
    row.amount += entry.amount;
    sums.set(key, row);
  }
  const rows = [...sums.values()]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, MAX_ROWS)
    .map(({ name, amount }) => ({ name, amount: Math.round(amount), share: share(amount) }));

  const affixes = (blow.source.affixes ?? []).map(affixName);
  return {
    sentence: STR.dead.killedBy(
      causeName(blow, tilesetId),
      affixes,
      STR.dead.kinds[blow.kind],
      Math.round(blow.amount),
      share(blow.amount),
    ),
    rows,
    hint: deathHint(blow),
  };
}
