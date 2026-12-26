import { describe, expect, test } from 'vitest';
import { readSources } from '../../../scripts/story-build.mjs';
import {
  createStoryDirector,
  type StoryContext,
  type StoryDirector,
  type StoryLine,
} from '../../../src/game/story';
import { CHAPTERS } from '../../../src/game/story/table';
import type { SceneId } from '../../../src/sim/world/actions';
import type { SimEvent } from '../../../src/sim/world/events';
import { fresh, json, STORY_SEEDS, walk } from './helpers';

const base: StoryContext = {
  scene: 'hub',
  depth: 0,
  tick: 1000,
  compliance: 10,
  friction: 0,
  deaths: 0,
  sectorsCleared: 0,
  kills: 0,
};
const ctx = (o: Partial<StoryContext> = {}): StoryContext => ({ ...base, ...o });
const make = (seed = 7): StoryDirector => createStoryDirector(json, seed);
const buy = (): SimEvent => ({ type: 'vendor', station: 'merchant', action: 'buy', item: null });
const level = (scene: SceneId): SimEvent => ({ type: 'level', scene, depth: 0 });
const cardOf = (lines: StoryLine[]): string | undefined => lines.find((l) => l.card)?.card;

function finish(dir: StoryDirector): void {
  let guard = 0;
  while (dir.conversation() && guard++ < 100) dir.choose(dir.conversation()?.choices[0]?.index ?? 0);
}

