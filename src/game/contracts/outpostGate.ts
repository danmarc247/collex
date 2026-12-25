/** What the gates of Outposts II to V show: their Zones, the ways out, and at Outpost V the finale. */
import { getSectorModule, listSectorModules } from '../../sim/content/registry';
import { observeRun } from '../../sim/observations';
import {
  type FinaleGateCondition,
  type FinaleStory,
  finaleMissing,
  type GateZone,
  gateZones,
  isOutpostOpen,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { Narrator } from './narrator';

export interface OutpostGateWay {
  readonly hubId: string;
  readonly label: string;
  /** Why it is closed: Zones are left, or the operator has not signed yet. `null` when open. */
  readonly closed: 'zones' | 'signature' | null;
}

export interface OutpostGateState {
  readonly depth: number;
  readonly sector: string;
  readonly zones: readonly GateZone[];
  /** The outpost before this one, and Outpost-04. */
  readonly back: readonly OutpostGateWay[];
  readonly onward: OutpostGateWay | null;
  readonly finale: { readonly missing: readonly FinaleGateCondition[]; readonly story: FinaleStory } | null;
}

/** What the story knows about the last gate. A chapter counts as told once its talk is over. */
export function finaleStory(narrator: Narrator | null | undefined): FinaleStory {
  const facts = narrator?.finaleFacts?.();
  if (!facts) return { chapter15Told: false, knowledge: 0 };
  const talking = Boolean(narrator?.conversation?.());
  return {
    chapter15Told: facts.chapter15Told && !talking,
    knowledge: facts.knowledge,
    chapterTold: facts.chapter16Told && !talking,
    sovereignRisen: facts.sovereignRisen,
    freeRoam: facts.endingReached,
  };
}

/** Null everywhere but in Outposts II to V. */
export function buildOutpostGateState(sim: Sim, story: () => FinaleStory): OutpostGateState | null {
  const r = observeRun(sim);
  if (r?.scene !== 'hub' || r.depth < 1) return null;
  const sector = getSectorModule(`sector${r.depth + 1}`);
  if (!sector) return null;
  const zones = gateZones(sim, r.depth);
  const hubs = [...listSectorModules()].sort((a, b) => a.order - b.order).map((m) => m.hub);
  const way = (depth: number): OutpostGateWay[] => {
    const hub = hubs[depth];
    if (!hub) return [];
    const allClear = zones.every((z) => z.status === 'cleared');
    const closed = isOutpostOpen(sim, depth) ? null : allClear ? 'signature' : 'zones';
    return [{ hubId: hub.id, label: hub.displayName, closed }];
  };
  const told = r.depth === 4 ? story() : null;
  return {
    depth: r.depth,
    sector: sector.displayName,
    zones,
    back: [...new Set([r.depth - 1, 0])].flatMap(way),
    onward: way(r.depth + 1)[0] ?? null,
    finale: told && { missing: finaleMissing(sim, told), story: told },
  };
}

/** Reads the gate once per frame and keeps the object while it shows the same, so the HUD does not rebuild. */
export function createOutpostGateFeed(
  narrator: () => Narrator | null | undefined,
): (sim: Sim) => OutpostGateState | null {
  let shown: OutpostGateState | null = null;
  let key = '';
  return (sim) => {
    const r = observeRun(sim);
    if (r?.scene !== 'hub' || r.depth < 1) {
      if (shown !== null) {
        shown = null;
        key = '';
      }
      return null;
    }
    const next = buildOutpostGateState(sim, () => finaleStory(narrator()));
    const nextKey = next ? JSON.stringify(next) : '';
    if (nextKey !== key) {
      key = nextKey;
      shown = next;
    }
    return shown;
  };
}
