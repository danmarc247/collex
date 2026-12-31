import { createRng, deriveSeed } from '../../sim/core';
import { sectorTileset } from '../../sim/enemies';
import type { StationKind } from '../../sim/level';
import { generateItemLore, generateSectorLore } from '../../sim/lore/traceryLore';
import { observeClock, observeRun } from '../../sim/observations';
import { getSector1FloorDescent, isFoundryGround } from '../../sim/systems';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { FinaleFacts, Narrator } from '../contracts/narrator';
import { createFinalePlayer } from './finaleCues';
import { finaleFacts, knowledgeOf } from './finaleFacts';
import { createStoryDirector, type StoryContext, type StoryLine } from './index';
import {
  CHAPTERS,
  isOutpostGreetingKnot,
  LAST_GATE_OPEN_KNOT,
  LAST_OUTPOST_DEPTH,
  resolveGreetingKnot,
  resolveIntercomKnot,
} from './table';
/** Share of interface decay that the story can add on its own when fully told. */
export const STORY_DECAY = 0.4;
const HUB_OPERATOR_LEADS: Record<StationKind, readonly string[]> = {
  merchant: [
    'Counter is open. Keep wet boots off the slat board.',
    'Counted the crates twice already. Tell me what you need.',
    'Scrip on the tray, wet plating off the counter.',
  ],
  gaffer: [
    'Step under the lamp and hold still a second.',
    'Collimator is warm. Mind your elbows around the lenses.',
    'Sodium ballast is steady. Hand over the optics when ready.',
  ],
  supervisor: [
    'Board is current. Sign the strip and move.',
    'Relay log is clean. Pick a contract or clear the desk.',
    'Transponder pinged on Deck 01. State your sector.',
  ],
  vending: [
    'Hopper is half full. Drop your scrip and stand back.',
    'Crucible is hot. Try the slot if you feel lucky.',
    'Polymer feed cleared. Slot takes exact scrip.',
  ],
  proptable: [
    'Set it on the vice. Mind the oil on the left rail.',
    'Clamps are open. Show me which socket slipped.',
    'Continuity bus is live. Put the frame down square.',
  ],
  dubbing: [
    'Terminal is quiet. Plug it in and give me a second.',
    'Loopback is clean. Which module are we wiping?',
    'Bench line is isolated. Drop the housing in the cradle.',
  ],
  gate: [
    'Pins are drawn. Say which sector and step clear of the sill.',
    'Hydraulics are up. Pick a floor or an outpost.',
    'Seal holds. Call the sector before I pull the bar.',
  ],
  exit: ['Outpost-04 perimeter bulkhead sealed.'],
};
const STATION_ORDINAL: Record<StationKind, number> = {
  merchant: 1,
  gaffer: 2,
  supervisor: 3,
  vending: 4,
  proptable: 5,
  dubbing: 6,
  gate: 7,
  exit: 8,
};
/**
 * Deterministic gritty Outpost-04 Hub I ambient operator bark fallback backed by `tracery-grammar`
 * (via `src/sim/lore/traceryLore.ts`). Pure hard sci-fi telemetry & hardware chatter.
 */
export function hubAmbientBark(station: StationKind, seed: number): NarratorLine {
  const derived = deriveSeed(seed >>> 0, `hub.ambient.${station}`) >>> 0;
  const rng = createRng(derived);
  const lead = rng.pick(HUB_OPERATOR_LEADS[station]);
  const ordinal = STATION_ORDINAL[station];
  const traceryLine =
    station === 'merchant' || station === 'vending' || station === 'proptable' || station === 'dubbing'
      ? generateItemLore(derived, ordinal)
      : generateSectorLore(derived, ordinal);
  return {
    speaker: station === 'exit' ? 'outpost-04' : station,
    line: `${lead} ${traceryLine}`,
  };
}
/** A single line returned by the narrator, keeping any chapter title card and audio cues attached by ink. */
export interface NarratorLine {
  speaker: string;
  line: string;
  card?: string;
  sfx?: string;
  mood?: string;
}

