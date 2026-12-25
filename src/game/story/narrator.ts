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
    'Outpost-04 Quartermaster bay pressurized. Requisition rail active.',
    'Bay 04 ration and armor crates inventoried against shift manifest.',
    'Salvage tally synced. Keep wet plating off the counter.',
  ],
  gaffer: [
    'Optics Lab collimator locked at 400nm across Outpost-04.',
    'Sodium array ballast humming inside thermal tolerance.',
    'Beam splitter calibrated against Hub I baseline.',
  ],
  supervisor: [
    'Outpost-04 telemetry bus recording clean downlink packets.',
    'Sub-deck relay buffer flushed; sector drift within margin.',
    'Unit K-04 transponder ping verified on Deck 01.',
  ],
  vending: [
    'Fabricator crucible pre-heated. Scrip slot active.',
    'Polymer feed nominal; alloy hopper holding at 64%.',
    'Automated extruder standing by for supply allocation.',
  ],
  proptable: [
    'Calibration bench torque jig zeroed within 0.02mm.',
    'Magnetic clamp energized; frame cradle clear for sockets.',
    'Bench continuity bus reading clean across rail pins.',
  ],
  dubbing: [
    'Reforge terminal firmware checksum verified.',
    'Secondary module bus isolated on encrypted bench channel.',
    'Diagnostic loopback clean; ready to flash affix tables.',
  ],
  gate: [
    'Transit gate hydraulics pressurized for outbound drop.',
    'Bulkhead interlock armed. Sector coordinates locked.',
    'Lift cage dampeners settled; perimeter airlock seal verified.',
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
      ev.type === 'hazard' ||
      ev.type === 'boss' ||
      ev.type === 'phase' ||
      ev.type === 'enemy_ability'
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

const toLine = (l: StoryLine): NarratorLine => {
  const line: NarratorLine = { speaker: l.speaker, line: l.line };
  if (l.card !== undefined) line.card = l.card;
  if (l.sfx !== undefined) line.sfx = l.sfx;
  if (l.mood !== undefined) line.mood = l.mood;
  return line;
};

function extractKnotNames(storyJson: string | object): ReadonlySet<string> {
  try {
    const parsed = (typeof storyJson === 'string' ? JSON.parse(storyJson) : storyJson) as {
      root?: unknown[];
    };
    const root = parsed?.root;
    if (!Array.isArray(root) || root.length === 0) return new Set();
    const last = root[root.length - 1];
    if (last && typeof last === 'object' && !Array.isArray(last)) {
      return new Set(Object.keys(last as Record<string, unknown>));
    }
  } catch {
    // Ignore malformed JSON here; StoryDirector handles parse errors.
  }
  return new Set();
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
      switch (def.n) {
        case 2:
          if (ctx.sectorsCleared >= 1 || ctx.deaths >= 1) return true;
          break;
        case 6:
          if (safeNumVar('trust_supervisor') >= 4 || know >= 25) return true;
          break;
        case 7:
          if (ctx.deaths >= 2 || ctx.friction >= 20) return true;
          break;
        case 11:
          if (know >= 40) return true;
          break;
        case 12:
          if (know >= 45 || safeNumVar('trust_dubbing') >= 5) return true;
          break;
        case 14:
          if (seen.has(6) && know >= 65) return true;
          break;
        case 15:
          if (seen.has(14) && know >= 80 && director.visitCount(LAST_GATE_OPEN_KNOT) > 0) return true;
          break;
        default:
          break;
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
        trimmedOverride !== undefined &&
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
          const isRepeatable = trimmedOverride.startsWith('bark_') || trimmedOverride.startsWith('greet_');
          const canVisitOverride =
            trimmedOverride.length > 0 &&
            hasKnot(trimmedOverride) &&
            (isRepeatable || director.visitCount(trimmedOverride) === 0);
          if (!canVisitOverride) {
            rawLines = speakOutpostGreeting(station, ctx);
          } else {
            const candidate = director.greet(station, ctx, trimmedOverride);
            if (
              director.conversation() === null &&
              candidate.length > 0 &&
              candidate.every((l) => l.id.startsWith('greet_') && !isOutpostGreetingKnot(l.id))
            ) {
              rawLines = speakOutpostGreeting(station, ctx);
            } else {
              rawLines = candidate;
            }
          }
        } else {
          rawLines = director.greet(station, ctx, trimmedOverride);
        }
      } else if (isLaterOutpost) {
        rawLines = isTalkChapterReady(station, ctx)
          ? director.greet(station, ctx)
          : speakOutpostGreeting(station, ctx);
      } else {
        rawLines = director.greet(station, ctx);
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
      if (!ctx) return [];
      const knot = resolveIntercomKnot(trigger);
      if (!knot) return [];
      return out(director.speakKnot(knot, ctx));
    },
    conversation() {
      const c = finale.conversation();
      if (!c) return null;
      return {
        lines: c.lines.map(toLine),
        choices: c.choices.map((ch) => ({ index: ch.index, text: ch.text })),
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
      const res = {
        complianceDelta: pendingComplianceDelta,
        frictionDelta: pendingFrictionDelta,
      };
      const tick = tickNow();
      const earlier = handedOver.tick === tick ? handedOver : { compliance: 0, friction: 0 };
      handedOver = {
        tick,
        compliance: earlier.compliance + pendingComplianceDelta,
        friction: earlier.friction + pendingFrictionDelta,
      };
      pendingComplianceDelta = 0;
      pendingFrictionDelta = 0;
      return res;
    },
    unsettledFaction() {
      const waiting = handedOver.tick === tickNow();
      return {
        complianceDelta: pendingComplianceDelta + (waiting ? handedOver.compliance : 0),
        frictionDelta: pendingFrictionDelta + (waiting ? handedOver.friction : 0),
      };
    },
    factionState() {
      return {
        compliance: lastCompliance,
        friction: lastFriction,
        pendingComplianceDelta,
        pendingFrictionDelta,
      };
    },
    ending: () => director.ending(),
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
