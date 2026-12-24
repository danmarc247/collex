import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { OUT_FILE } from '../../../scripts/story-build.mjs';
import { createStoryIntent } from '../../../src/game/game/intents/story';
import { formatSpeakerDisplayName } from '../../../src/game/hud/conversation';
import { createNarrator, selectIntercomKnot } from '../../../src/game/story/narrator';
import {
  resolveGreetingKnot,
  resolveIntercomKnot,
  SECTOR2_INTERCOM_KNOTS,
} from '../../../src/game/story/table';
import { createSim, destroySim } from '../../../src/sim/create';
import type { StationKind } from '../../../src/sim/level/schema';
import { ACT2_OPERATOR_BEATS, resolveOperatorInteraction } from '../../../src/sim/npc/hubInteractionRouter';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { Clock } from '../../../src/sim/world/traits';
import { actions, makeSim, must, runState } from '../sim/helpers';
import { walk } from './helpers';

const compiledStoryJson = readFileSync(resolve(OUT_FILE), 'utf8');

const OUTPOST2_STATIONS: readonly StationKind[] = [
  'merchant',
  'gaffer',
  'supervisor',
  'vending',
  'proptable',
  'dubbing',
  'gate',
];

const OUTPOST04_FORBIDDEN_NAMES = /\b(Maren Solis|Vesper Kroll|Dr\. Solis|Supervisor Kroll)\b/i;
const FORBIDDEN_CLASS_TERM = /\b(class|classes)\b/i;