/** Live Compliance / Friction snapshot synchronized between Ink choices and Simulation Run state. */
export interface NarratorFactionSnapshot {
  readonly compliance: number;
  readonly friction: number;
  readonly pendingComplianceDelta: number;
  readonly pendingFrictionDelta: number;
}

interface DynamicSimEvent {
  readonly type: string;
  readonly scene?: string;
  readonly zoneId?: string;
  readonly kind?: string;
  readonly archetype?: string;
  readonly archetypeId?: string;
}

/**
 * Selects the field intercom knot (`intercom_sector{2..5}_*`) for the zone the player is in, or for
 * the capstone boss named by an event. Returns `null` in a hub and in zones without a dispatch.
 */
export function selectIntercomKnot(sim: Sim, events: readonly SimEvent[]): string | null {
  for (const raw of events) {
    const ev = raw as unknown as DynamicSimEvent;
    for (const id of [ev.kind, ev.archetype, ev.archetypeId, ev.zoneId]) {
      const knot = resolveIntercomKnot(id);
      if (knot) return knot;
    }
  }

  const run = observeRun(sim);
  if (!run || run.scene === 'hub') return null;
  const levelMeta = sim.level as unknown as { zoneId?: string; tilesetId?: string };
  const simExt = sim as unknown as { readonly act2Hazards?: { readonly zoneId?: string } | null };
  const inFoundry = run.scene === 'foundry';
  // Sector I floors carry no zone id: ask the running deployment, else the rule the view draws by.
  const tenementZone =
    run.scene === 'tenement'
      ? (getSector1FloorDescent(sim)?.zoneId ?? sectorTileset('tenement', sim.level.seed, sim.level.depth))
      : null;
  const zoneKnot = resolveIntercomKnot(
    levelMeta.zoneId ??
      levelMeta.tilesetId ??
      tenementZone ??
      (inFoundry ? simExt.act2Hazards?.zoneId : null),
  );
  if (zoneKnot || !inFoundry || !isFoundryGround('foundry', levelMeta.tilesetId)) return zoneKnot;

  const hasFoundryTrigger = events.some((raw) => {
    const ev = raw as unknown as DynamicSimEvent;
    return (
      (ev.type === 'level' && ev.scene === 'foundry') ||
      ['hazard', 'boss', 'phase', 'enemy_ability'].includes(ev.type)
    );
  });
  return hasFoundryTrigger ? resolveIntercomKnot('sodium_lightbox') : null;
}

/** Narrator specialization preserving optional title cards on lines and conversations. */
export interface StoryNarrator extends Narrator {
  visitCount(path: string): number;
  finaleFacts(): FinaleFacts;
  update(sim: Sim, events: readonly SimEvent[]): readonly NarratorLine[];
  greet(sim: Sim, station: StationKind, knotOverride?: string): readonly NarratorLine[];
  speakKnot(sim: Sim, knotName: string): readonly NarratorLine[];
  dispatchIntercom(sim: Sim, trigger: string): readonly NarratorLine[];
  conversation(): {
    lines: readonly NarratorLine[];
    choices: readonly { index: number; text: string }[];
    asked?: number;
  } | null;
  resume(station: StationKind): boolean;
  choose(index: number): void;
  consumeFactionDeltas(): { readonly complianceDelta: number; readonly frictionDelta: number };
  /** What answers did to the two meters that no simulation step has applied yet, for the save. */
  unsettledFaction(): { readonly complianceDelta: number; readonly frictionDelta: number };
  factionState(): NarratorFactionSnapshot;
  collapse(): readonly NarratorLine[];
}

const toLine = (l: StoryLine): NarratorLine => ({
  speaker: l.speaker,
  line: l.line,
  ...(l.card !== undefined && { card: l.card }),
  ...(l.sfx !== undefined && { sfx: l.sfx }),
  ...(l.mood !== undefined && { mood: l.mood }),
});

let cachedStoryJson = '';
let cachedStoryKnots: ReadonlySet<string> = new Set();

