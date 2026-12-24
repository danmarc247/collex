import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Story } from 'inkjs';
import { describe, expect, test } from 'vitest';
import { compileStory, lintSources, OUT_FILE, readSources } from '../../../scripts/story-build.mjs';
import { createNarrator } from '../../../src/game/story/narrator';
import { createSim, destroySim } from '../../../src/sim/create';
import { POST_STORY_BEATS } from '../../../src/sim/npc/hubInteractionRouter';
import { Clock } from '../../../src/sim/world/traits';
import { json, seeded, walk } from './helpers';

const BANNED_POST_STORY_TERMS =
  /\b(greenroom|director|directorate|soundstage|movie|film|camera|gaffer|casting|actor|actress|script|rehearsal|audition|cinema|studio|slate|reel|cut|take|prop|dubbing|standin|understudy|magic|spell|mana|wizard|sorcery|arcane|dragon|goblin|elf|sword|fantasy)\b/i;

const POST_STORY_SPECS = [
  { npcId: 'merchant', knot: 'post_story_merchant', speaker: 'merchant', trustVar: 'trust_merchant' },
  { npcId: 'gaffer', knot: 'post_story_gaffer', speaker: 'solis', trustVar: 'trust_solis' },
  { npcId: 'supervisor', knot: 'post_story_supervisor', speaker: 'kroll', trustVar: 'trust_kroll' },
  { npcId: 'hub2_pell', knot: 'post_story_hub2_pell', speaker: 'merchant', trustVar: 'trust_merchant' },
  {
    npcId: 'hub2_marguerite',
    knot: 'post_story_hub2_marguerite',
    speaker: 'gaffer',
    trustVar: 'trust_gaffer',
  },
  {
    npcId: 'hub2_philippa',
    knot: 'post_story_hub2_philippa',
    speaker: 'supervisor',
    trustVar: 'trust_supervisor',
  },
] as const;

describe('post-story Ink knots (post-Sector V Finale Boss)', () => {
  test('story sources compile with zero lint problems, errors, or warnings and match public/story/collex.json', () => {
    const files = readSources();
    expect(lintSources(files)).toEqual([]);
    const compiled = compileStory(files);
    expect(compiled.errors).toEqual([]);
    expect(compiled.warnings).toEqual([]);
    const diskJson = readFileSync(resolve(OUT_FILE), 'utf8');
    expect(JSON.parse(diskJson)).toEqual(JSON.parse(json));
  });

  test('every post_story_* knot matches POST_STORY_BEATS and compiles into public/story/collex.json', () => {
    const diskJson = readFileSync(resolve(OUT_FILE), 'utf8');
    for (const spec of POST_STORY_SPECS) {
      const beat = POST_STORY_BEATS[spec.npcId];
      expect(beat, `POST_STORY_BEATS[${spec.npcId}] should exist`).toBeDefined();
      expect(beat?.inkKnot).toBe(spec.knot);
      expect(beat?.isPostStory).toBe(true);

      const story = seeded(new Story(diskJson));
      expect(() => story.ChoosePathString(spec.knot)).not.toThrow();

      const openingLines: string[] = [];
      while (story.canContinue) {
        const text = (story.Continue() ?? '').trim();
        if (text) openingLines.push(text);
        const tags = story.currentTags ?? [];
        expect(tags.some((t) => t.startsWith('line:'))).toBe(true);
        expect(tags.some((t) => t.startsWith('speaker:'))).toBe(true);
      }

      expect(openingLines.length).toBeGreaterThanOrEqual(1);
      expect(openingLines.length).toBeLessThanOrEqual(3);
      expect(story.currentChoices).toHaveLength(3);
      for (const choice of story.currentChoices) {
        expect((choice.tags ?? []).some((t) => t.startsWith('line:'))).toBe(true);
        expect(choice.text).not.toMatch(BANNED_POST_STORY_TERMS);
      }
    }
  });

  test('all 6 post_story_* knots walk cleanly across all 3 choices with zero banned terms', () => {
    for (const spec of POST_STORY_SPECS) {
      const result = walk(spec.knot, {});
      expect(result.badLines, `${spec.knot} badLines`).toEqual([]);
      expect(result.terminals, `${spec.knot} should have 3 choice terminals`).toHaveLength(3);

      for (const terminal of result.terminals) {
        expect(terminal.speakers).toContain(spec.speaker);
        const combined = terminal.texts.join(' ');
        expect(combined, `${spec.knot} should mention purely functional operations`).toMatch(/functional/i);
        expect(combined, `${spec.knot} should reference Sector V`).toMatch(/Sector V/i);
        for (const line of terminal.texts) {
          expect(line, `${spec.knot}: "${line}"`).not.toMatch(BANNED_POST_STORY_TERMS);
        }
      }
    }
  });

  test('all 6 post_story_* knots dispatch via narrator.speakKnot and exhaust cleanly without replay', () => {
    const diskJson = readFileSync(resolve(OUT_FILE), 'utf8');
    for (const spec of POST_STORY_SPECS) {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        sim.world.set(Clock, { tick: 2000 });
        const narrator = createNarrator(diskJson, 7, null);

        const lines = narrator.speakKnot(sim, spec.knot);
        expect(lines.length, `${spec.knot} should emit opening lines`).toBeGreaterThanOrEqual(1);
        expect(lines.length, `${spec.knot} should emit at most 3 opening lines`).toBeLessThanOrEqual(3);

        const conv = narrator.conversation();
        expect(conv, `${spec.knot} should open an interactive conversation`).not.toBeNull();
        expect(conv?.choices).toHaveLength(3);

        narrator.choose(conv?.choices[0]?.index ?? 0);
        const closing = narrator.conversation();
        expect(closing, `${spec.knot} should display reply lines before closing`).not.toBeNull();
        expect(closing?.choices).toEqual([]);
        expect(closing?.lines.length).toBeGreaterThan(0);

        // Dismiss the finished conversation.
        narrator.choose(0);
        expect(narrator.conversation()).toBeNull();

        // Exhausted post-story knot must not replay.
        expect(narrator.speakKnot(sim, spec.knot)).toEqual([]);
      } finally {
        destroySim(sim);
      }
    }
  });
});
