import type { SimEvent } from '../../sim/events';
import type { StationKind } from '../../sim/level/schema';
import { generateItemLore, generateSectorLore } from '../../sim/lore/traceryLore';
import { createRng, deriveSeed } from '../../sim/rng';
import type { Sim } from '../../sim/sim';
import { Clock, Run } from '../../sim/traits';
import type { Narrator } from '../contracts/narrator';
import { createStoryDirector, type StoryContext, type StoryLine } from './index';
import { setStoryProbe } from './probe';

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

/** A single line returned by the narrator, keeping any chapter title card attached by ink. */
export interface NarratorLine {
  speaker: string;
  line: string;
  card?: string;
}

/** Narrator specialization preserving optional title cards on lines and conversations. */
export interface StoryNarrator extends Narrator {
  update(sim: Sim, events: readonly SimEvent[]): readonly NarratorLine[];
  greet(sim: Sim, station: StationKind, knotOverride?: string): readonly NarratorLine[];
  speakKnot(sim: Sim, knotName: string): readonly NarratorLine[];
  conversation(): {
    lines: readonly NarratorLine[];
    choices: readonly { index: number; text: string }[];
  } | null;
  choose(index: number): void;
  collapse(): readonly NarratorLine[];
}

const toLine = (l: StoryLine): NarratorLine =>
  l.card !== undefined
    ? { speaker: l.speaker, line: l.line, card: l.card }
    : { speaker: l.speaker, line: l.line };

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
  if (saved) {
    try {
      director.load(saved);
    } catch {
      // A story save from an older build: start the telling again.
    }
  }
  setStoryProbe({ visitCount: (path) => director.visitCount(path) });
  let dirty = false;
  const context = (sim: Sim): StoryContext | null => {
    const run = sim.world.get(Run);
    const clock = sim.world.get(Clock);
    if (!run || !clock) return null;
    return {
      scene: run.scene,
      depth: run.depth,
      tick: clock.tick,
      compliance: run.compliance,
      friction: run.friction,
      deaths: run.deaths,
      sectorsCleared: run.sectorsCleared,
      bestDepth: run.bestDepth,
      kills: run.kills,
    };
  };
  const out = (lines: StoryLine[]): NarratorLine[] => {
    if (lines.length > 0) dirty = true;
    return lines.map(toLine);
  };
  return {
    update(sim, events) {
      const ctx = context(sim);
      if (!ctx) return [];
      return out([...director.onEvents(events, ctx), ...director.due(ctx)]);
    },
    greet(sim: Sim, station: StationKind, knotOverride?: string) {
      const ctx = context(sim);
      if (!ctx) return [];
      const lines = out(director.greet(station, ctx, knotOverride));
      if (lines.length === 0 && station !== 'exit' && director.conversation() === null) {
        return [hubAmbientBark(station, (seed ^ ctx.tick) >>> 0)];
      }
      return lines;
    },
    speakKnot(sim: Sim, knotName: string) {
      const ctx = context(sim);
      if (!ctx) return [];
      return out(director.speakKnot(knotName, ctx));
    },
    conversation() {
      const c = director.conversation();
      if (!c) return null;
      return {
        lines: c.lines.map(toLine),
        choices: c.choices.map((ch) => ({ index: ch.index, text: ch.text })),
      };
    },
    choose(index: number) {
      director.choose(index);
      dirty = true;
    },
    ending: () => director.ending(),
    collapse: () => out(director.collapse()),
    decay: () => Math.min(1, Math.max(0, director.progress())) * STORY_DECAY,
    save() {
      if (!dirty) return null;
      dirty = false;
      return director.save();
    },
  };
}
