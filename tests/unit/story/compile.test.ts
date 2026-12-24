import { describe, expect, test } from 'vitest';
import { lineIds, lintSources, readSources } from '../../../scripts/story-build.mjs';
import { BARK_KNOTS, CHAPTERS, GREETING_STATIONS } from '../../../src/game/story/table';
import { ACT1_OPERATOR_BEATS } from '../../../src/sim/npc/hubInteractionRouter';
import { compiled, fresh, json, reused, walk } from './helpers';

const files = readSources();

describe('story compile', () => {
  test('Compile is clean: no errors and no warnings', () => {
    expect(compiled.errors).toEqual([]);
    expect(compiled.warnings).toEqual([]);
    expect(json.length).toBeGreaterThan(1000);
  });

  test('Every line and choice is tagged, and ids are unique', () => {
    expect(lintSources(files)).toEqual([]);
    const all = Object.values(files).flatMap((t) => lineIds(t));
    expect(all.length).toBeGreaterThan(1100);
    expect(new Set(all).size).toBe(all.length);
  });

  test('Tag vocabulary: five kinds of tag, and every line id is named after its knot', () => {
    const wrong: string[] = [];
    let knot = '';
    for (const [file, text] of Object.entries(files))
      for (const line of text.split('\n')) {
        knot = /^===+\s*(\w+)/.exec(line)?.[1] ?? knot;
        if (line.trim().startsWith('//')) continue;
        for (const [, tag, value] of line.matchAll(/#\s*([a-z_]+)(?::([^#\]]*))?/g)) {
          const v = (value ?? '').trim();
          const ok =
            // A later part of a chapter (chapter_16_sovereign_rises) keeps the chapter's numbering.
            (tag === 'line' && /_\d{3}$/.test(v) && `${knot}_`.startsWith(v.slice(0, -3))) ||
            (tag === 'mood' && /^(hush|hold|void)$/.test(v)) ||
            ((tag === 'speaker' || tag === 'card' || tag === 'sfx') && v !== '');
          if (!ok) wrong.push(`${file} ${knot}: #${tag}:${v}`);
        }
      }
    expect(wrong).toEqual([]);
  });

  test('Chapter table: told order, story index and title', () => {
    expect(CHAPTERS.map((c) => `${c.n}|${c.storyIndex}|${c.title}`)).toEqual([
      '1|5|Cycle Forty-One',
      '2|7|The Fourth Coffee',
      '3|8|Approved Uprising',
      '4|3|Residential Unit 4-K',
      '5|1|Umbrella Margins',
      '6|2|Candidate Screening',
      '7|9|The Correct Way to Fall Down',
      '8|10|Blueprints of a Bedroom',
      '9|4|Four Oh Four',
      '10|12|Inside the Line',
      '11|6|Returned to Inventory',
      '12|11|Retention',
      '13|13|Stage Marks',
      '14|14|The Pages Rewrite Themselves',
      '15|15|Twelve Clipboards',
      '16|16|Turn Off the Rain',
      '17|17|Renewed for Another Season',
    ]);
  });

  test('Kinds by chapter: take, broadcast, scene, talk, finale and epilogue', () => {
    const of = (kind: string) => CHAPTERS.filter((c) => c.kind === kind).map((c) => c.n);
    expect(of('take')).toEqual([1, 4, 9]);
    expect(of('broadcast')).toEqual([3, 5]);
    expect(of('scene')).toEqual([8, 10, 13]);
    expect(of('talk')).toEqual([2, 6, 7, 11, 12, 14, 15]);
    expect(of('finale')).toEqual([16]);
    expect(of('epilogue')).toEqual([17]);
  });

  test('Volume and file split: at least 2500 lines of ink in nine files', () => {
    const lines = Object.values(files).reduce(
      (n, t) => n + t.split('\n').filter((l) => l.trim() !== '').length,
      0,
    );
    expect(lines).toBeGreaterThanOrEqual(2500);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        'collex.ink',
        'globals.ink',
        'vendors.ink',
        'telescreens.ink',
        'takes.ink',
        'act1.ink',
        'act2.ink',
        'act3.ink',
        'act4.ink',
      ]),
    );
  });

  test('Story order is a permutation of 1..17 and matches the table', () => {
    const story = fresh();
    const order = CHAPTERS.map((c) => story.EvaluateFunction('story_index', [c.n]) as number);
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
    expect(order).toEqual(CHAPTERS.map((c) => c.storyIndex));
    expect(CHAPTERS.length).toBe(17);
  });

  test('every chapter knot, bark knot and greeting knot exists', () => {
    for (const def of CHAPTERS) expect(() => reused().ChoosePathString(def.knot)).not.toThrow();
    for (const knot of BARK_KNOTS) expect(() => reused().ChoosePathString(knot)).not.toThrow();
    for (const st of GREETING_STATIONS) expect(() => reused().ChoosePathString(`greet_${st}`)).not.toThrow();
  });
});