function scanRootKnotNames(text: string): ReadonlySet<string> {
  const names = new Set<string>();
  const m = /"root"\s*:\s*\[/.exec(text);
  if (!m) return names;
  let depth = 1;
  let inObj = false;
  let expectKey = false;
  for (let i = m.index + m[0].length, n = text.length; i < n && depth > 0; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 34) {
      const start = i + 1;
      for (i = start; i < n; ) {
        const q = text.indexOf('"', i);
        if (q < 0) return names;
        let bs = 0;
        for (let k = q - 1; k >= i && text.charCodeAt(k) === 92; k--) bs++;
        if ((bs & 1) === 0) {
          if (inObj && depth === 2 && expectKey) {
            names.add(text.slice(start, q));
            expectKey = false;
          }
          i = q;
          break;
        }
        i = q + 1;
      }
    } else if (ch === 123 && depth === 1) {
      names.clear();
      inObj = expectKey = true;
      depth = 2;
    } else if (ch === 91 || ch === 123) {
      if (depth === 1) names.clear();
      depth++;
    } else if (ch === 93 || ch === 125) {
      if (inObj && depth === 2 && ch === 125) inObj = false;
      depth--;
    } else if (inObj && depth === 2 && ch === 44) expectKey = true;
    else if (depth === 1 && ch !== 44 && ch > 32) names.clear();
  }
  return names;
}

function extractKnotNames(storyJson: string | object): ReadonlySet<string> {
  if (typeof storyJson === 'string') {
    if (storyJson !== cachedStoryJson) {
      cachedStoryJson = storyJson;
      cachedStoryKnots = scanRootKnotNames(storyJson);
    }
    return cachedStoryKnots;
  }
  const root = (storyJson as { root?: unknown[] })?.root;
  const last = Array.isArray(root) ? root[root.length - 1] : null;
  return last && typeof last === 'object' && !Array.isArray(last)
    ? new Set(Object.keys(last as Record<string, unknown>))
    : new Set();
}

/**
 * Adapts the story director to the game loop: builds its context from the simulation,
 * forwards events, and returns the lines to show. Reads the simulation, never writes to it.
 */
