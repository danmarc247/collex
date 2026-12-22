/** Density caps near the entry and where Rare enemies may spawn. */

import { distXZ } from './motion';
import type {
  RejectedSpawnRecord,
  SpawnCandidate,
  SpawnEnforcementOptions,
  SpawnEvaluationResult,
  SubstitutedSpawnRecord,
  ZoneSpawnMetadata,
} from './spawnTypes';
import { COMMON_SCOUT_KINDS, ROAMING_TUNING } from './tuning.data';
import type { RareSpawnPolicy } from './types';

/** Returns true when a spawn candidate represents a Rare or Elite enemy. */
export function isRareOrEliteCandidate(
  candidate: Pick<SpawnCandidate, 'rarity' | 'elite' | 'rare'>,
): boolean {
  return (
    candidate.rarity === 'rare' ||
    candidate.rarity === 'elite' ||
    candidate.elite === true ||
    candidate.rare === true
  );
}

/** Returns true when a spawn candidate is a common scout eligible for the entry perimeter. */
export function isCommonScoutCandidate(
  candidate: Pick<SpawnCandidate, 'kind' | 'rarity' | 'elite' | 'rare' | 'isScout'>,
): boolean {
  if (isRareOrEliteCandidate(candidate) || candidate.rarity === 'boss') {
    return false;
  }
  if (candidate.isScout !== undefined) {
    return candidate.isScout;
  }
  return (COMMON_SCOUT_KINDS as readonly string[]).includes(candidate.kind);
}

/**
 * Resolves the deterministic `rareSpawnPolicy` for a zone/map and optional candidate location.
 * Returns `'never'` for entry zones, hubs, safe zones, or any map/zone with `allowRareSpawns: false`.
 */
export function resolveRareSpawnPolicy(
  metadata: Partial<ZoneSpawnMetadata>,
  candidate?: Pick<SpawnCandidate, 'x' | 'z' | 'isEntryZone' | 'allowRareSpawns'>,
): RareSpawnPolicy {
  if (
    metadata.allowRareSpawns === false ||
    candidate?.allowRareSpawns === false ||
    metadata.rareSpawnPolicy === 'never' ||
    metadata.isHub === true ||
    metadata.zoneKind === 'hub' ||
    metadata.isEntryZone === true ||
    metadata.zoneKind === 'entry' ||
    metadata.zoneKind === 'safe' ||
    candidate?.isEntryZone === true
  ) {
    return 'never';
  }

  if (candidate !== undefined && metadata.entryPoint !== undefined) {
    const safeBufferM = Math.max(
      ROAMING_TUNING.entrySafeBufferM,
      metadata.entrySafeBufferM ?? ROAMING_TUNING.entrySafeBufferM,
    );
    const perimeterRadiusM = Math.max(
      safeBufferM,
      metadata.entryPerimeterRadiusM ?? ROAMING_TUNING.entryPerimeterRadiusM,
    );
    if (distXZ(candidate, metadata.entryPoint) <= perimeterRadiusM) {
      return 'never';
    }
  }

  return metadata.rareSpawnPolicy ?? 'standard';
}

/**
 * Validates and enforces entry-zone density caps (>= 10 m zero-enemy safe buffer, <= 2 common
 * scouts in the entry perimeter) and `rareSpawnPolicy` restrictions on a sector spawn list.
 */
