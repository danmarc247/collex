/** Sector II: lookup of a boss by any of its ids, names or its Zone. */

import {
  SECTOR2_BOSS_ALIAS_TABLE,
  type Sector2BossAliasEntry,
  type Sector2BossCanonicalId,
  type Sector2BossProgressId,
} from './bossAliases.data';
import type { Sector2ZoneId } from './zones.data';

const SECTOR2_BOSS_BY_KEY: Readonly<Record<string, Sector2BossAliasEntry>> = (() => {
  const map: Record<string, Sector2BossAliasEntry> = {};
  for (const entry of SECTOR2_BOSS_ALIAS_TABLE) {
    if (!entry.isCapstone) {
      map[entry.zoneId] = entry;
    }
    map[entry.progressBossId] = entry;
    map[entry.canonicalBossId] = entry;
    map[entry.displayName.toLowerCase()] = entry;
    for (const alias of entry.aliases) {
      map[alias.toLowerCase()] = entry;
    }
  }
  return map;
})();

/** Resolves any Sector 2 boss identifier, alias, display name, or zone id to its alias metadata. */
export function resolveSector2BossInfo(key: string): Sector2BossAliasEntry | undefined {
  return SECTOR2_BOSS_BY_KEY[key.trim().toLowerCase()];
}

/** Resolves a Sector 2 boss identifier or alias to its canonical Foundry boss ID. */
export function resolveSector2BossCanonicalId(key: string): Sector2BossCanonicalId | undefined {
  return resolveSector2BossInfo(key)?.canonicalBossId;
}

/** Resolves a Sector 2 boss identifier or alias to its Sector 2 progress boss ID. */
export function resolveSector2BossProgressId(key: string): Sector2BossProgressId | undefined {
  return resolveSector2BossInfo(key)?.progressBossId;
}

/** Resolves a Sector 2 boss identifier or alias to its owning Sector 2 zone ID. */
export function resolveSector2ZoneIdForBoss(key: string): Sector2ZoneId | undefined {
  return resolveSector2BossInfo(key)?.zoneId;
}
