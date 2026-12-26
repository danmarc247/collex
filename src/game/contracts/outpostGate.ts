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

function sameWay(a: OutpostGateWay | null, b: OutpostGateWay | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.hubId === b.hubId && a.label === b.label && a.closed === b.closed;
}

function sameGateZone(a: GateZone, b: GateZone): boolean {
  return (
    a.id === b.id &&
    a.label === b.label &&
    a.level === b.level &&
    a.floors === b.floors &&
    a.status === b.status &&
    a.unlocked === b.unlocked &&
    a.nextFloor === b.nextFloor
  );
}

function sameFinale(a: OutpostGateState['finale'], b: OutpostGateState['finale']): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const sa = a.story;
  const sb = b.story;
  if (
    sa.chapter15Told !== sb.chapter15Told ||
    sa.knowledge !== sb.knowledge ||
    sa.chapterTold !== sb.chapterTold ||
    sa.sovereignRisen !== sb.sovereignRisen ||
    sa.freeRoam !== sb.freeRoam ||
    a.missing.length !== b.missing.length
  ) {
    return false;
  }
  for (let i = 0; i < a.missing.length; i++) {
    if (a.missing[i] !== b.missing[i]) return false;
  }
  return true;
}

/** True when both gate states show the same thing, so the HUD keeps its object and does not rebuild. */
export function sameOutpostGate(a: OutpostGateState | null, b: OutpostGateState | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (
    a.depth !== b.depth ||
    a.sector !== b.sector ||
    a.zones.length !== b.zones.length ||
    a.back.length !== b.back.length ||
    !sameWay(a.onward, b.onward) ||
    !sameFinale(a.finale, b.finale)
  ) {
    return false;
  }
  for (let i = 0; i < a.zones.length; i++) {
    const za = a.zones[i];
    const zb = b.zones[i];
    if (!za || !zb || !sameGateZone(za, zb)) return false;
  }
  for (let i = 0; i < a.back.length; i++) {
    const ba = a.back[i];
    const bb = b.back[i];
    if (!ba || !bb || !sameWay(ba, bb)) return false;
  }
  return true;
}

/** Reads the gate once per frame and keeps the object while it shows the same, so the HUD does not rebuild. */
export function createOutpostGateFeed(
  narrator: () => Narrator | null | undefined,
): (sim: Sim) => OutpostGateState | null {
  let shown: OutpostGateState | null = null;
  const readStory = () => finaleStory(narrator());
  return (sim) => {
    const r = observeRun(sim);
    if (r?.scene !== 'hub' || r.depth < 1) {
      shown = null;
      return null;
    }
    const next = buildOutpostGateState(sim, readStory);
    if (!sameOutpostGate(shown, next)) {
      shown = next;
    }
    return shown;
  };
}