export function createNarrator(
  storyJson: string | object,
  seed: number,
  saved: string | null,
): StoryNarrator {
  const director = createStoryDirector(storyJson, seed);
  const finale = createFinalePlayer(director);
  const knownKnots = extractKnotNames(storyJson);
  if (saved) {
    try {
      director.load(saved);
    } catch {
      // A story save from an older build: start the telling again.
    }
  }
  let dirty = false;
  let pendingComplianceDelta = 0;
  let pendingFrictionDelta = 0;
  /** Deltas handed over as a command at this tick; the next step applies them. */
  let handedOver = { tick: -1, compliance: 0, friction: 0 };
  let seenSim: Sim | null = null;
  const tickNow = (): number => (seenSim ? (observeClock(seenSim)?.tick ?? -1) : -1);
  const safeNumVar = (name: string): number => {
    try {
      const value = director.variable(name);
      return typeof value === 'number' && Number.isFinite(value) ? value : 0;
    } catch {
      return 0;
    }
  };
  let lastCompliance = safeNumVar('compliance');
  let lastFriction = safeNumVar('friction');
  const hasKnot = (knot: string): boolean => knownKnots.has(knot);
  const isTalkChapterReady = (station: StationKind, ctx: StoryContext): boolean => {
    let seen: Set<number>;
    try {
      seen = new Set(director.seenChapters());
    } catch {
      return false;
    }
    const know = knowledgeOf(safeNumVar('knowledge'), ctx);
    for (const def of CHAPTERS) {
      if (def.kind !== 'talk' || def.station !== station || seen.has(def.n)) continue;
      if (def.outposts && !def.outposts.includes(Math.min(ctx.depth, LAST_OUTPOST_DEPTH))) continue;
      if (knownKnots.size > 0 && !hasKnot(def.knot)) continue;
      if (
        (def.n === 2 && (ctx.sectorsCleared >= 1 || ctx.deaths >= 1)) ||
        (def.n === 6 && (safeNumVar('trust_supervisor') >= 4 || know >= 25)) ||
        (def.n === 7 && (ctx.deaths >= 2 || ctx.friction >= 20)) ||
        (def.n === 11 && know >= 40) ||
        (def.n === 12 && (know >= 45 || safeNumVar('trust_dubbing') >= 5)) ||
        (def.n === 14 && seen.has(6) && know >= 65) ||
        (def.n === 15 && seen.has(14) && know >= 80 && director.visitCount(LAST_GATE_OPEN_KNOT) > 0)
      ) {
        return true;
      }
    }
    return false;
  };
  const speakOutpostGreeting = (station: StationKind, ctx: StoryContext): StoryLine[] => {
    const knot = resolveGreetingKnot(station, ctx.depth);
    return knot ? director.speakKnot(knot, ctx) : [];
  };
  const context = (sim: Sim): StoryContext | null => {
    seenSim = sim;
    const run = observeRun(sim);
    const clock = observeClock(sim);
    if (!run || !clock) return null;
    return {
      scene: run.scene,
      depth: run.depth,
      tick: clock.tick,
      compliance: run.compliance,
      friction: run.friction,
      deaths: run.deaths,
      sectorsCleared: run.sectorsCleared,
      kills: run.kills,
      zone: sim.level.tilesetId ?? '',
      gallery: run.scene === 'foundry' && !isFoundryGround(run.scene, sim.level.tilesetId),
    };
  };
  const out = (lines: StoryLine[]): NarratorLine[] => {
    if (lines.length > 0) dirty = true;
    return lines.map(toLine);
  };
  // Where the open talk began; null after loading, when nobody knows.
  let talkStation: StationKind | null = null;
  let asked = 0;
  return {
    visitCount: (path) => director.visitCount(path),
    update(sim, events) {
      const ctx = context(sim);
      if (!ctx) return [];
      if (director.conversation() === null) talkStation = null;
      // A trade can raise trust without a word being said.
      if (events.some((e) => e.type === 'vendor' && e.action !== 'denied')) dirty = true;
      lastCompliance = ctx.compliance;
      lastFriction = ctx.friction;
      const finaleLines = finale.update(events, ctx);
      if (finaleLines) return out(finaleLines);
      const lines = [
        ...director.onEvents(events, ctx),
        ...(finale.holdsChapter(ctx) ? [] : director.due(ctx)),
      ];
      if (director.conversation() === null && lines.every((l) => l.card === undefined)) {
        const intercomKnot = selectIntercomKnot(sim, events);
        if (intercomKnot && director.visitCount(intercomKnot) === 0) {
          lines.push(...director.speakKnot(intercomKnot, ctx));
        }
      }
      return out(lines);
    },
    greet(sim: Sim, station: StationKind, knotOverride?: string) {
      const ctx = context(sim);
      if (!ctx) return [];
      lastCompliance = ctx.compliance;
      lastFriction = ctx.friction;
      // Outposts II to V have their own cast, so the generic greetings must never play there.
      const isLaterOutpost = ctx.scene === 'hub' && ctx.depth >= 1;
      const trimmedOverride = knotOverride?.trim();
      let rawLines: StoryLine[];
      const wasTalking = director.conversation() !== null;
      if (wasTalking) {
        rawLines = director.greet(station, ctx);
      } else if (
        ctx.scene === 'hub' &&
        trimmedOverride === resolveGreetingKnot(station, ctx.depth) &&
        isTalkChapterReady(station, ctx)
      ) {
        // The station panel always names its plain greeting, which must not hide a chapter due here.
        rawLines = director.greet(station, ctx);
      } else if (trimmedOverride !== undefined) {
        if (isOutpostGreetingKnot(trimmedOverride)) {
          const outpostLines = director.speakKnot(trimmedOverride, ctx);
          rawLines =
            outpostLines.length > 0
              ? outpostLines
              : isLaterOutpost
                ? speakOutpostGreeting(station, ctx)
                : director.greet(station, ctx);
        } else if (isLaterOutpost) {
          const repeatable = trimmedOverride.startsWith('bark_') || trimmedOverride.startsWith('greet_');
          const canVisit =
            trimmedOverride.length > 0 &&
            hasKnot(trimmedOverride) &&
            (repeatable || director.visitCount(trimmedOverride) === 0);
          const candidate = canVisit ? director.greet(station, ctx, trimmedOverride) : [];
          const fellBackToGeneric =
            director.conversation() === null &&
            candidate.length > 0 &&
            candidate.every((l) => l.id.startsWith('greet_') && !isOutpostGreetingKnot(l.id));
          rawLines = !canVisit || fellBackToGeneric ? speakOutpostGreeting(station, ctx) : candidate;
        } else {
          rawLines = director.greet(station, ctx, trimmedOverride);
        }
      } else {
        rawLines =
          isLaterOutpost && !isTalkChapterReady(station, ctx)
            ? speakOutpostGreeting(station, ctx)
            : director.greet(station, ctx);
      }
      if (!wasTalking && director.conversation() !== null) talkStation = station;
      const lines = out(rawLines);
      if (lines.length === 0 && station !== 'exit' && director.conversation() === null) {
        return [hubAmbientBark(station, (seed ^ ctx.tick) >>> 0)];
      }
      return lines;
    },
    speakKnot(sim: Sim, knotName: string) {
      const ctx = context(sim);
      if (!ctx) return [];
      lastCompliance = ctx.compliance;
      lastFriction = ctx.friction;
      return out(director.speakKnot(knotName, ctx));
    },
    dispatchIntercom(sim: Sim, trigger: string) {
      const ctx = context(sim);
      const knot = ctx ? resolveIntercomKnot(trigger) : null;
      return ctx && knot ? out(director.speakKnot(knot, ctx)) : [];
    },
    conversation() {
      const c = finale.conversation();
      if (!c) return null;
      return {
        lines: c.lines.map(toLine),
        choices: c.choices.map(({ index, text }) => ({ index, text })),
        ...(asked > 0 && { asked }),
      };
    },
    resume(station: StationKind) {
      const waits = (director.conversation()?.choices.length ?? 0) > 0;
      if (!waits || (talkStation !== null && talkStation !== station)) return false;
      asked++;
      return true;
    },
    choose(index: number) {
      if (finale.close()) return;
      const prevComp = Number(director.variable('compliance') ?? lastCompliance);
      const prevFric = Number(director.variable('friction') ?? lastFriction);
      director.choose(index);
      const nextComp = Number(director.variable('compliance') ?? prevComp);
      const nextFric = Number(director.variable('friction') ?? prevFric);
      pendingComplianceDelta += nextComp - prevComp;
      pendingFrictionDelta += nextFric - prevFric;
      lastCompliance = nextComp;
      lastFriction = nextFric;
      dirty = true;
    },
    consumeFactionDeltas() {
      const res = { complianceDelta: pendingComplianceDelta, frictionDelta: pendingFrictionDelta };
      const tick = tickNow();
      const earlier = handedOver.tick === tick ? handedOver : { compliance: 0, friction: 0 };
      handedOver = {
        tick,
        compliance: earlier.compliance + pendingComplianceDelta,
        friction: earlier.friction + pendingFrictionDelta,
      };
      pendingComplianceDelta = pendingFrictionDelta = 0;
      return res;
    },
    unsettledFaction() {
      const waiting = handedOver.tick === tickNow();
      return {
        complianceDelta: pendingComplianceDelta + (waiting ? handedOver.compliance : 0),
        frictionDelta: pendingFrictionDelta + (waiting ? handedOver.friction : 0),
      };
    },
    factionState: () => ({
      compliance: lastCompliance,
      friction: lastFriction,
      pendingComplianceDelta,
      pendingFrictionDelta,
    }),
    ending: () => director.ending(),
    readyStation(sim, skip) {
      const ctx = context(sim);
      if (ctx?.scene !== 'hub') return;
      if (isTalkChapterReady('supervisor', ctx)) return 'supervisor';
      if (knowledgeOf(safeNumVar('knowledge'), ctx) < 80)
        return sim.level.stations.find((s) => !skip?.has(s.kind) && isTalkChapterReady(s.kind, ctx))?.kind;
    },
    finaleFacts: () => finaleFacts(director, safeNumVar),
    collapse: () => out(director.collapse()),
    decay: () => Math.min(1, Math.max(0, director.progress())) * STORY_DECAY,
    save() {
      if (!dirty) return null;
      dirty = false;
      return director.save();
    },
  };
}
