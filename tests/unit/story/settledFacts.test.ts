/**
 * Facts of the story that used to contradict each other and were settled on 30 December 2026.
 * LORE.md section 10.2 names the version that holds.
 */
import { describe, expect, test } from 'vitest';
import { readSources } from '../../../scripts/story-build.mjs';
import { fresh, type Vars } from './helpers';

const all = Object.values(readSources()).join('\n');

/** Every text the knot or stitch can say in 40 tries: its lines are shuffled. */
function heard(path: string, vars: Vars): string {
  const lines = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const story = fresh(vars);
    story.state.storySeed = i + 1;
    story.ChoosePathString(path);
    while (story.canContinue) lines.add(story.Continue()?.trim() ?? '');
  }
  return [...lines].join('\n');
}

describe('one version of each fact', () => {
  test('the umbrella ban has one number', () => {
    expect(all).not.toMatch(/Ordinance Q2/);
    expect(all.match(/Ordinance One Hundred Fourteen/g)?.length).toBeGreaterThanOrEqual(6);
  });

  test('K-03 came up in two crates and a bin, and nobody counts eleven', () => {
    expect(all).not.toMatch(/K-03 into eleven crates/);
    expect(heard('greet_collapse_proptable.collapse_odalys_slip', {})).toContain('two crates and a bin');
  });

  test.each([
    ['greet_collapse_proptable.collapse_odalys_slip'],
    ['hub3_odalys_post_story'],
    ['renewed_odalys'],
  ])('%s knows whether the rivet is in his pocket', (path) => {
    const say = (rivet_kept: boolean) => {
      const ending = path === 'renewed_odalys' ? 'renewal' : '';
      const first = heard(path, { rivet_kept, ending });
      if (path !== 'hub3_odalys_post_story') return first;
      const story = fresh({ rivet_kept, ending });
      story.ChoosePathString(path);
      while (story.canContinue) story.Continue();
      story.ChooseChoiceIndex(0);
      let text = '';
      while (story.canContinue) text += story.Continue();
      return text;
    };
    expect(say(false)).toMatch(/three hundred and thirteen/i);
    expect(say(false)).not.toMatch(/three hundred and twelve|one rivet short/i);
    expect(say(true)).toMatch(/three hundred and twelve|one rivet short/i);
  });

  test('having the shoulder set is what takes the rivet out', () => {
    const story = fresh({});
    story.ChoosePathString('hub5_odalys_web_clear');
    while (story.canContinue) story.Continue();
    expect(story.variablesState.$('rivet_kept')).toBe(false);
    story.ChooseChoiceIndex(story.currentChoices.findIndex((c) => /shoulder/.test(c.text)));
    while (story.canContinue) story.Continue();
    expect(story.variablesState.$('rivet_kept')).toBe(true);
  });

  test('only Outpost-04 calls itself Outpost-04 over the speakers', () => {
    expect(heard('bark_scene_hub.bark_scene_hub_1', { depth: 0 })).toContain('Outpost-04');
    expect(heard('bark_scene_hub.bark_scene_hub_1', { depth: 1 })).not.toContain('Outpost-04');
    for (const act of ['bark_scene_hub_2', 'bark_scene_hub_3'])
      expect(heard(`bark_scene_hub.${act}`, { depth: 3 })).not.toContain('Outpost-04');
    expect(heard('bark_player_death.bark_death_1', {})).not.toContain('Outpost-04');
  });
});