describe('spec: chapters and unlock rules', () => {
  test('Chapters are told out of order', () => {
    const order = CHAPTERS.map((c) => c.storyIndex);
    expect(order).not.toEqual([...order].sort((a, b) => a - b));
    expect(CHAPTERS[0]?.storyIndex).toBe(5);
    expect(CHAPTERS[4]?.storyIndex).toBe(1);
    expect(order.slice(-2)).toEqual([16, 17]);
  });

  test('Chapter 5 needs Sector III and knowledge twenty', () => {
    const d = make();
    const weak = { scene: 'stacks', zone: 'bloom_gallery', deaths: 2, friction: 20 } as const;
    expect(cardOf(d.due(ctx({ ...weak, tick: 1000 })))).toBe('CHAPTER ONE: CYCLE FORTY-ONE');
    // passive 2*2 + 20/4 = 9, plus 2 earned: know() = 11
    expect(d.due(ctx({ ...weak, tick: 3000 }))).toEqual([]);
    const strong = { scene: 'stacks', zone: 'bloom_gallery', deaths: 6, friction: 40 } as const;
    expect(cardOf(d.due(ctx({ ...strong, tick: 5000 })))).toBe('CHAPTER FIVE: UMBRELLA MARGINS');
  });

  test('The finale is told whatever happened on the way in', () => {
    const low = fresh({ zone: 'wet_room_finale', scene: 'stacks', knowledge: 60 });
    expect(low.EvaluateFunction('chapter_ready', [16])).toBe(false);
    low.ChoosePathString('chapter_15');
    low.Continue();
    // The gate has checked the knowledge. Part of it comes from friction, which may have sunk since.
    expect(low.EvaluateFunction('chapter_ready', [16])).toBe(true);
  });

  test('No finale outside the final map: neither on a preview floor nor in the last Zone of Sector IV', () => {
    for (const zone of ['', 'frost_monolith', 'wet_room_finale']) {
      const s = fresh({ zone, scene: 'stacks', knowledge: 90 });
      s.ChoosePathString('chapter_15');
      s.Continue();
      expect(s.EvaluateFunction('chapter_ready', [16]), zone).toBe(zone === 'wet_room_finale');
    }
  });

  test('Nothing else is told in the final map', () => {
    // Chapters 10 and 13 can still be untold. In the arena they would take the last conversation's place.
    const rich = { scene: 'stacks', compliance: 100, kills: 500, knowledge: 95, sectors: 5 };
    const before = fresh({ ...rich, zone: 'synaptic_cortex' });
    const arena = fresh({ ...rich, zone: 'wet_room_finale' });
    for (const n of [10, 13]) {
      expect(before.EvaluateFunction('chapter_ready', [n])).toBe(true);
      expect(arena.EvaluateFunction('chapter_ready', [n])).toBe(false);
    }
  });

  test('Chapter 7 needs deaths or friction at the Gaffer', () => {
    expect(cardOf(make().greet('gaffer', ctx({ deaths: 1, friction: 19 })))).toBeUndefined();
    expect(cardOf(make().greet('gaffer', ctx({ deaths: 2 })))).toBe(
      'CHAPTER SEVEN: THE CORRECT WAY TO FALL DOWN',
    );
    expect(cardOf(make().greet('gaffer', ctx({ friction: 20 })))).toBe(
      'CHAPTER SEVEN: THE CORRECT WAY TO FALL DOWN',
    );
  });

  test('Chapter 10 needs compliance 55 and 150 kills', () => {
    const d = make();
    const c = (tick: number, compliance: number, kills: number) =>
      ctx({ scene: 'foundry', zone: 'bloom_gallery', tick, compliance, kills });
    expect(cardOf(d.due(c(1000, 10, 40)))).toBe('CHAPTER ONE: CYCLE FORTY-ONE');
    expect(cardOf(d.due(c(3000, 10, 40)))).toBe('CHAPTER THREE: APPROVED UPRISING');
    expect(d.due(c(5000, 54, 150))).toEqual([]);
    expect(d.due(c(7000, 55, 149))).toEqual([]);
    expect(cardOf(d.due(c(9000, 55, 150)))).toBe('CHAPTER TEN: INSIDE THE LINE');
  });

  test('Talk chapters wait for their station', () => {
    const d = make();
    expect(d.due(ctx({ scene: 'hub', sectorsCleared: 5, deaths: 5, friction: 50 }))).toEqual([]);
    expect(cardOf(d.greet('merchant', ctx({ scene: 'hub', sectorsCleared: 5 })))).toBe(
      'CHAPTER TWO: THE FOURTH COFFEE',
    );
  });

  test('Chapter gap and once only', () => {
    const d = make();
    const c = (tick: number) => ctx({ scene: 'tenement', tick, kills: 40 });
    expect(cardOf(d.due(c(1000)))).toBe('CHAPTER ONE: CYCLE FORTY-ONE');
    expect(d.due(c(1100))).toEqual([]);
    expect(cardOf(d.due(c(2200)))).toBe('CHAPTER THREE: APPROVED UPRISING');
    expect(d.due(c(9000))).toEqual([]);
    expect(d.seenChapters()).toEqual([1, 3]);
  });
});

describe('spec: conversations', () => {
  const open = (): StoryDirector => {
    const d = make();
    d.greet('merchant', ctx({ sectorsCleared: 1 }));
    return d;
  };

  test('Choices advance the conversation', () => {
    const d = open();
    const first = d.conversation();
    expect(first?.choices).toHaveLength(3);
    d.choose(0);
    const next = d.conversation();
    expect(next?.lines.map((l) => l.line)).toContain('Three.');
    expect(next?.choices.length).toBeGreaterThan(0);
    d.choose(99);
    expect(d.conversation()).toEqual(next);
  });

  test('A finished conversation waits to be closed', () => {
    const d = open();
    let guard = 0;
    while ((d.conversation()?.choices.length ?? 0) > 0 && guard++ < 100)
      d.choose(d.conversation()?.choices[0]?.index ?? 0);
    const end = d.conversation();
    expect(end).not.toBeNull();
    expect(end?.choices).toEqual([]);
    expect(end?.lines.length).toBeGreaterThan(0);
    d.choose(0);
    expect(d.conversation()).toBeNull();
  });

  test('A stale closed conversation expires', () => {
    const d = open();
    let guard = 0;
    while ((d.conversation()?.choices.length ?? 0) > 0 && guard++ < 100)
      d.choose(d.conversation()?.choices[0]?.index ?? 0);
    expect(d.onEvents([], ctx({ tick: 1000 + 1799 }))).toEqual([]);
    expect(d.conversation()).not.toBeNull();
    d.onEvents([], ctx({ tick: 1000 + 1800 }));
    expect(d.conversation()).toBeNull();
  });
});

