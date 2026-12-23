import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { compileStory, OUT_FILE } from '../../../scripts/story-build.mjs';
import { createStoryDirector, type StoryContext } from '../../../src/game/story';
import { createNarrator, type StoryNarrator } from '../../../src/game/story/narrator';
import { createSim, destroySim } from '../../../src/sim/create';
import { ACT1_OPERATOR_BEATS } from '../../../src/sim/npc/hubInteractionRouter';
import { Clock, Run } from '../../../src/sim/traits';

const compiledStoryJson = readFileSync(resolve(OUT_FILE), 'utf8');

function completeConversation(narrator: StoryNarrator, choiceIndex = 0): void {
  let guard = 0;
  while (narrator.conversation() && guard++ < 20) {
    const conv = narrator.conversation();
    if (!conv) break;
    narrator.choose(conv.choices[choiceIndex]?.index ?? 0);
  }
}

const baseCtx = (overrides: Partial<StoryContext> = {}): StoryContext => ({
  scene: 'hub',
  depth: 0,
  tick: 1000,
  compliance: 10,
  friction: 0,
  deaths: 0,
  sectorsCleared: 0,
  bestDepth: 0,
  kills: 0,
  ...overrides,
});

describe('reactive Sector I hub knots', () => {
  test('every ACT1_OPERATOR_BEATS knot dispatches cleanly via narrator.greet(sim, station, knotOverride)', () => {
    for (const beat of ACT1_OPERATOR_BEATS) {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        const run = sim.world.get(Run);
        if (!run) throw new Error('missing Run trait');
        sim.world.set(Run, {
          ...run,
          deaths: beat.minDeaths ?? 0,
          sectorsCleared: beat.requiredClearedZones?.length ?? 0,
        });
        sim.world.set(Clock, { tick: 1200 });

        const narrator = createNarrator(compiledStoryJson, 7, null);
        const lines = narrator.greet(sim, beat.operatorId, beat.inkKnot);

        expect(lines.length, `${beat.id} (${beat.inkKnot}) should emit lines`).toBeGreaterThan(0);
        const conv = narrator.conversation();
        expect(conv, `${beat.id} (${beat.inkKnot}) should open interactive conversation`).not.toBeNull();
        expect(conv?.lines).toEqual(lines);
        expect(conv?.choices.length).toBe(3);

        completeConversation(narrator, 0);
        expect(narrator.conversation()).toBeNull();
      } finally {
        destroySim(sim);
      }
    }
  });

  test('knotOverride takes precedence over pending talk chapters when explicitly supplied', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const run = sim.world.get(Run);
      if (!run) throw new Error('missing Run trait');
      // sectorsCleared = 1 makes chapter_02 ready at merchant.
      sim.world.set(Run, { ...run, sectorsCleared: 1, deaths: 1 });
      sim.world.set(Clock, { tick: 1200 });

      const withOverride = createNarrator(compiledStoryJson, 7, null);
      const overrideLines = withOverride.greet(sim, 'merchant', 'hub_pell_corroded_clear');
      expect(overrideLines[0]?.card).toBeUndefined();
      expect(overrideLines.map((l) => l.line).join(' ')).toMatch(/Corroded Noir stamping alleys/i);
      expect(withOverride.conversation()?.choices.map((c) => c.text)).toContain('Draw fourth canister');

      // Without knotOverride, greet() still triggers chapter_02 as usual.
      const withoutOverride = createNarrator(compiledStoryJson, 7, null);
      const chapterLines = withoutOverride.greet(sim, 'merchant');
      expect(chapterLines[0]?.card).toBe('CHAPTER TWO: THE FOURTH COFFEE');
    } finally {
      destroySim(sim);
    }
  });

  test('falls back gracefully to greet_<station> when knotOverride is missing or blank', () => {
    const sim = createSim({ seed: 11, scene: 'hub' });
    try {
      sim.world.set(Clock, { tick: 1500 });

      const narrator = createNarrator(compiledStoryJson, 11, null);
      const expected = createNarrator(compiledStoryJson, 11, null).greet(sim, 'merchant');

      const missingFallback = narrator.greet(sim, 'merchant', 'hub_nonexistent_knot');
      expect(missingFallback).toEqual(expected);
      expect(narrator.conversation()).toBeNull();

      const narratorBlank = createNarrator(compiledStoryJson, 11, null);
      expect(narratorBlank.greet(sim, 'merchant', '   ')).toEqual(expected);
      expect(narratorBlank.conversation()).toBeNull();

      // exit has no greet_exit knot and should remain empty.
      expect(narrator.greet(sim, 'exit', 'hub_nonexistent_knot')).toEqual([]);
    } finally {
      destroySim(sim);
    }
  });

  test('falls back to greet_<station> after a reactive knot is completed and across save/load', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const run = sim.world.get(Run);
      if (!run) throw new Error('missing Run trait');
      sim.world.set(Run, { ...run, sectorsCleared: 1, deaths: 1 });
      sim.world.set(Clock, { tick: 1000 });

      const narrator = createNarrator(compiledStoryJson, 7, null);
      const firstLines = narrator.greet(sim, 'merchant', 'hub_pell_first_death');
      expect(firstLines.map((l) => l.line).join(' ')).toMatch(/Rough extraction from the lower deck/i);

      // Re-calling greet at the same station while conversation is still open returns active lines.
      expect(narrator.greet(sim, 'merchant', 'hub_pell_first_death')).toEqual(firstLines);

      // Another station cannot interrupt while merchant's conversation is open.
      expect(narrator.greet(sim, 'gaffer', 'hub_maren_corroded_clear')).toEqual([]);

      // Finish and close the conversation.
      completeConversation(narrator, 0);
      expect(narrator.conversation()).toBeNull();

      // Re-visiting the exhausted knot falls back to greet_merchant rather than replaying it.
      sim.world.set(Clock, { tick: 1060 });
      const fallback = narrator.greet(sim, 'merchant', 'hub_pell_first_death');
      expect(fallback.length).toBeGreaterThan(0);
      expect(fallback.map((l) => l.line).join(' ')).not.toMatch(/Rough extraction from the lower deck/i);
      expect(narrator.conversation()).toBeNull();

      // Exhaustion also survives save/load.
      const saved = narrator.save();
      expect(saved).not.toBeNull();
      const restored = createNarrator(compiledStoryJson, 7, saved);
      sim.world.set(Clock, { tick: 1120 });
      const restoredFallback = restored.greet(sim, 'merchant', 'hub_pell_first_death');
      expect(restoredFallback.length).toBeGreaterThan(0);
      expect(restoredFallback.map((l) => l.line).join(' ')).not.toMatch(
        /Rough extraction from the lower deck/i,
      );
      expect(restored.conversation()).toBeNull();
    } finally {
      destroySim(sim);
    }
  });

  test('falls back to greet_<station> if an Ink knot self-exhausts (0 lines, 0 choices)', () => {
    const miniInk = `
VAR scene = "hub"
VAR station = ""
VAR zone = ""
VAR depth = 0
VAR best_depth = 0
VAR sectors = 0
VAR deaths = 0
VAR kills = 0
VAR compliance = 0
VAR friction = 0
VAR tick = 0
VAR pick = 0
VAR ending = ""

=== function chapter_ready(n)
~ return false
=== function chapter_seen(n)
~ return false
=== function story_progress()
~ return 0

=== greet_merchant
Standard merchant greeting. #speaker:merchant #line:greet_merchant_001
-> DONE

=== one_shot_silent_after
{
- once_done == false:
    ~ once_done = true
    First visit only. #speaker:merchant #line:one_shot_001
}
-> DONE

VAR once_done = false
`;
    const compiled = compileStory({ 'collex.ink': miniInk });
    expect(compiled.errors).toEqual([]);
    const director = createStoryDirector(compiled.json, 7);

    const first = director.greet('merchant', baseCtx(), 'one_shot_silent_after');
    expect(first.map((l) => l.line)).toEqual(['First visit only.']);

    const second = director.greet('merchant', baseCtx({ tick: 1060 }), 'one_shot_silent_after');
    expect(second.map((l) => l.line)).toEqual(['Standard merchant greeting.']);
  });

  test('speakKnot dispatches valid reactive knots, prevents replay when exhausted, and allows repeatable barks', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      sim.world.set(Clock, { tick: 2000 });
      const narrator = createNarrator(compiledStoryJson, 7, null);

      expect(narrator.speakKnot(sim, 'missing_knot')).toEqual([]);
      expect(narrator.speakKnot(sim, '')).toEqual([]);

      const sealLines = narrator.speakKnot(sim, 'hub_outpost2_telemetry_seal');
      expect(sealLines.length).toBe(3);
      expect(sealLines.map((l) => l.line).join(' ')).toMatch(/Final Outpost-04 departure telemetry seal/i);
      expect(narrator.conversation()?.choices.length).toBe(3);

      // Cannot start another knot while a conversation is active.
      expect(narrator.speakKnot(sim, 'bark_wake')).toEqual([]);

      completeConversation(narrator, 1);
      expect(narrator.conversation()).toBeNull();

      // Exhausted reactive knot does not replay via speakKnot.
      expect(narrator.speakKnot(sim, 'hub_outpost2_telemetry_seal')).toEqual([]);

      // Repeatable bark knots can still be spoken multiple times.
      const bark1 = narrator.speakKnot(sim, 'bark_wake');
      const bark2 = narrator.speakKnot(sim, 'bark_wake');
      expect(bark1.length).toBeGreaterThan(0);
      expect(bark2.length).toBeGreaterThan(0);
    } finally {
      destroySim(sim);
    }
  });
});
