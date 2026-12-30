/**
 * The stored story of a character who has heard everything before the last gate: chapters 1 to 14, and
 * knows enough for the finale. The gate of Outpost V still has its own two talks to give.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { InkList, Story } from 'inkjs';
import { createStoryDirector } from '../../../src/game/story';

const LAST_CHAPTER_BEFORE = 14;

/** What the game stores as `collex.story.v1`, with the chapters up to `last` told except `untold`. */
export function storyBeforeLastGate(
  knowledge = 90,
  untold: readonly number[] = [],
  last = LAST_CHAPTER_BEFORE,
): string {
  const json = readFileSync(resolve('public/story/collex.json'), 'utf8');
  const saved = JSON.parse(createStoryDirector(json, 7).save()) as { ink: string };
  const story = new Story(json);
  story.state.LoadJson(saved.ink);
  const seen = new InkList(story.variablesState.$('seen') as unknown as InkList);
  const all = new InkList('chapters', story);
  for (let n = 1; n <= last; n++) if (!untold.includes(n)) all.AddItem(`ch${String(n).padStart(2, '0')}`);
  story.variablesState.$('seen', seen.Union(all) as never);
  story.variablesState.$('knowledge', knowledge as never);
  return JSON.stringify({ ...saved, ink: story.state.ToJson() });
}