describe('spec: knowledge and trust', () => {
  test('Mirrors follow the context', () => {
    const d = make();
    d.onEvents([], ctx({ deaths: 5, friction: 40, sectorsCleared: 2 }));
    expect([d.variable('deaths'), d.variable('friction'), d.variable('sectors')]).toEqual([5, 40, 2]);
  });

  test('Passive knowledge is capped', () => {
    const s = fresh({ deaths: 20, friction: 100, knowledge: 90 });
    expect(s.EvaluateFunction('passive')).toBe(25);
    expect(s.EvaluateFunction('know')).toBe(100);
    const small = fresh({ deaths: 2, friction: 20 });
    expect(small.EvaluateFunction('passive')).toBe(9);
  });

  test('Knowledge is clamped', () => {
    const s = fresh({ knowledge: 95 });
    expect(s.EvaluateFunction('learn', [10])).toBe(100);
    expect(s.variablesState.$('knowledge')).toBe(100);
  });

  test('What counts as a trade', () => {
    type Vendor = Extract<SimEvent, { type: 'vendor' }>;
    const brick = { kind: 'prop' } as Vendor['item'];
    const actions = ['buy', 'sell', 'gamble', 'scrap', 'calibrate', 'reroll', 'socket', 'denied'] as const;
    const counted = (station: Vendor['station']) =>
      actions.filter((action) => {
        const d = make();
        d.onEvents([{ type: 'vendor', station, action, item: brick }], ctx());
        return d.variable(station === 'vending' ? 'vend_bricks' : `trades_${station}`) === 1;
      });
    for (const station of ['merchant', 'gaffer', 'supervisor'] as const)
      expect(counted(station), station).toEqual(['buy', 'sell']);
    expect(counted('proptable')).toEqual(['scrap', 'calibrate', 'socket']);
    expect(counted('dubbing')).toEqual(['reroll']);
    expect(counted('vending')).toEqual(['gamble']);
  });

  test('Commerce raises trust slowly', () => {
    const d = make();
    const seen: Record<number, number> = {};
    for (let n = 1; n <= 16; n++) {
      d.onEvents([buy()], ctx({ tick: 400 * n }));
      seen[n] = d.variable('trust_merchant') as number;
    }
    expect([seen[3], seen[4], seen[8], seen[12], seen[16]]).toEqual([3, 4, 5, 6, 6]);
  });

  test('Trust stays inside 0 to 10', () => {
    const s = fresh({ trust_gaffer: 10 });
    s.ChoosePathString('chapter_07');
    const step = (pick: number): void => {
      while (s.canContinue) s.Continue();
      s.ChooseChoiceIndex(pick);
    };
    step(2); // ask her to show the fall
    step(1); // refuse to fall: +2
    while (s.canContinue) s.Continue();
    expect(s.variablesState.$('trust_gaffer')).toBe(10);
    expect(s.EvaluateFunction('clamp', [-3, 0, 10])).toBe(0);
    expect(s.EvaluateFunction('clamp', [12, 0, 10])).toBe(10);
  });
});

describe('spec: greetings and barks', () => {
  test('Deaths change the merchant', () => {
    const c = (tick: number) => ctx({ deaths: 3, tick });
    const heardCount = STORY_SEEDS.some((seed) => {
      const d = make(seed);
      expect(cardOf(d.greet('merchant', c(1000)))).toBe('CHAPTER TWO: THE FOURTH COFFEE');
      finish(d);
      for (let i = 0; i < 60; i++) {
        if (d.greet('merchant', c(2000 + i)).some((l) => l.line.startsWith('You died 3 times.'))) return true;
      }
      return false;
    });
    expect(heardCount).toBe(true);
  });

  test("K-04's own lines are rare", () => {
    const d = make(77);
    const ticks: number[] = [];
    for (let i = 0; i < 100; i++) {
      const tick = 1000 + i * 400;
      for (const l of d.onEvents([level('hub')], ctx({ scene: 'hub', tick })))
        if (l.id.startsWith('bark_k04')) ticks.push(tick);
    }
    expect(ticks.length).toBeGreaterThanOrEqual(1);
    for (let i = 1; i < ticks.length; i++)
      expect((ticks[i] ?? 0) - (ticks[i - 1] ?? 0)).toBeGreaterThanOrEqual(3600);
  });
});

