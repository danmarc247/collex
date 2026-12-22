/** Fills the gaps of a zone overview: order, names, counts and the state of the gate to Outpost II. */

import type { Outpost2GateState, Sector1OverviewSnapshot, Sector1OverviewZoneEntry } from './types';
import { defaultZoneLabel, SECTOR_1_ZONE_IDS, type Sector1ZoneStatus } from './zones';

interface NormalizedZone {
  readonly id: string;
  readonly label: string;
  readonly status: Sector1ZoneStatus;
  readonly bossDefeated: boolean;
}

function normalizeZoneStatus(raw: unknown): Sector1ZoneStatus {
  if (raw === 'cleared' || raw === 'in_progress' || raw === 'uncleared') return raw;
  return 'uncleared';
}

export function normalizeOverview(overview: Sector1OverviewSnapshot): {
  readonly zones: readonly NormalizedZone[];
  readonly clearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly string[];
  readonly unlocked: boolean;
  readonly gateState: Outpost2GateState | undefined;
  readonly blockPrompt: string | null;
} {
  const byId = new Map<string, Sector1OverviewZoneEntry>();
  for (const entry of overview.zones ?? []) {
    const id = entry.id ?? entry.zoneId;
    if (typeof id === 'string' && id.length > 0) {
      byId.set(id, entry);
    }
  }

  const orderedIds: string[] = [...SECTOR_1_ZONE_IDS];
  for (const extraId of byId.keys()) {
    if (!orderedIds.includes(extraId)) orderedIds.push(extraId);
  }

  const zones: NormalizedZone[] = orderedIds.map((id) => {
    const raw = byId.get(id);
    const label =
      typeof raw?.label === 'string' && raw.label.trim().length > 0 ? raw.label.trim() : defaultZoneLabel(id);
    const status = normalizeZoneStatus(raw?.status);
    const bossDefeated = Boolean(raw?.bossDefeated ?? raw?.localBossDefeated);
    return { id, label, status, bossDefeated };
  });

  const totalCount =
    typeof overview.totalCount === 'number' && Number.isFinite(overview.totalCount)
      ? Math.max(1, Math.floor(overview.totalCount))
      : zones.length;

  const computedCleared = zones.filter((z) => z.status === 'cleared').length;
  const clearedCount =
    typeof overview.clearedCount === 'number' && Number.isFinite(overview.clearedCount)
      ? Math.max(0, Math.min(totalCount, Math.floor(overview.clearedCount)))
      : computedCleared;

  const remainingZoneIds =
    Array.isArray(overview.remainingZoneIds) && overview.remainingZoneIds.length >= 0
      ? [...overview.remainingZoneIds]
      : zones.filter((z) => z.status !== 'cleared').map((z) => z.id);

  const gateState: Outpost2GateState | undefined =
    overview.outpost2GateState === 'locked_zones' ||
    overview.outpost2GateState === 'awaiting_exit_lore' ||
    overview.outpost2GateState === 'authorized_open'
      ? overview.outpost2GateState
      : undefined;

  const blockPrompt =
    typeof overview.outpost2BlockPrompt === 'string' && overview.outpost2BlockPrompt.trim().length > 0
      ? overview.outpost2BlockPrompt.trim()
      : null;

  const unlocked =
    gateState === 'authorized_open'
      ? true
      : gateState === 'locked_zones' || gateState === 'awaiting_exit_lore'
        ? false
        : typeof overview.canAccessOutpost2 === 'boolean'
          ? overview.canAccessOutpost2
          : typeof overview.outpost2Unlocked === 'boolean'
            ? overview.outpost2Unlocked
            : remainingZoneIds.length === 0 && clearedCount >= totalCount;

  return { zones, clearedCount, totalCount, remainingZoneIds, unlocked, gateState, blockPrompt };
}
