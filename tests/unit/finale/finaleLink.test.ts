import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { finaleCommands, finaleConversation, refusalNoticeView } from '../../../src/game/finale/finaleLink';
import { REFUSAL_NOTICE } from '../../../src/game/finale/finaleText';
import { createNarrator } from '../../../src/game/story/narrator';
import { opensCore } from '../../../src/sim/systems/finaleHold';
import { enterFinale, finaleRuntime, finaleTellsEnd } from '../../../src/sim/systems/finaleRuntime';
import { FINALE } from '../../../src/sim/systems/finaleTuning';
import {
  getCampaignZoneEffectiveLevel,
  isFinaleBossDefeated,
  isPostFinaleFreeroam,
} from '../../../src/sim/systems/flowState';
import { Enemy, Health, Position, Run } from '../../../src/sim/world/traits';
import { actions, makeSim, must, run, runState } from '../sim/helpers';

const json = readFileSync('public/story/collex.json', 'utf8');

/** The finale with the real story, as the game loop runs both. */
function play(friction = 40, start = { chapterTold: false, sovereignRisen: false }) {
  const sim = makeSim({ scene: 'reference' });
  sim.god = true;
  const r = runState(sim);
  r.level = 30;
  r.friction = friction;
  sim.world.set(Run, r);
  enterFinale(sim, { freeRoam: false, ...start });
  const story = createNarrator(json, 7, null);
  const frame = (steps = 1, attack = false) => {
    for (let i = 0; i < steps; i++) {
      const log = run(sim, actions({ attack, commands: finaleCommands(sim, story) }), 1);
      story.update(
        sim,
        log.map(({ ev }) => ev),
      );
    }
  };
  const talk = () => finaleConversation(sim, story.conversation());
  return {
    sim,
    story,
    frame,
    talk,
    notice: () => refusalNoticeView(sim, story.conversation()),
    choose: (text: string) => {
      const c = must(story.conversation()).choices.find((ch) => ch.text.includes(text));
      story.choose(must(c).index);
    },
    finale: () => must(finaleRuntime(sim)).finale,
    awake: () => [...sim.world.query(Enemy)].filter((e) => must(e.get(Enemy)).awake).length,
  };
}

/** Up to the question of chapter 16. */
function toPivot(friction?: number) {
  const g = play(friction);
  g.story.speakKnot(g.sim, 'chapter_16');
  g.frame(303);
  return g;
}

describe('the finale hears the story', () => {
  test('the question opens the pivot, and nobody moves until it is answered', () => {
    const g = toPivot();
    expect(g.finale().phase).toBe('pivot');
    g.frame(600);
    expect(g.finale().phase).toBe('pivot');
    expect(g.awake()).toBe(0);
  });

  test('Tern waits for the player, and then nothing overtakes the conversation', () => {
    const g = play();
    g.story.speakKnot(g.sim, 'chapter_15');
    for (let i = 0; i < 80 && g.story.conversation(); i++) {
      g.story.choose(g.story.conversation()?.choices.at(-1)?.index ?? 0);
    }
    g.frame(299);
    expect(g.finale().phase).toBe('approach');
    expect(g.talk()).toBeNull();
    // Several steps can run before the story is asked again, as on a slow computer.
    const events = run(g.sim, actions({ commands: finaleCommands(g.sim, g.story) }), 1).map(({ ev }) => ev);
    for (let i = 0; i < 4; i++) run(g.sim, actions({ commands: finaleCommands(g.sim, g.story) }), 1);
    expect(g.finale().phase).toBe('address');
    g.story.update(g.sim, events);
    g.frame(2);
    expect(g.finale().phase).toBe('pivot');
    expect(g.talk()?.choices.map((c) => c.note)).toEqual([undefined, REFUSAL_NOTICE]);
  });

  test('a talk still open from the gate does not take the place of the last conversation', () => {
    const g = play();
    g.story.speakKnot(g.sim, 'chapter_15');
    for (let i = 0; i < 80 && must(g.story.conversation()).choices.length > 0; i++) {
      const { choices } = must(g.story.conversation());
      g.story.choose(must(choices.at(-1)).index);
    }
    g.frame(303);
    expect(g.finale().phase).toBe('address');
    g.story.choose(0);
    g.frame(3);
    expect(g.story.finaleFacts().chapter16Told).toBe(true);
    expect(g.finale().phase).toBe('pivot');
  });

  test('raising the weapon wakes the twelve once the last line is closed', () => {
    const g = toPivot();
    g.choose('Raise');
    g.frame(30);
    expect(g.awake()).toBe(0);
    g.story.choose(0);
    g.frame(2);
    expect(g.finale().phase).toBe('ensemble');
    expect(g.awake()).toBe(12);
  });

  test('refusing at the pivot leads through the last words to the chosen ending', () => {
    const g = toPivot();
    g.choose('Do not swing');
    g.frame(2);
    expect(g.finale()).toMatchObject({ phase: 'silence', silenceFrom: 'pivot' });
    g.choose('only a roof');
    g.frame(30);
    // The closing text stays until the player closes it.
    expect(g.talk()?.lines.length).toBeGreaterThan(4);
    expect(g.finale()).toMatchObject({ phase: 'ending', ending: 'quiet', defeated: false });
  });

  test('standing still in the fight ends in the last words as well', () => {
    const g = play(40, { chapterTold: true, sovereignRisen: false });
    g.frame(480 + 480 + 2);
    expect(g.talk()?.choices.length).toBeGreaterThan(0);
    g.choose('only a roof');
    g.frame(2);
    expect(g.finale().ending).toBe('quiet');
  });

  test('a character whose story has no chapter 16 to tell gets the fight, not a silent room', () => {
    const g = play();
    g.frame(310);
    expect(g.finale().phase).toBe('ensemble');
  });
});