describe('spec: endings', () => {
  const rich = { friction: 40, compliance: 30 };

  test('Obedient player is renewed', () => {
    for (const friction of [0, 14]) {
      const r = walk('chapter_16', { friction, compliance: 90 });
      expect([...r.endings]).toEqual(['']);
      for (const t of walk('chapter_16_sovereign_down', { friction, compliance: 90 }).terminals)
        expect(t.texts.some((x) => x.startsWith('CHAPTER SEVENTEEN') || x.startsWith('Season Two'))).toBe(
          true,
        );
    }
    expect(fresh({ friction: 0 }).EvaluateFunction('refusal_open')).toBe(false);
    expect(fresh({ friction: 15 }).EvaluateFunction('refusal_open')).toBe(true);
  });

  test('Refusal endings gate on trust and the pen', () => {
    const at15 = (extra: Record<string, number | boolean>) =>
      [...walk('chapter_16', { friction: 15, ...extra }).endings].sort();
    expect(at15({})).toEqual(['', 'quiet']);
    expect(at15({ trust_merchant: 5 })).toEqual(['', 'quiet']); // total 13
    expect(at15({ trust_merchant: 6 })).toEqual(['', 'courtesy', 'quiet']); // total 14
    expect(at15({ trust_merchant: 6, has_pen: true })).toEqual(['', 'audit', 'courtesy', 'quiet']);
  });

  test('All refusals converge on the Collapse', () => {
    const r = walk('chapter_16', {
      ...rich,
      trust_merchant: 9,
      trust_gaffer: 9,
      trust_dubbing: 9,
      has_pen: true,
      has_umbrella: true,
      knowledge: 95,
    });
    const refusals = r.terminals.filter((t) => t.ending !== '');
    expect(new Set(refusals.map((t) => t.ending))).toEqual(new Set(['quiet', 'courtesy', 'audit']));
    for (const t of refusals) {
      expect(t.texts.at(-1)).toBe('>');
      expect(t.speakers.at(-1)).toBe('telescreen');
    }
    const d = make();
    expect(d.collapse()).toEqual([]);
  });

  test('Renewal has no Collapse', () => {
    const r = walk('chapter_16_sovereign_down', rich);
    const renewals = r.terminals.filter((t) => t.ending === 'renewal');
    expect(renewals.length).toBeGreaterThan(0);
    for (const t of renewals) {
      expect(t.texts.at(-1)).toBe('[RENEWED // SEASON TWO // AUDIENCE RETENTION: 99.7%]');
      expect(t.texts).not.toContain('>');
    }
  });
});

describe('spec: content rules', () => {
  test('No music and no URLs', () => {
    const text = Object.values(readSources()).join('\n').toLowerCase();
    for (const word of ['music', 'melody', 'http', 'song ', 'songs'])
      expect(text.includes(word), word).toBe(false);
  });
});

