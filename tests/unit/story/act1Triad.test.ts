import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { compileStory, lintSources, OUT_FILE, readSources } from '../../../scripts/story-build.mjs';
import { createNarrator } from '../../../src/game/story/narrator';
import { createSim, destroySim } from '../../../src/sim/create';
import { LESSONS } from '../../../src/sim/systems/hubLessons';
import { fresh, json, walk } from './helpers';

const FORBIDDEN_SPEC_TERMS = /\b(greenroom|director|soundstage|movie)\b/i;
const FORBIDDEN_NEW_KNOT_TERMS = /\b(greenroom|director|directorate|soundstage|movie|cut|take)\b/i;

function runChoice(knot: string, choiceIndex: number, vars: Record<string, number | boolean | string> = {}) {
  const story = fresh(vars);
  story.ChoosePathString(knot);
  const lines: { text: string; tags: string[] }[] = [];
  while (story.canContinue) {
    lines.push({ text: (story.Continue() ?? '').trim(), tags: [...(story.currentTags ?? [])] });
  }
  const choices = story.currentChoices.map((c) => c.text);
  story.ChooseChoiceIndex(choiceIndex);
  while (story.canContinue) {
    lines.push({ text: (story.Continue() ?? '').trim(), tags: [...(story.currentTags ?? [])] });
  }
  return { story, lines, choices };
}

