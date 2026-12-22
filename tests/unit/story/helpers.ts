import { Story } from 'inkjs/full';
import { compileStory } from '../../../scripts/story-build.mjs';

export const json = compileStory().json;

export type Vars = Record<string, number | string | boolean>;

/** Seeds for tests that ask whether a shuffled line can appear: one seed shows only one order. */
export const STORY_SEEDS = [1, 2, 3, 5, 8, 13, 21, 34] as const;

/** Ink takes its seed from the clock unless it gets one, and then shuffled lines differ from run to run. */
export function seeded(story: Story, seed: number = STORY_SEEDS[0]): Story {
  story.state.storySeed = seed;
  story.state.previousRandom = 0;
  return story;
}

export function fresh(vars: Vars = {}, seed?: number): Story {
  const s = seeded(new Story(json), seed);
  for (const [k, v] of Object.entries(vars)) s.variablesState.$(k, v);
  return s;
}

export interface Terminal {
  ending: string;
  texts: string[];
  speakers: string[];
}

export interface WalkResult {
  terminals: Terminal[];
  nodes: number;
  maxDepth: number;
  endings: Set<string>;
  badLines: string[];
}

/** Depth-first walk over every choice path of a knot, with a step cap. `seed` orders the shuffled lines. */
export function walk(knot: string, vars: Vars, cap = 60000, depthCap = 80, seed?: number): WalkResult {
  const story = fresh(vars, seed);
  story.ChoosePathString(knot);
  const res: WalkResult = { terminals: [], nodes: 0, maxDepth: 0, endings: new Set(), badLines: [] };
  const texts: string[] = [];
  const speakers: string[] = [];
  const visit = (depth: number): void => {
    res.nodes++;
    res.maxDepth = Math.max(res.maxDepth, depth);
    if (res.nodes > cap) throw new Error(`walk cap exceeded in ${knot}`);
    if (depth > depthCap) throw new Error(`path too deep in ${knot}`);
    const mark = texts.length;
    while (story.canContinue) {
      const text = (story.Continue() ?? '').trim();
      if (text === '') continue;
      const tags = story.currentTags ?? [];
      if (!tags.some((t) => t.startsWith('line:'))) res.badLines.push(text);
      texts.push(text);
      speakers.push(tags.find((t) => t.startsWith('speaker:'))?.slice(8) ?? 'stage');
    }
    const choices = story.currentChoices;
    if (choices.length === 0) {
      const ending = String(story.variablesState.$('ending'));
      res.endings.add(ending);
      res.terminals.push({ ending, texts: [...texts], speakers: [...speakers] });
    } else {
      for (const c of choices) {
        if (!(c.tags ?? []).some((t) => t.startsWith('line:'))) res.badLines.push(`choice: ${c.text}`);
      }
      const saved = story.state.ToJson();
      for (let i = 0; i < choices.length; i++) {
        story.ChooseChoiceIndex(i);
        visit(depth + 1);
        story.state.LoadJson(saved);
      }
    }
    texts.length = mark;
    speakers.length = mark;
  };
  visit(0);
  return res;
}
