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
  isPostFinaleFreeroam,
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
export function finaleStory(
  narrator: Pick<Narrator, 'conversation' | 'finaleFacts'> | null | undefined,
): FinaleStory {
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
  const modules = listSectorModules();
  const way = (depth: number): OutpostGateWay[] => {
    const hub = modules[depth]?.hub;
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

interface ProgressLike {
  readonly zones?: Readonly<Record<string, { readonly status?: string } | undefined>>;
  readonly floorCheckpoints?: Readonly<Record<string, number | undefined>>;
  readonly canAccessOutpost2?: boolean;
  readonly canAccessOutpost3?: boolean;
  readonly canAccessOutpost4?: boolean;
  readonly canAccessOutpost5?: boolean;
  readonly outpost2GateState?: string;
  readonly outpost3GateState?: string;
  readonly outpost4GateState?: string;
}

function progressGateSig(p: ProgressLike | undefined): number {
  if (!p) return 0;
  let bits = 0;
  if (p.canAccessOutpost2) bits |= 1;
  if (p.canAccessOutpost3) bits |= 2;
  if (p.canAccessOutpost4) bits |= 4;
  if (p.canAccessOutpost5) bits |= 8;
  return bits;
}

/** Reads the gate once per frame and keeps the object while it shows the same, so the HUD does not rebuild. */
export function createOutpostGateFeed(
  narrator: () => Narrator | null | undefined,
): (sim: Sim) => OutpostGateState | null {
  let shown: OutpostGateState | null = null;
  let lastSim: Sim | null = null;
  let lastModules: readonly unknown[] | null = null;
  let lastDepth = -1;
  let lastOutpost = -1;
  let lastLevel = -1;
  let lastSectorsCleared = -1;
  let lastFreeRoam = false;
  let lastCurProgress: ProgressLike | undefined;
  let lastCurGateBits = -1;
  let lastCurGateState: string | undefined;
  let lastPrevProgress: ProgressLike | undefined;
  let lastPrevGateBits = -1;
  let lastPrevGateState: string | undefined;
  const lastZoneStatuses: (string | undefined)[] = [];
  const lastZoneCheckpoints: (number | undefined)[] = [];
  let lastZoneCount = 0;
  let lastHasFacts = false;
  let lastC15 = false;
  let lastKnowledge = Number.NaN;
  let lastC16 = false;
  let lastSovereignRisen = false;
  let lastEndingReached = false;

  let pendingStory: FinaleStory | null = null;
  const readStory = (): FinaleStory => pendingStory ?? finaleStory(narrator());

  return (sim) => {
    const r = observeRun(sim);
    if (r?.scene !== 'hub' || r.depth < 1) {
      shown = null;
      lastSim = null;
      return null;
    }
    const depth = r.depth;
    const outpost = r.outpost;
    const level = r.level;
    const sectorsCleared = r.sectorsCleared;
    const freeRoam = isPostFinaleFreeroam(sim);
    const modules = listSectorModules();
    const curMod = getSectorModule(`sector${depth + 1}`);
    const curP = curMod?.readFromSim?.(sim) as ProgressLike | undefined;
    const curGateBits = progressGateSig(curP);
    const curGateState = curP?.outpost3GateState ?? curP?.outpost4GateState ?? curP?.outpost2GateState;
    const prevMod = depth - 1 > outpost ? getSectorModule(`sector${depth}`) : undefined;
    const prevP = prevMod?.readFromSim?.(sim) as ProgressLike | undefined;
    const prevGateBits = progressGateSig(prevP);
    const prevGateState = prevP?.outpost2GateState ?? prevP?.outpost3GateState ?? prevP?.outpost4GateState;

    let storySame = true;
    let hasFacts = false;
    let c15 = false;
    let knowledge = 0;
    let c16 = false;
    let sovereignRisen = false;
    let endingReached = false;
    if (depth === 4) {
      const n = narrator();
      const facts = n?.finaleFacts?.();
      hasFacts = Boolean(facts);
      if (facts) {
        const talking = Boolean(n?.conversation?.());
        c15 = facts.chapter15Told && !talking;
        knowledge = facts.knowledge;
        c16 = facts.chapter16Told && !talking;
        sovereignRisen = facts.sovereignRisen;
        endingReached = facts.endingReached;
      }
      storySame =
        hasFacts === lastHasFacts &&
        c15 === lastC15 &&
        knowledge === lastKnowledge &&
        c16 === lastC16 &&
        sovereignRisen === lastSovereignRisen &&
        endingReached === lastEndingReached;
    }

    let zonesSame = curMod !== undefined && curMod.zones.length === lastZoneCount;
    if (zonesSame && curMod) {
      for (let i = 0; i < curMod.zones.length; i++) {
        const zid = curMod.zones[i]?.id;
        const st = zid ? curP?.zones?.[zid]?.status : undefined;
        const cp = zid ? curP?.floorCheckpoints?.[zid] : undefined;
        if (st !== lastZoneStatuses[i] || cp !== lastZoneCheckpoints[i]) {
          zonesSame = false;
          break;
        }
      }
    }

    if (
      lastSim === sim &&
      lastModules === modules &&
      lastDepth === depth &&
      lastOutpost === outpost &&
      lastLevel === level &&
      lastSectorsCleared === sectorsCleared &&
      lastFreeRoam === freeRoam &&
      lastCurProgress === curP &&
      lastCurGateBits === curGateBits &&
      lastCurGateState === curGateState &&
      lastPrevProgress === prevP &&
      lastPrevGateBits === prevGateBits &&
      lastPrevGateState === prevGateState &&
      zonesSame &&
      storySame
    ) {
      return shown;
    }

    pendingStory =
      depth === 4
        ? hasFacts
          ? {
              chapter15Told: c15,
              knowledge,
              chapterTold: c16,
              sovereignRisen,
              freeRoam: endingReached,
            }
          : { chapter15Told: false, knowledge: 0 }
        : null;
    const next = buildOutpostGateState(sim, readStory);
    pendingStory = null;
    if (!sameOutpostGate(shown, next)) {
      shown = next;
    }

    // Re-read post-build progress references in case `gateZones` lazily initialized them.
    const postCurP = curMod?.readFromSim?.(sim) as ProgressLike | undefined;
    const postPrevP = prevMod?.readFromSim?.(sim) as ProgressLike | undefined;
    lastSim = sim;
    lastModules = modules;
    lastDepth = depth;
    lastOutpost = outpost;
    lastLevel = level;
    lastSectorsCleared = sectorsCleared;
    lastFreeRoam = freeRoam;
    lastCurProgress = postCurP;
    lastCurGateBits = progressGateSig(postCurP);
    lastCurGateState =
      postCurP?.outpost3GateState ?? postCurP?.outpost4GateState ?? postCurP?.outpost2GateState;
    lastPrevProgress = postPrevP;
    lastPrevGateBits = progressGateSig(postPrevP);
    lastPrevGateState =
      postPrevP?.outpost2GateState ?? postPrevP?.outpost3GateState ?? postPrevP?.outpost4GateState;
    lastZoneCount = curMod?.zones.length ?? 0;
    lastZoneStatuses.length = lastZoneCount;
    lastZoneCheckpoints.length = lastZoneCount;
    if (curMod) {
      for (let i = 0; i < lastZoneCount; i++) {
        const zid = curMod.zones[i]?.id;
        lastZoneStatuses[i] = zid ? postCurP?.zones?.[zid]?.status : undefined;
        lastZoneCheckpoints[i] = zid ? postCurP?.floorCheckpoints?.[zid] : undefined;
      }
    }
    lastHasFacts = hasFacts;
    lastC15 = c15;
    lastKnowledge = knowledge;
    lastC16 = c16;
    lastSovereignRisen = sovereignRisen;
    lastEndingReached = endingReached;

    return shown;
  };
}