describe('spec: greetings by the roll and the last lines', () => {
  /** The line ids one greeting prints with these variables. */
  const greeting = (station: string, vars: Record<string, number | string>) => {
    const story = fresh({ scene: 'hub', depth: 2, ...vars });
    story.ChoosePathString(`greet_${station}`);
    const ids: number[] = [];
    while (story.canContinue) {
      story.Continue();
      for (const tag of story.currentTags ?? []) {
        const id = /^line:greet_\w+?_(\d{3})$/.exec(tag)?.[1];
        if (id) ids.push(Number(id));
      }
    }
    return ids[0] ?? -1;
  };
  const isOf = (from: number, to: number) => (id: number) => id >= from && id <= to;

  test('Conditional remarks: each remark is said exactly in its range of the roll', () => {
    const slip = isOf(2, 6);
    const restock = isOf(7, 10);
    const knows = { knowledge: 40 };
    expect(slip(greeting('merchant', { ...knows, pick: 34 }))).toBe(true);
    expect(slip(greeting('merchant', { ...knows, pick: 35 }))).toBe(false);
    expect(slip(greeting('merchant', { knowledge: 0, pick: 0 }))).toBe(false);
    expect(slip(greeting('merchant', { ...knows, pick: 0, depth: 0 }))).toBe(false);
    for (const [pick, said] of [
      [34, false],
      [35, true],
      [59, true],
      [60, false],
    ] as const)
      expect(restock(greeting('merchant', { deaths: 3, pick })), `${pick}`).toBe(said);
    expect(restock(greeting('merchant', { deaths: 2, pick: 40 }))).toBe(false);

    const audit = isOf(2, 4);
    expect(audit(greeting('supervisor', { friction: 50, pick: 39 }))).toBe(true);
    expect(audit(greeting('supervisor', { friction: 50, pick: 40 }))).toBe(false);
    expect(audit(greeting('supervisor', { friction: 49, pick: 0 }))).toBe(false);

    const bricks = isOf(2, 4);
    const deaths = isOf(5, 6);
    expect(bricks(greeting('vending', { vend_bricks: 2, pick: 0 }))).toBe(true);
    expect(bricks(greeting('vending', { vend_bricks: 1, pick: 0 }))).toBe(false);
    expect(deaths(greeting('vending', { deaths: 4, pick: 99 }))).toBe(true);
    expect(deaths(greeting('vending', { deaths: 3, pick: 99 }))).toBe(false);
  });

  test('Last lines vary: the refusal endings follow trust, the umbrella and knowledge', () => {
    const told = (ending: string, vars: Record<string, number | boolean>) => {
      const all = walk('chapter_16', { friction: 40, compliance: 30, ...vars }).terminals;
      const found = all.filter((t) => t.ending === ending);
      expect(found.length, ending).toBeGreaterThan(0);
      for (const t of found) {
        expect(t.texts.at(-1)).toBe('>');
        expect(t.texts.filter((x) => x === '>')).toHaveLength(1);
      }
      return found.map((t) => t.texts.join('\n')).join('\n');
    };
    const trust = (n: number) => ({
      trust_merchant: n,
      trust_gaffer: n,
      trust_supervisor: n,
      trust_dubbing: n,
      trust_proptable: 0,
      trust_solis: 0,
      trust_kroll: 0,
    });
    // total trust 20, 16 and 4
    expect(told('quiet', trust(5))).toContain('twelve people let go');
    expect(told('quiet', trust(4))).toContain('Some of the twelve');
    expect(told('quiet', trust(1))).toContain('Nobody stirs');

    const warm = told('courtesy', trust(6));
    const cool = told('courtesy', { ...trust(5), trust_proptable: 0 });
    for (const beat of [
      "Don't know what to say, K. Keep the change.",
      'tape in my left boot',
      'Goggles are off',
    ]) {
      expect(warm).toContain(beat);
      expect(cool).not.toContain(beat);
    }

    const pen = { has_pen: true };
    expect(told('audit', { ...pen, has_umbrella: true })).toContain("It's a roof. It's pipes, and a roof.");
    expect(told('audit', pen)).not.toContain("It's a roof. It's pipes, and a roof.");

    for (const [ending, line] of [
      ['quiet', 'do you remember it?'],
      ['audit', 'K scratched on the back of that card'],
    ] as const) {
      expect(told(ending, { ...pen, knowledge: 95 })).toContain(line);
      expect(told(ending, { ...pen, knowledge: 40 })).not.toContain(line);
    }
  });
});
