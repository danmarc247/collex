import { Story } from 'inkjs/full';
import { compileStory } from '../../../scripts/story-build.mjs';

export const json = compileStory().json;

export type Vars = Record<string, number | string | boolean>;

export function fresh(vars: Vars = {}): Story {
  const s = new Story(json);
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

/** Depth-first walk over every choice path of a knot, with a step cap. */
export function walk(knot: string, vars: Vars, cap = 60000, depthCap = 80): WalkResult {
  const story = fresh(vars);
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