export function validateAndEnforceSpawns(
  candidates: readonly SpawnCandidate[],
  metadata: ZoneSpawnMetadata,
  options?: SpawnEnforcementOptions,
): SpawnEvaluationResult {
  const safeBufferM = Math.max(
    ROAMING_TUNING.entrySafeBufferM,
    metadata.entrySafeBufferM ?? ROAMING_TUNING.entrySafeBufferM,
  );
  const perimeterRadiusM = Math.max(
    safeBufferM,
    metadata.entryPerimeterRadiusM ?? ROAMING_TUNING.entryPerimeterRadiusM,
  );
  const maxScouts = Math.min(
    ROAMING_TUNING.entryPerimeterMaxScouts,
    Math.max(0, metadata.entryPerimeterMaxScouts ?? ROAMING_TUNING.entryPerimeterMaxScouts),
  );
  const substituteRare = options?.substituteRareWithCommon ?? false;
  const fallbackKind = options?.fallbackCommonKind ?? 'standin';

  const accepted: SpawnCandidate[] = [];
  const rejected: RejectedSpawnRecord[] = [];
  const substitutions: SubstitutedSpawnRecord[] = [];

  let perimeterScouts = 0;

  for (const rawCandidate of candidates) {
    const distFromEntry = distXZ(rawCandidate, metadata.entryPoint);

    // 1. Strict >= 10 m safe buffer around player entry coordinates: 0 enemies allowed.
    if (distFromEntry < safeBufferM) {
      rejected.push({
        candidate: rawCandidate,
        reason: 'entry_safe_buffer',
        action: 'dropped',
      });
      continue;
    }

    const candidate = rawCandidate;
    const policy = resolveRareSpawnPolicy(metadata, candidate);

    // 2. Strict rare/elite restriction check for entry zones, hubs, and allowRareSpawns: false.
    if (isRareOrEliteCandidate(candidate) && policy === 'never') {
      if (substituteRare) {
        const replacement: SpawnCandidate = {
          ...candidate,
          kind: fallbackKind,
          rarity: 'common',
          elite: false,
          rare: false,
          isScout: (COMMON_SCOUT_KINDS as readonly string[]).includes(fallbackKind),
        };
        if (distFromEntry <= perimeterRadiusM) {
          if (!isCommonScoutCandidate(replacement)) {
            rejected.push({
              candidate,
              reason: 'rare_spawn_forbidden',
              action: 'dropped',
            });
            continue;
          }
          if (perimeterScouts >= maxScouts) {
            rejected.push({
              candidate,
              reason: 'entry_perimeter_scout_cap',
              action: 'dropped',
            });
            continue;
          }
          perimeterScouts++;
        }
        substitutions.push({
          original: candidate,
          replacement,
          reason: 'rare_spawn_forbidden',
        });
        rejected.push({
          candidate,
          reason: 'rare_spawn_forbidden',
          action: 'substituted',
        });
        accepted.push(replacement);
        continue;
      }

      rejected.push({
        candidate,
        reason: 'rare_spawn_forbidden',
        action: 'dropped',
      });
      continue;
    }

    // 3. Soft entry perimeter cap: at most 2 common scouts near entry.
    if (distFromEntry <= perimeterRadiusM) {
      if (!isCommonScoutCandidate(candidate)) {
        rejected.push({
          candidate,
          reason: 'entry_perimeter_non_scout',
          action: 'dropped',
        });
        continue;
      }
      if (perimeterScouts >= maxScouts) {
        rejected.push({
          candidate,
          reason: 'entry_perimeter_scout_cap',
          action: 'dropped',
        });
        continue;
      }
      perimeterScouts++;
    }

    accepted.push(candidate);
  }

  const droppedCount = rejected.filter((r) => r.action === 'dropped').length;
  const substitutedCount = substitutions.length;
  const rareOrEliteCount = accepted.filter((c) => isRareOrEliteCandidate(c)).length;
  const safeBufferCount = accepted.filter((c) => distXZ(c, metadata.entryPoint) < safeBufferM).length;

  return {
    valid: rejected.length === 0 && substitutions.length === 0,
    rareSpawnPolicy: resolveRareSpawnPolicy(metadata),
    accepted,
    rejected,
    substitutions,
    stats: {
      totalInput: candidates.length,
      acceptedCount: accepted.length,
      droppedCount,
      substitutedCount,
      safeBufferCount,
      perimeterScoutCount: perimeterScouts,
      rareOrEliteCount,
    },
  };
}