describe('Story phase II Narrative (Outpost II greetings, intercom dispatches, faction sync & save/load)', () => {
  test('resolveGreetingKnot routes hubDepth === 1 to greet_foundry_* without disturbing the other outposts', () => {
    for (const station of OUTPOST2_STATIONS) {
      expect(resolveGreetingKnot(station, 1)).toBe(`greet_foundry_${station}`);
    }
    expect(resolveGreetingKnot('gaffer', 0)).toBe('greet_solis');
    expect(resolveGreetingKnot('supervisor', 0)).toBe('greet_kroll');
    expect(resolveGreetingKnot('gaffer', 2)).toBe('greet_gallery_gaffer');
    expect(resolveGreetingKnot('supervisor', 2)).toBe('greet_gallery_supervisor');
  });

  test('every greet_foundry_* knot compiles, speaks in Outpost II (hubDepth 1), omits Outpost-04 names & "class"', () => {
    const sim = createSim({ seed: 7, scene: 'hub', depth: 1 });
    try {
      sim.world.set(Clock, { tick: 900 });
      const narrator = createNarrator(compiledStoryJson, 7, null);
      for (const station of OUTPOST2_STATIONS) {
        const knot = `greet_foundry_${station}`;
        const walked = walk(knot, {});
        expect(walked.badLines, `${knot} untagged lines`).toEqual([]);
        expect(walked.terminals.length, `${knot} terminals`).toBeGreaterThan(0);
        for (const terminal of walked.terminals) {
          const joined = terminal.texts.join(' ');
          expect(joined, `${knot} Outpost-04 leak`).not.toMatch(OUTPOST04_FORBIDDEN_NAMES);
          expect(joined, `${knot} forbidden class term`).not.toMatch(FORBIDDEN_CLASS_TERM);
        }

        const lines = narrator.greet(sim, station);
        expect(lines.length, `${station} Outpost II greeting lines`).toBeGreaterThan(0);
        const lineText = lines.map((l) => l.line).join(' ');
        expect(lineText).not.toMatch(OUTPOST04_FORBIDDEN_NAMES);
        expect(lineText).not.toMatch(FORBIDDEN_CLASS_TERM);
      }
    } finally {
      destroySim(sim);
    }
  });

  test('intercom_sector2_* dispatches resolve by zone/boss trigger and fire once in Sector 2 update()', () => {
    expect(resolveIntercomKnot('sodium_lightbox')).toBe('intercom_sector2_sodium');
    expect(resolveIntercomKnot('ferrofluid_forge')).toBe('intercom_sector2_ferrofluid');
    expect(resolveIntercomKnot('amber_dew')).toBe('intercom_sector2_amber');
    expect(resolveIntercomKnot('cobalt_leviathan')).toBe('intercom_sector2_leviathan');
    expect(resolveIntercomKnot('unknown_zone')).toBeNull();

    for (const knot of Object.values(SECTOR2_INTERCOM_KNOTS)) {
      const walked = walk(knot, {});
      expect(walked.badLines, `${knot} untagged lines`).toEqual([]);
      expect(walked.terminals.length).toBeGreaterThan(0);
      for (const t of walked.terminals) {
        expect(t.texts.join(' ')).not.toMatch(FORBIDDEN_CLASS_TERM);
      }
    }

    const sim = createSim({ seed: 11, scene: 'foundry', depth: 0 });
    try {
      sim.world.set(Clock, { tick: 120 });
      const narrator = createNarrator(compiledStoryJson, 11, null);

      expect(
        selectIntercomKnot(sim, [{ type: 'boss', action: 'phase', kind: 'cobalt_leviathan', x: 0, z: 0 }]),
      ).toBe('intercom_sector2_leviathan');

      // Flush any due entry broadcast chapter card on initial tick, then dispatch zone hazard intercom
      narrator.update(sim, []);
      sim.world.set(Clock, { tick: 130 });
      const first = narrator.update(sim, [
        { type: 'hazard', kind: 'ferro_surge', zoneId: 'ferrofluid_forge', x: 0, z: 0 },
      ]);
      expect(first.some((l) => l.speaker === 'intercom')).toBe(true);

      // Direct dispatchIntercom works for each Sector 2 trigger
      const amber = narrator.dispatchIntercom(sim, 'amber_dew');
      expect(amber.length).toBeGreaterThan(0);
      expect(amber[0]?.speaker).toBe('intercom');
    } finally {
      destroySim(sim);
    }
  });

  test('Story phase II comply/resist choices emit deterministic faction deltas and round-trip across save/load', () => {
    const simA = createSim({ seed: 23, scene: 'hub', depth: 1 });
    const simB = createSim({ seed: 23, scene: 'hub', depth: 1 });
    try {
      simA.world.set(Clock, { tick: 1200 });
      simB.world.set(Clock, { tick: 1200 });
      const narratorA = createNarrator(compiledStoryJson, 23, null);
      const narratorB = createNarrator(compiledStoryJson, 23, null);

      // Trigger an interactive Story phase II beat with comply/resist choices (`hub2_supervisor_arrival`)
      const arrivalBeat = ACT2_OPERATOR_BEATS.find((b) => b.id === 'hub2_supervisor_arrival');
      expect(arrivalBeat).toBeDefined();
      if (!arrivalBeat) return;

      narratorA.greet(simA, 'supervisor', arrivalBeat.inkKnot);
      narratorB.greet(simB, 'supervisor', arrivalBeat.inkKnot);

      const convA = narratorA.conversation();
      const convB = narratorB.conversation();
      expect(convA?.choices.length).toBe(3);
      expect(convB?.choices.length).toBe(3);

      // Choice 0 (`comply` or `resist`) vs Choice 1 updates faction state deterministically
      narratorA.choose(0);
      narratorB.choose(0);
      const deltasA = narratorA.consumeFactionDeltas();
      const deltasB = narratorB.consumeFactionDeltas();
      expect(deltasA).toEqual(deltasB);
      expect(deltasA.complianceDelta + deltasA.frictionDelta).toBeGreaterThan(0);
      expect(narratorA.factionState().pendingComplianceDelta).toBe(0);
      expect(narratorA.factionState().pendingFrictionDelta).toBe(0);

      // Finish closing the terminal response page before saving
      while (narratorA.conversation()) {
        narratorA.choose(0);
      }
      while (narratorB.conversation()) {
        narratorB.choose(0);
      }

      // Save and restore narrator state cleanly
      const saved = narratorA.save();
      expect(typeof saved).toBe('string');
      const restored = createNarrator(compiledStoryJson, 23, saved);
      expect(restored.factionState().compliance).toBe(narratorA.factionState().compliance);
      expect(restored.factionState().friction).toBe(narratorA.factionState().friction);

      // Exhausted beat does not re-open interactive conversation on restored narrator
      simA.world.set(Clock, { tick: 1320 });
      restored.greet(simA, 'supervisor', arrivalBeat.inkKnot);
      expect(restored.conversation()).toBeNull();
    } finally {
      destroySim(simA);
      destroySim(simB);
    }
  });

  test('formatSpeakerDisplayName resolves the cast of the later outposts from their station tags', () => {
    expect(formatSpeakerDisplayName('merchant')).toBe('PELL HARGREAVE');
    expect(formatSpeakerDisplayName('gaffer')).toBe('MARGUERITE OKONKWO-BELL');
    expect(formatSpeakerDisplayName('supervisor')).toBe('PHILIPPA MARROW');
    expect(formatSpeakerDisplayName('proptable')).toBe('ODALYS FRAME');
    expect(formatSpeakerDisplayName('dubbing')).toBe('TEDDY VASQUEZ-MOLL');
    expect(formatSpeakerDisplayName('stash')).toBe('SUNIL ABERNATHY-KOWAL');
    expect(formatSpeakerDisplayName('gate')).toBe('LUDO FENNIMORE');
    expect(formatSpeakerDisplayName('stage')).toBeNull();
  });

  test('formatSpeakerDisplayName never shows a raw tag for the units, the log and the title cards', () => {
    expect(['k04', 'k03', 'deck-log', 'titlecard'].map(formatSpeakerDisplayName)).toEqual([
      'K-04',
      'K-03',
      'DECK LOG',
      null,
    ]);
  });

  test('formatSpeakerDisplayName names the two speakers of the finale', () => {
    expect(formatSpeakerDisplayName('interlocutor')).toBe('ANSELM TERN');
    expect(formatSpeakerDisplayName('sovereign')).toBe('THE PALE SOVEREIGN');
  });

  test('narrator.greet falls back to greet_foundry_gaffer when hub2_marguerite_arrival is already exhausted at hubDepth 1', () => {
    const sim = createSim({ seed: 7, scene: 'hub', depth: 1 });
    try {
      sim.world.set(Clock, { tick: 900 });
      const narrator = createNarrator(compiledStoryJson, 7, null);

      // Exhaust hub2_marguerite_arrival interactively first
      narrator.greet(sim, 'gaffer', 'hub2_marguerite_arrival');
      expect(narrator.conversation()).not.toBeNull();
      while (narrator.conversation()) {
        narrator.choose(0);
      }

      // Calling greet again with the exhausted beat at hubDepth === 1 must fall back to greet_foundry_gaffer (Marguerite)
      sim.world.set(Clock, { tick: 960 });
      const fallbackLines = narrator.greet(sim, 'gaffer', 'hub2_marguerite_arrival');

      const parsedRoot = (JSON.parse(compiledStoryJson) as { root: unknown[] }).root;
      const knotTable = parsedRoot[parsedRoot.length - 1] as Record<string, unknown>;
      const foundryGafferJson = JSON.stringify(knotTable.greet_foundry_gaffer);

      expect(narrator.conversation()).toBeNull();
      expect(fallbackLines.length).toBeGreaterThan(0);
      expect(fallbackLines.some((l) => l.speaker === 'gaffer')).toBe(true);
      for (const line of fallbackLines) {
        expect(foundryGafferJson).toContain(line.line);
      }
      const text = fallbackLines.map((l) => l.line).join(' ');
      expect(text).not.toMatch(OUTPOST04_FORBIDDEN_NAMES);
      expect(text).not.toMatch(FORBIDDEN_CLASS_TERM);
    } finally {
      destroySim(sim);
    }
  });

  test('the forge in Outpost II is purely functional once Odalys has closed the story', () => {
    const progress = { clearedZones: [], deaths: 0, hubDepth: 1, ending: 'renewal' };
    expect(resolveOperatorInteraction('proptable', { ...progress, seenBeatIds: [] })).toMatchObject({
      mode: 'dialogue',
      knot: 'post_story_hub2_odalys',
      fallbackActivity: 'foundry_forge',
    });
    expect(
      resolveOperatorInteraction('proptable', { ...progress, seenBeatIds: ['post_story_hub2_odalys'] }),
    ).toMatchObject({ mode: 'activity', activity: 'foundry_forge', purelyFunctional: true, knot: null });
  });
});

test.each([0, 1])('Story phase II supervisor choice %i updates the saved player meters once', (index) => {
  const sim = makeSim({ seed: 23, scene: 'hub', depth: 1 });
  sim.world.set(Clock, { tick: 1200 });
  const narrator = createNarrator(compiledStoryJson, 23, null);
  narrator.greet(
    sim,
    'supervisor',
    must(ACT2_OPERATOR_BEATS.find((b) => b.id === 'hub2_supervisor_arrival')).inkKnot,
  );
  const input = actions();
  const answer = createStoryIntent({ modules: { narrator }, command: (cmd) => input.commands.push(cmd) });
  answer(index);
  const expected = index === 0 ? { compliance: 3, friction: 0 } : { compliance: 0, friction: 4 };
  expect(runState(sim)).toMatchObject({ compliance: 0, friction: 0 });
  step(sim, input);
  step(sim, input);
  expect(runState(sim)).toMatchObject(expected);
  const save = must(parseSave(JSON.parse(JSON.stringify(toSave(sim)))));
  expect(runState(makeSim({ scene: 'hub', save }))).toMatchObject(expected);
});