describe('Story phase I Outpost-04 Hub triad in Ink', () => {
  test('each radio lesson gives one named operator one line and one reply', () => {
    const sim = createSim({ scene: 'hub', seed: 7 });
    try {
      const narrator = createNarrator(json, 7, null);
      for (const { station, knot } of LESSONS) {
        const lines = narrator.greet(sim, station, knot);
        expect(lines, knot).toHaveLength(1);
        expect(lines[0]?.line).toBe(runChoice(knot, 0).lines[0]?.text);
        expect(lines[0]?.speaker).toBe(
          station === 'gaffer' ? 'solis' : station === 'supervisor' ? 'kroll' : 'merchant',
        );
        expect(narrator.conversation()?.choices, knot).toHaveLength(1);
        narrator.choose(0);
        expect(narrator.conversation()).toBeNull();
      }
    } finally {
      destroySim(sim);
    }
  });
  test('compiles cleanly, passes lint, and matches public/story/collex.json', () => {
    const files = readSources();
    expect(lintSources(files)).toEqual([]);
    const compiled = compileStory(files);
    expect(compiled.errors).toEqual([]);
    expect(compiled.warnings).toEqual([]);
    expect(JSON.parse(readFileSync(OUT_FILE, 'utf8'))).toEqual(JSON.parse(json));
  });

  test('trust_solis and trust_kroll initialize to 0 and all new knots exist', () => {
    const story = fresh();
    expect(story.variablesState.$('trust_solis')).toBe(0);
    expect(story.variablesState.$('trust_kroll')).toBe(0);

    for (const knot of ['ch01_kroll_briefing', 'ch02b_solis_calibration', 'greet_solis', 'greet_kroll']) {
      expect(() => fresh().ChoosePathString(knot)).not.toThrow();
    }
  });

  test('ch01_kroll_briefing walks all 3 choices, updates trust_kroll, and emits pure hard sci-fi', () => {
    const r = walk('ch01_kroll_briefing', {});
    expect(r.badLines).toEqual([]);
    expect(r.terminals).toHaveLength(3);
    for (const terminal of r.terminals) {
      expect(terminal.speakers).toContain('kroll');
      for (const line of terminal.texts) {
        expect(line).not.toMatch(FORBIDDEN_NEW_KNOT_TERMS);
      }
    }

    const c0 = runChoice('ch01_kroll_briefing', 0, { trust_kroll: 3 });
    const c1 = runChoice('ch01_kroll_briefing', 1, { trust_kroll: 3 });
    const c2 = runChoice('ch01_kroll_briefing', 2, { trust_kroll: 3 });
    expect(c0.choices).toHaveLength(3);
    const briefing = c0.lines.map((line) => line.text).join(' ');
    expect(briefing).not.toMatch(/if you find him|if you hear one ring/i);
    expect(briefing).toContain('out of service');
    expect(c0.story.variablesState.$('trust_kroll')).toBe(5);
    expect(c1.story.variablesState.$('trust_kroll')).toBe(4);
    expect(c2.story.variablesState.$('trust_kroll')).toBe(2);
    for (const choiceText of c0.choices) {
      expect(choiceText).not.toMatch(FORBIDDEN_NEW_KNOT_TERMS);
    }
  });

  test('ch02b_solis_calibration inspects the 45-degree pauldron impact across all 3 choices', () => {
    const r = walk('ch02b_solis_calibration', {});
    expect(r.badLines).toEqual([]);
    expect(r.terminals).toHaveLength(3);
    for (const terminal of r.terminals) {
      expect(terminal.speakers).toContain('solis');
      const combined = terminal.texts.join(' ');
      expect(combined).toMatch(/forty-five degrees/i);
      expect(combined).toMatch(/punch-press/i);
      expect(combined).toMatch(/pauldron/i);
      for (const line of terminal.texts) {
        expect(line).not.toMatch(FORBIDDEN_NEW_KNOT_TERMS);
      }
    }

    const c0 = runChoice('ch02b_solis_calibration', 0, { trust_solis: 3 });
    const c1 = runChoice('ch02b_solis_calibration', 1, { trust_solis: 3 });
    const c2 = runChoice('ch02b_solis_calibration', 2, { trust_solis: 3 });
    expect(c0.choices).toHaveLength(3);
    expect(c0.story.variablesState.$('trust_solis')).toBe(5);
    expect(c1.story.variablesState.$('trust_solis')).toBe(4);
    expect(c2.story.variablesState.$('trust_solis')).toBe(2);
    for (const choiceText of c0.choices) {
      expect(choiceText).not.toMatch(FORBIDDEN_NEW_KNOT_TERMS);
    }
  });

  test('greet_solis and greet_kroll emit trust-banded and kband-gated tagged lines', () => {
    for (const [knot, trustVar, speaker] of [
      ['greet_solis', 'trust_solis', 'solis'],
      ['greet_kroll', 'trust_kroll', 'kroll'],
    ] as const) {
      const bandLines = new Map<number, Set<string>>();
      for (const trust of [0, 3, 6, 9]) {
        const set = new Set<string>();
        for (const knowledge of [0, 30, 60]) {
          for (const pick of [10, 80]) {
            const res = walk(knot, { [trustVar]: trust, knowledge, pick });
            expect(res.badLines, `${knot} trust=${trust} knowledge=${knowledge}`).toEqual([]);
            expect(res.terminals.length, `${knot} trust=${trust}`).toBeGreaterThan(0);
            for (const terminal of res.terminals) {
              expect(terminal.speakers).toContain(speaker);
              for (const line of terminal.texts) {
                expect(line).not.toMatch(FORBIDDEN_NEW_KNOT_TERMS);
                if (knowledge === 0) set.add(line);
              }
            }
          }
        }
        bandLines.set(trust, set);
      }

      // Grounded kband == 0 lines differ across cold (0), neutral (3), warm (6), and confidant (9).
      const cold = bandLines.get(0) ?? new Set<string>();
      const neutral = bandLines.get(3) ?? new Set<string>();
      const warm = bandLines.get(6) ?? new Set<string>();
      const confidant = bandLines.get(9) ?? new Set<string>();
      expect(cold.size).toBeGreaterThan(0);
      expect(neutral.size).toBeGreaterThan(0);
      expect(warm.size).toBeGreaterThan(0);
      expect(confidant.size).toBeGreaterThan(0);
      expect([...cold].filter((l) => neutral.has(l))).toEqual([]);
      expect([...neutral].filter((l) => warm.has(l))).toEqual([]);
      expect([...warm].filter((l) => confidant.has(l))).toEqual([]);
    }
  });

  test('all Story phase I chapters contain zero forbidden film-set terms', () => {
    for (const knot of ['chapter_01', 'chapter_02', 'chapter_03', 'chapter_04']) {
      const res = walk(knot, {});
      expect(res.badLines).toEqual([]);
      for (const terminal of res.terminals) {
        for (const line of terminal.texts) {
          expect(line, `${knot}: ${line}`).not.toMatch(FORBIDDEN_SPEC_TERMS);
        }
      }
    }
  });
});