describe('story walks', () => {
  const configs: Record<string, Record<string, number | string | boolean>> = {
    base: {},
    trusting: {
      trust_merchant: 9,
      trust_gaffer: 9,
      trust_supervisor: 9,
      trust_dubbing: 9,
      trust_proptable: 9,
      knowledge: 95,
      has_pen: true,
    },
    hard: { trust_proptable: 8, friction: 60, deaths: 6, knowledge: 80 },
  };

  for (const def of CHAPTERS) {
    // One test per variable set: chapter 15 alone walks about 2,700 paths in the base set, with no repeated state to skip.
    test.each(Object.entries(configs))(
      `Every chapter path ends: chapter ${def.n} ${def.title} (%s)`,
      (_name, vars) => {
        const r = walk(def.knot, vars);
        expect(r.terminals.length).toBeGreaterThan(0);
        expect(r.badLines).toEqual([]);
      },
      15_000,
    );
  }

  test('every bark and greeting knot prints tagged lines and ends', () => {
    for (const knot of [...BARK_KNOTS, ...GREETING_STATIONS.map((s) => `greet_${s}`)]) {
      const acts: Record<string, number>[] = [
        {},
        { knowledge: 30 },
        { knowledge: 60 },
        { knowledge: 90, deaths: 4 },
      ];
      for (const act of acts) {
        const r = walk(knot, { ...act, pick: 10, tier: 5, streak: 6, depth: 3, ending: 'quiet' });
        expect(r.terminals.length, knot).toBeGreaterThan(0);
        expect(r.badLines, knot).toEqual([]);
      }
    }
  });

  test('the finale reaches the three refusals, and the renewal only after the Pale Sovereign', () => {
    const rich = walk('chapter_16', { ...configs.trusting, friction: 40, compliance: 30, trust_merchant: 9 });
    expect([...rich.endings].sort()).toEqual(['', 'audit', 'courtesy', 'quiet']);
    const obedient = walk('chapter_16', { friction: 0, compliance: 90 });
    expect([...obedient.endings]).toEqual(['']); // the Pale Sovereign is still to come
    expect([...walk('chapter_16_sovereign_down', {}).endings]).toEqual(['renewal']);
    const lowTrust = walk('chapter_16', { friction: 40 });
    expect([...lowTrust.endings].sort()).toEqual(['', 'quiet']);
  });

  test('fourteen trust and the pen offer all three refusals at the pivot', () => {
    const all = walk('chapter_16', {
      friction: 40,
      compliance: 30,
      trust_merchant: 7,
      trust_gaffer: 7,
      has_pen: true,
    });
    expect([...all.endings].sort()).toEqual(['', 'audit', 'courtesy', 'quiet']);
  });
  test('chapter 17 is reached from the finale and marks itself seen', () => {
    const story = fresh({ friction: 0 });
    story.ChoosePathString('chapter_16');
    let guard = 0;
    while (guard++ < 200) {
      while (story.canContinue) story.Continue();
      if (story.currentChoices.length === 0) break;
      story.ChooseChoiceIndex(0);
    }
    expect(story.state.VisitCountAtPathString('chapter_16_sovereign_down')).toBe(0);
    expect(story.EvaluateFunction('chapter_seen', [17])).toBe(false);
    expect(story.variablesState.$('ending')).toBe('');
    story.ChoosePathString('chapter_16_sovereign_down');
    while (story.canContinue) story.Continue();
    expect(story.EvaluateFunction('chapter_seen', [17])).toBe(true);
    expect(story.variablesState.$('ending')).toBe('renewal');
  });
});

test('all operator beats resolve in the compiled story', () => {
  expect(ACT1_OPERATOR_BEATS.length).toBeGreaterThan(0);
  for (const beat of ACT1_OPERATOR_BEATS) {
    const story = reused();
    story.ChoosePathString(beat.inkKnot);
    expect(story.canContinue, beat.id).toBe(true);
  }
});
test.each([0, 40])('raising the weapon at friction %i leaves the encounter unresolved', (friction) => {
  const story = fresh({ friction });
  story.ChoosePathString('chapter_16');
  let transcript = story.ContinueMaximally();
  const choice = story.currentChoices.find((c) => c.text.includes('Raise the pole-cannon'));
  if (!choice) throw new Error('no weapon choice');
  story.ChooseChoiceIndex(choice.index);
  transcript += story.ContinueMaximally();
  expect(transcript).toContain('All twelve operatives raise');
  expect(transcript).not.toMatch(/Sovereign/i);
  expect(story.state.VisitCountAtPathString('chapter_16_sovereign_down')).toBe(0);
  expect(story.variablesState.$('ending')).toBe('');
});