describe('the long scenes of the Pale Sovereign', () => {
  /** A fight in which the twelve are already down. */
  function toEntrance() {
    const g = play(40, { chapterTold: true, sovereignRisen: false });
    g.frame(1);
    for (const e of must(finaleRuntime(g.sim)).operatives) e.destroy();
    g.frame(2);
    return g;
  }
  const boss = (g: ReturnType<typeof play>) => must(must(finaleRuntime(g.sim)).boss);

  test('Entrance in peace: the Pale Sovereign waits until its talk is closed, however long that takes', () => {
    const g = toEntrance();
    expect(g.talk()?.lines.length).toBeGreaterThan(10);
    const at = { ...must(boss(g).get(Position)) };
    const { step } = g.finale();
    g.frame(1200);
    expect(boss(g).get(Position)).toEqual(at);
    expect(g.finale()).toMatchObject({ phase: 'sovereign', step });
    g.story.choose(0);
    g.frame(120);
    expect(g.talk()).toBeNull();
    expect(boss(g).get(Position)).not.toEqual(at);
  });

  test('Reading is not standing still: no remark about it follows a long talk', () => {
    const g = toEntrance();
    const { still } = g.finale();
    g.frame(FINALE.silenceAfterSteps * 2);
    expect(g.finale().still).toBe(still);
    g.story.choose(0);
    g.frame(1);
    // The count goes on from where it was, so the first remark is as far away as it was before the talk.
    expect(g.finale().still).toBeLessThanOrEqual(still + 2);
    expect(g.finale().still).toBeLessThan(FINALE.stillLineSteps[0] as number);
    expect(g.finale().phase).toBe('sovereign');
  });

  test('Ending in full: the closing lines wait to be closed, and only then the victory is announced', () => {
    const g = toEntrance();
    g.story.choose(0);
    g.frame(2);
    boss(g).set(Health, { ...must(boss(g).get(Health)), hp: 1 });
    opensCore(g.sim.world, boss(g));
    g.frame(302);
    if (g.finale().phase !== 'ending') g.frame(2, true);
    expect(g.finale()).toMatchObject({ phase: 'ending', ending: 'renewal' });
    g.frame(2);
    expect(g.talk()?.lines.at(-1)?.line).toMatch(/RENEWED/);
    expect(finaleTellsEnd(g.sim)).toBe(true);
    g.story.choose(0);
    g.frame(2);
    expect(finaleTellsEnd(g.sim)).toBe(false);
  });
});

describe('every ending unlocks free roam', () => {
  test('Refusal is not a boss kill, but the campaign is over and all enemies are level 30', () => {
    const g = toPivot();
    const before = getCampaignZoneEffectiveLevel(g.sim, 7);
    g.choose('Do not swing');
    g.frame(2);
    g.choose('only a roof');
    g.frame(2);
    expect(before).toBe(7);
    expect(getCampaignZoneEffectiveLevel(g.sim, 7)).toBe(30);
    expect(isFinaleBossDefeated(g.sim)).toBe(false);
  });

  test('a loaded character that refused is in free roam from the first step', () => {
    const sim = makeSim({ scene: 'hub', depth: 4 });
    const story = { ending: () => 'audit', conversation: () => null };
    run(sim, actions({ commands: finaleCommands(sim, story) }), 1);
    expect(isPostFinaleFreeroam(sim)).toBe(true);
    expect(isFinaleBossDefeated(sim)).toBe(false);
    // Said once, not with every step.
    expect(finaleCommands(sim, story)).toEqual([]);
  });

  test('no ending, no free roam', () => {
    const sim = makeSim({ scene: 'hub', depth: 4 });
    expect(finaleCommands(sim, { ending: () => '', conversation: () => null })).toEqual([]);
  });
});

describe('the cost of refusing is unmistakable', () => {
  test('Told at the pivot', () => {
    const choices = must(toPivot().talk()).choices;
    expect(choices.map((c) => c.note)).toEqual([undefined, REFUSAL_NOTICE]);
    expect(choices[1]?.text).toContain('Do not swing');
  });

  test('no refusal, no notice: only one answer below friction 15', () => {
    expect(must(toPivot(14).talk()).choices.map((c) => c.note)).toEqual([undefined]);
  });

  test('its questions cannot be closed unanswered', () => {
    expect(toPivot().talk()?.mustAnswer).toBe(true);
  });

  test('Standing still by accident', () => {
    const g = play(40, { chapterTold: true, sovereignRisen: true });
    g.story.choose(0);
    g.frame(179);
    expect(g.notice()).toBeNull();
    g.frame(1);
    expect(g.notice()).toEqual({ text: REFUSAL_NOTICE, hint: '5 s left. Attack to keep fighting' });
    g.frame(60);
    expect(g.notice()?.hint).toBe('4 s left. Attack to keep fighting');
    g.frame(1, true);
    expect(g.notice()).toBeNull();
  });

  test('Last words', () => {
    const g = play(40, { chapterTold: true, sovereignRisen: false });
    g.frame(480 + 300);
    expect(g.notice()?.hint).toBe('Attack to keep fighting');
    g.frame(182);
    expect(g.talk()?.note).toBe(REFUSAL_NOTICE);
    expect(g.notice()).toBeNull();
  });

  test('No notice when refusal is not possible', () => {
    const g = play(14, { chapterTold: true, sovereignRisen: true });
    for (let i = 0; i < 20; i++) {
      g.frame(100);
      expect(g.notice()).toBeNull();
    }
  });
});
