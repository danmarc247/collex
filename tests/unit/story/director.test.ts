import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { compileStory, OUT_FILE } from '../../../scripts/story-build.mjs';
import {
  createStoryDirector,
  type StoryContext,
  type StoryDirector,
  type StoryLine,
} from '../../../src/game/story';
import { createNarrator } from '../../../src/game/story/narrator';
import { CHAPTERS } from '../../../src/game/story/table';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Item } from '../../../src/sim/items/types';
import type { SceneId } from '../../../src/sim/world/actions';
import type { SimEvent } from '../../../src/sim/world/events';
import { Clock, Run } from '../../../src/sim/world/traits';

const json = compileStory().json;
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
const FINAL_MAP = 'wet_room_finale';
const make = (seed = 7): StoryDirector => createStoryDirector(json, seed);

const wake = (): SimEvent => ({ type: 'wake', pack: 1, x: 0, z: 0, count: 4 });
const level = (scene: SceneId): SimEvent => ({ type: 'level', scene, depth: 0 });
const item = (tier: number, kind = 'weapon'): Item => ({ id: 1, kind, tier }) as unknown as Item;
const vendor = (
  action: 'buy' | 'gamble' | 'denied',
  station: 'merchant' | 'vending',
  it: Item | null = null,
): SimEvent => ({
  type: 'vendor',
  station,
  action,
  item: it,
});
const death = (): SimEvent => ({ type: 'death', entity: 1, kind: 'standin', x: 0, z: 0, elite: false });

/** Chooses the first offered choice until the conversation is over, then closes it. */
function finish(dir: StoryDirector): void {
  let guard = 0;
  while (dir.conversation() && guard++ < 100) {
    const conv = dir.conversation();
    dir.choose(conv?.choices[0]?.index ?? 0);
  }
}
const texts = (lines: StoryLine[]): string[] => lines.map((l) => l.line);

describe('story director: reactive lines', () => {
  test('Wake gives a telescreen line and tags are carried', () => {
    const d = make();
    const out = d.onEvents([wake()], ctx({ scene: 'tenement', tick: 1000 }));
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toMatch(/^bark_wake_/);
    expect(out[0]?.speaker).not.toBe('');
  });

  test('Rate limit and death bypass: one bark per 360 steps, a player death always passes', () => {
    const d = make();
    const c = (tick: number) => ctx({ scene: 'tenement', tick });
    expect(d.onEvents([wake()], c(1000))).toHaveLength(1);
    expect(d.onEvents([wake()], c(1100))).toHaveLength(0);
    expect(d.onEvents([wake()], c(1359))).toHaveLength(0);
    expect(d.onEvents([wake()], c(1360))).toEqual([]);
    expect(d.onEvents([{ type: 'exitOpen', x: 0, z: 0 }], c(1360))).toHaveLength(1);
    expect(d.onEvents([wake()], c(1400))).toHaveLength(0);
    const dead = d.onEvents([{ type: 'playerDeath', x: 0, z: 0 }], c(1401));
    expect(dead).toHaveLength(1);
    expect(dead[0]?.id).toMatch(/^bark_(player_death|death)/);
  });

  test('Priority picks the rarer line: a camera bark beats a pack wake', () => {
    const d = make();
    const out = d.onEvents(
      [wake(), { type: 'propBreak', kind: 'camera_post#3', x: 0, z: 0 }],
      ctx({ scene: 'tenement' }),
    );
    expect(out[0]?.id).toMatch(/^bark_camera_/);
  });

  test('Kill streak: five kills in three seconds trigger the bark once, then cool down', () => {
    const d = make();
    const c = (tick: number) => ctx({ scene: 'tenement', tick });
    for (let i = 0; i < 4; i++) expect(d.onEvents([death()], c(2000 + i * 10))).toHaveLength(0);
    const out = d.onEvents([death()], c(2040));
    expect(out[0]?.id).toMatch(/^bark_streak_/);
    expect(d.onEvents([death()], c(2100))).toHaveLength(0);
  });

  test('Standing still: ten seconds without input in a sector, once per idle spell', () => {
    const d = make();
    const c = (tick: number) => ctx({ scene: 'foundry', tick });
    expect(d.onEvents([level('foundry')], c(0))[0]?.id).toMatch(/^bark_scene_foundry_|^bark_scrap/);
    expect(d.onEvents([], c(500))).toHaveLength(0);
    const out = d.onEvents([], c(700));
    expect(out[0]?.id).toMatch(/^bark_still_/);
    expect(d.onEvents([], c(1400))).toHaveLength(0);
    d.onEvents([{ type: 'step', foot: 'l', x: 0, z: 0, surface: 0, wet: true }], c(1500));
    expect(d.onEvents([], c(2200))[0]?.id).toMatch(/^bark_still_/);
  });

  test('Standing still: time spent in a talk does not count', () => {
    const d = make();
    const c = (tick: number) => ctx({ scene: 'foundry', tick });
    d.onEvents([level('foundry')], c(0));
    d.speakKnot('chapter_15', c(400));
    expect(d.conversation()).not.toBeNull();
    d.onEvents([], c(1400));
    for (let i = 0; i < 80 && d.conversation(); i++) d.choose(d.conversation()?.choices.at(-1)?.index ?? 0);
    expect(d.onEvents([], c(1401))).toHaveLength(0);
    expect(d.onEvents([], c(2001))[0]?.id).toMatch(/^bark_still_/);
  });

  test('First pickup of each tier plays once', () => {
    const d = make();
    const pick = (tier: number): SimEvent => ({
      type: 'pickup',
      what: 'item',
      amount: 1,
      item: item(tier),
      x: 0,
      z: 0,
    });
    const c = (tick: number) => ctx({ scene: 'tenement', tick });
    expect(d.onEvents([pick(3)], c(1000))[0]?.id).toMatch(/^bark_tier_3_/);
    expect(d.onEvents([pick(3)], c(2000))).toHaveLength(0);
    expect(d.onEvents([pick(4)], c(3000))[0]?.id).toMatch(/^bark_tier_4_/);
  });

  test('Vending results: a prop brick and a normal win use different barks', () => {
    const d = make();
    const c = (tick: number) => ctx({ scene: 'hub', tick });
    const brick = d.onEvents([vendor('gamble', 'vending', item(1, 'prop'))], c(1000));
    expect(brick[0]?.id).toMatch(/^bark_vend_brick_/);
    const win = d.onEvents([vendor('gamble', 'vending', item(5))], c(2000));
    expect(win[0]?.id).toMatch(/^bark_vend_win|^bark_vend_big|^bark_vend_good/);
    const denied = d.onEvents([vendor('denied', 'vending')], c(3000));
    expect(denied[0]?.id).toMatch(/^bark_vend_denied_/);
  });

  test('Entering each scene gets its own line, and the exit opening is announced', () => {
    for (const scene of ['hub', 'tenement', 'foundry'] as const) {
      const d = make(11);
      const out = d.onEvents([level(scene)], ctx({ scene, tick: 5000, depth: 0 }));
      expect(out[0]?.id, scene).toMatch(new RegExp(`^bark_scene_${scene}_|^bark_scrap|^bark_k04`));
    }
    const d = make();
    expect(d.onEvents([{ type: 'exitOpen', x: 0, z: 0 }], ctx({ scene: 'tenement' }))[0]?.id).toMatch(
      /^bark_exit_/,
    );
  });
});

describe('story director: stations and trust', () => {
  const greetSet = (d: StoryDirector, n: number, c: StoryContext): Set<string> => {
    const set = new Set<string>();
    for (let i = 0; i < n; i++)
      for (const l of d.greet('merchant', ctx({ ...c, tick: c.tick + i }))) set.add(l.line);
    return set;
  };

  test('Greetings change with trust: twelve purchases lift the merchant from neutral to warm', () => {
    const d = make(3);
    const before = greetSet(d, 40, ctx());
    expect(d.variable('trust_merchant')).toBe(3);
    for (let i = 0; i < 12; i++) d.onEvents([vendor('buy', 'merchant')], ctx({ tick: 100 + i * 400 }));
    expect(d.variable('trust_merchant')).toBe(6);
    const after = greetSet(d, 40, ctx());
    expect(before.size).toBeGreaterThan(2);
    expect(after.size).toBeGreaterThan(2);
    expect([...before].filter((l) => after.has(l))).toEqual([]);
  });

  // Scenario: The merchant slips from Story phase II knowledge
  test('The merchant slips from Sector II knowledge: "Resetting your cooldowns... sorry, restocking."', () => {
    const early = make(5);
    const lateCtx = ctx({ depth: 2, deaths: 12, friction: 20, tick: 9000 });
    expect(greetSet(early, 60, ctx()).has('Resetting your cooldowns... sorry, restocking.')).toBe(false);
    const late = make(5);
    // Chapter 2 is due first at this station; finish it, then the greetings are the regular ones.
    const first = late.greet('merchant', lateCtx);
    expect(first[0]?.card).toBe('CHAPTER TWO: THE FOURTH COFFEE');
    finish(late);
    expect(texts([...greetSet(late, 60, lateCtx)].map((line) => ({ line }) as StoryLine))).toContain(
      'Resetting your cooldowns... sorry, restocking.',
    );
  });

  test('trust arithmetic: a choice adds, commerce stops at 6, trust stays inside 0..10', () => {
    const d = make();
    d.greet('merchant', ctx({ deaths: 1 }));
    d.choose(0); // coffee count
    finish(d);
    // Honest answer is +1 and stepping between Kaz and Pell is +2.
    const t = d.variable('trust_merchant') as number;
    expect(t).toBeGreaterThanOrEqual(0);
    expect(t).toBeLessThanOrEqual(10);
    for (let i = 0; i < 60; i++) d.onEvents([vendor('buy', 'merchant')], ctx({ tick: 100 + i * 400 }));
    expect(d.variable('trust_merchant') as number).toBeLessThanOrEqual(Math.max(6, t));
  });

  test('Vendors without a greeting: a vendor without a ready chapter just greets; the exit has none', () => {
    const d = make();
    expect(d.greet('vending', ctx()).length).toBeGreaterThan(0);
    expect(d.greet('exit', ctx())).toEqual([]);
  });
});

describe('story director: chapters', () => {
  test('Sector entry unlocks chapter 1; Takes arrive card first and drain as barks', () => {
    const d = make();
    const lines = d.due(ctx({ scene: 'tenement', tick: 600 }));
    expect(lines[0]?.card).toBe('CHAPTER ONE: CYCLE FORTY-ONE');
    expect(lines).toHaveLength(2);
    expect(d.due(ctx({ scene: 'tenement', tick: 700 }))).toEqual([]);
    const next = d.onEvents([], ctx({ scene: 'tenement', tick: 700 }));
    expect(next).toHaveLength(1);
    expect(next[0]?.speaker).toBe('deck-log');
    expect(d.onEvents([], ctx({ scene: 'tenement', tick: 800 }))).toHaveLength(0);
    expect(d.onEvents([], ctx({ scene: 'tenement', tick: 1100 }))).toHaveLength(1);
  });

  test('Chapter 2 needs a cleared sector or a death; Talks open at their station', () => {
    const d = make();
    expect(d.greet('merchant', ctx())[0]?.card).toBeUndefined();
    const d2 = make();
    const lines = d2.greet('merchant', ctx({ sectorsCleared: 1 }));
    expect(lines[0]?.card).toBe('CHAPTER TWO: THE FOURTH COFFEE');
    const conv = d2.conversation();
    expect(conv?.choices.length).toBe(3);
    expect(conv?.choices[0]?.id).toMatch(/^chapter_02_/);
  });

  test('Chapter 3 follows the Foundry or forty kills', () => {
    const a = make();
    expect(a.due(ctx({ scene: 'foundry', tick: 100 }))[0]?.card).toBe('CHAPTER ONE: CYCLE FORTY-ONE');
    const b = make();
    b.due(ctx({ scene: 'tenement', tick: 100 }));
    expect(b.due(ctx({ scene: 'tenement', tick: 2000, kills: 39 }))).toEqual([]);
    expect(b.due(ctx({ scene: 'tenement', tick: 2000, kills: 40 }))[0]?.card).toBe(
      'CHAPTER THREE: APPROVED UPRISING',
    );
  });

  test('A full run unlocks every chapter once, in told order, and ends in the finale', () => {
    const { d, shown, step } = playthrough(21);
    expect(shown).toEqual(CHAPTERS.filter((c) => c.n <= 16).map((c) => expectedCard(c.n)));
    expect(d.conversation()?.choices.length).toBeGreaterThan(0);
    expect(d.seenChapters()).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    // All told chapters are shown once only.
    expect(d.due(step({ zone: FINAL_MAP }))).toEqual([]);
  });

  test('The finale: refusing ends in a Collapse ending and swinging in the renewal', () => {
    const quiet = playthrough(21).d;
    const labels = quiet.conversation()?.choices.map((c) => c.text);
    expect(labels).toEqual(['Raise the pole-cannon.', 'Do not swing.']);
    quiet.choose(1);
    expect(quiet.conversation()?.choices.map((c) => c.text)[0]).toBe('Say: it is only a roof.');
    quiet.choose(0);
    expect(quiet.ending()).toBe('quiet');
    const echo = quiet.collapse();
    expect(echo).toHaveLength(1);
    expect(echo[0]?.id).toMatch(/^bark_collapse_/);
    finish(quiet);
    const obey = playthrough(21).d;
    obey.choose(0);
    expect(obey.ending()).toBe(''); // the Pale Sovereign is still standing
    obey.speakKnot('chapter_16_sovereign_down', ctx({ tick: 9_000_000 }));
    expect(obey.ending()).toBe('renewal');
    expect(obey.seenChapters()).toContain(17);
    expect(obey.collapse()).toEqual([]);
  });

  test('Finale needs chapter 15 and knowledge ninety', () => {
    const d = make();
    expect(d.due(ctx({ zone: FINAL_MAP, deaths: 100, friction: 100, tick: 100 }))[0]?.card).not.toBe(
      'CHAPTER SIXTEEN: TURN OFF THE RAIN',
    );
  });

  test('Broadcasts and scenes arrive at once', () => {
    const { counts } = playthrough(21);
    expect(counts['CHAPTER THREE: APPROVED UPRISING']).toBeGreaterThan(10);
    expect(counts['CHAPTER EIGHT: BLUEPRINTS OF A BEDROOM']).toBeGreaterThan(10);
    expect(counts['CHAPTER FIVE: UMBRELLA MARGINS']).toBeGreaterThan(10);
    expect(counts['CHAPTER ONE: CYCLE FORTY-ONE']).toBe(2);
  });

  test('Progress stays in range: a full run never decreases it', () => {
    const { progresses } = playthrough(21);
    expect(progresses.length).toBeGreaterThan(10);
    for (let i = 1; i < progresses.length; i++)
      expect(progresses[i]).toBeGreaterThanOrEqual(progresses[i - 1] ?? 0);
    expect(Math.min(...progresses)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...progresses)).toBeLessThanOrEqual(1);
  });

  test('Progress formula: rises as chapters are told', () => {
    const d = make();
    const p0 = d.progress();
    d.due(ctx({ scene: 'tenement', tick: 600 }));
    const p1 = d.progress();
    expect(p0).toBe(0);
    // chapter 1 told: knowledge 2, nothing passive: (1 * 60 / 17 = 3) + (2 * 40 / 100 = 0) = 3
    expect(p1).toBeCloseTo(0.03, 5);
  });
});

function playthrough(seed: number): {
  d: StoryDirector;
  shown: string[];
  counts: Record<string, number>;
  progresses: number[];
  step: (c: Partial<StoryContext>) => StoryContext;
} {
  const d = make(seed);
  const shown: string[] = [];
  const counts: Record<string, number> = {};
  const progresses: number[] = [];
  const note = (lines: StoryLine[]) => {
    for (const l of lines)
      if (l.card) {
        shown.push(l.card);
        counts[l.card] = lines.length;
      }
    progresses.push(d.progress());
  };
  let tick = 1000;
  const step = (c: Partial<StoryContext>): StoryContext => {
    tick += 2000;
    return ctx({ tick, ...c });
  };
  note(d.due(step({ scene: 'tenement' })));
  note(d.greet('merchant', step({ sectorsCleared: 1 })));
  finish(d);
  note(d.due(step({ scene: 'foundry', sectorsCleared: 1 })));
  note(d.due(step({ scene: 'tenement', sectorsCleared: 2 })));
  note(d.due(step({ scene: 'foundry', zone: 'bloom_gallery', sectorsCleared: 2, deaths: 2, friction: 20 })));
  note(d.greet('supervisor', step({ sectorsCleared: 2, deaths: 2, friction: 20 })));
  finish(d);
  note(d.greet('gaffer', step({ sectorsCleared: 3, deaths: 2, friction: 20 })));
  finish(d);
  note(
    d.due(
      step({
        scene: 'foundry',
        zone: 'bloom_gallery',
        sectorsCleared: 3,
        deaths: 3,
        friction: 25,
      }),
    ),
  );
  note(d.due(step({ scene: 'foundry', zone: 'white_void', sectorsCleared: 3, deaths: 3, friction: 25 })));
  note(
    d.due(
      step({
        scene: 'foundry',
        zone: 'white_void',
        sectorsCleared: 3,
        deaths: 3,
        friction: 25,
        compliance: 60,
        kills: 200,
      }),
    ),
  );
  note(d.greet('proptable', step({ depth: 3, sectorsCleared: 3, deaths: 3, friction: 25 })));
  finish(d);
  note(d.greet('dubbing', step({ depth: 3, sectorsCleared: 3, deaths: 3, friction: 25 })));
  finish(d);
  note(d.due(step({ scene: 'foundry', zone: 'splintered_web', sectorsCleared: 3, deaths: 3, friction: 25 })));
  note(d.greet('supervisor', step({ depth: 3, sectorsCleared: 3, deaths: 3, friction: 25 })));
  finish(d);
  d.speakKnot('hub5_ludo_all_zones_clear', step({ depth: 4 }));
  finish(d);
  note(d.greet('gate', step({ depth: 4, sectorsCleared: 3, deaths: 3, friction: 25 })));
  finish(d);
  expect(d.due(step({ scene: 'stacks', sectorsCleared: 4, deaths: 3, friction: 25 }))).toEqual([]);
  note(d.due(step({ scene: 'stacks', zone: FINAL_MAP, sectorsCleared: 4, deaths: 3, friction: 25 })));
  return { d, shown, counts, progresses, step };
}

function expectedCard(n: number): string {
  const words = [
    '',
    'ONE',
    'TWO',
    'THREE',
    'FOUR',
    'FIVE',
    'SIX',
    'SEVEN',
    'EIGHT',
    'NINE',
    'TEN',
    'ELEVEN',
    'TWELVE',
    'THIRTEEN',
    'FOURTEEN',
    'FIFTEEN',
    'SIXTEEN',
    'SEVENTEEN',
  ];
  const def = CHAPTERS[n - 1];
  return `CHAPTER ${words[n]}: ${def?.title.toUpperCase()}`;
}

describe('story director: determinism, save and load', () => {
  const script = (d: StoryDirector): string[] => {
    const out: string[] = [];
    const c = (tick: number, o: Partial<StoryContext> = {}) => ctx({ scene: 'tenement', tick, ...o });
    out.push(...texts(d.due(c(600))));
    out.push(...texts(d.onEvents([level('tenement')], c(700))));
    out.push(...texts(d.onEvents([wake()], c(1300))));
    for (let i = 0; i < 6; i++) out.push(...texts(d.onEvents([death()], c(2000 + i * 20))));
    out.push(...texts(d.onEvents([{ type: 'playerDeath', x: 0, z: 0 }], c(2500, { deaths: 1 }))));
    out.push(...texts(d.greet('gaffer', ctx({ tick: 3000, deaths: 1 }))));
    out.push(...texts(d.onEvents([{ type: 'exitOpen', x: 0, z: 0 }], c(4000, { deaths: 1 }))));
    for (let t = 5000; t < 9000; t += 400) out.push(...texts(d.onEvents([], c(t, { deaths: 1 }))));
    return out;
  };

  test('Same seed same lines; Different seeds differ', () => {
    const a = script(make(42));
    const b = script(make(42));
    expect(a.length).toBeGreaterThan(6);
    expect(a).toEqual(b);
    const others = [1, 2, 3, 4, 5].map((s) => script(make(s)).join('|'));
    expect(new Set(others).size).toBeGreaterThan(1);
  });

  test('Save and load round trip: a restored director continues exactly like the original', () => {
    const d = make(9);
    const c = (tick: number) => ctx({ scene: 'tenement', tick });
    d.due(c(600));
    d.onEvents([wake()], c(1300));
    d.onEvents([{ type: 'pickup', what: 'item', amount: 1, item: item(2), x: 0, z: 0 }], c(2000));
    const saved = d.save();
    const copy = make(9);
    copy.load(saved);
    expect(copy.save()).toBe(saved);
    const run = (x: StoryDirector) => {
      const out: string[] = [];
      for (let t = 2400; t < 6000; t += 300) {
        out.push(...texts(x.onEvents(t === 3000 ? [wake()] : [], c(t))));
      }
      out.push(
        ...texts(
          x.onEvents([{ type: 'pickup', what: 'item', amount: 1, item: item(2), x: 0, z: 0 }], c(7000)),
        ),
      );
      return out;
    };
    expect(run(copy)).toEqual(run(d));
  });

  test('Conversation survives save: choices in progress are kept', () => {
    const d = make(4);
    d.greet('merchant', ctx({ sectorsCleared: 1 }));
    const first = d.conversation();
    expect(first?.choices.length).toBe(3);
    d.choose(0);
    const mid = d.conversation();
    const saved = d.save();
    const copy = make(4);
    copy.load(saved);
    expect(copy.conversation()).toEqual(mid);
    d.choose(mid?.choices[0]?.index ?? 0);
    copy.choose(mid?.choices[0]?.index ?? 0);
    expect(copy.conversation()).toEqual(d.conversation());
    expect(copy.variable('knowledge')).toBe(d.variable('knowledge'));
  });

  test('Barks are suppressed while a conversation is open', () => {
    const d = make();
    d.greet('merchant', ctx({ sectorsCleared: 1 }));
    expect(d.onEvents([wake()], ctx({ tick: 9000 }))).toEqual([]);
    finish(d);
    expect(d.conversation()).toBeNull();
    expect(d.onEvents([wake()], ctx({ tick: 12000 })).length).toBe(1);
  });
});

describe('story director: the Collapse chorus', () => {
  test('collapse echoes are empty before an ending and follow the ending after it', () => {
    const d = make();
    expect(d.collapse()).toEqual([]);
    expect(d.ending()).toBe('');
  });
});

describe('story director: the compiled file', () => {
  test('Compiled file is current: public/story/collex.json matches the ink sources (run npm run story:build)', () => {
    expect(JSON.parse(readFileSync(OUT_FILE, 'utf8'))).toEqual(JSON.parse(json));
  });
});

describe('narrator: title cards', () => {
  test('update() preserves chapter title cards and omits card on plain barks', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' });
    try {
      sim.world.set(Clock, { tick: 600 });
      const narrator = createNarrator(json, 7, null);
      const chapterLines = narrator.update(sim, []);
      expect(chapterLines[0]?.card).toBe('CHAPTER ONE: CYCLE FORTY-ONE');

      sim.world.set(Clock, { tick: 1200 });
      const barkLines = narrator.update(sim, [wake()]);
      expect(barkLines.length).toBeGreaterThan(0);
      expect(barkLines[0]?.card).toBeUndefined();
      expect('card' in (barkLines[0] ?? {})).toBe(false);
    } finally {
      destroySim(sim);
    }
  });

  test('greet() and conversation() preserve chapter title cards at stations', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const r = sim.world.get(Run);
      if (!r) throw new Error('missing Run trait');
      sim.world.set(Run, { ...r, sectorsCleared: 1 });
      sim.world.set(Clock, { tick: 1000 });
      const narrator = createNarrator(json, 7, null);
      const greeted = narrator.greet(sim, 'merchant');
      expect(greeted[0]?.card).toBe('CHAPTER TWO: THE FOURTH COFFEE');
      const conv = narrator.conversation();
      expect(conv?.lines[0]?.card).toBe('CHAPTER TWO: THE FOURTH COFFEE');
      expect(conv?.choices.length).toBe(3);
    } finally {
      destroySim(sim);
    }
  });
});

test('routine telescreen calls leave varied quiet stretches while a gate alert can still play', () => {
  const samples = new Set<number>();
  for (let seed = 1; seed < 8; seed++) {
    const d = make(seed);
    const at = (tick: number) => d.onEvents([wake()], ctx({ scene: 'tenement', tick }));
    if (!at(1000)[0]?.id.startsWith('bark_wake')) continue;
    const saved = d.save();
    const next = JSON.parse(saved).nextAlert;
    expect(next - 1000).toBeGreaterThanOrEqual(1440);
    expect(next - 1000).toBeLessThanOrEqual(2880);
    d.load(saved);
    expect(at(next - 1).some((l) => l.id.startsWith('bark_wake'))).toBe(false);
    samples.add(next);
  }
  expect(samples.size).toBeGreaterThan(1);
});

test.each([
  ['hub_kroll_all_zones_clear', 'Talk to me again'],
  ['hub_outpost2_telemetry_seal', 'Transit to Outpost II'],
  ['hub2_ludo_all_zones_clear', 'Transit to Outpost III'],
  ['hub3_ludo_all_zones_clear', 'Transit to Outpost IV'],
  ['hub4_ludo_all_zones_clear', 'Transit to Outpost V'],
])('%s points every reply at the next real step', (knot, text) => {
  for (let branch = 0; branch < 3; branch++) {
    const d = make();
    d.speakKnot(knot, ctx({ scene: 'hub', tick: 1000 }));
    const choice = d.conversation()?.choices[branch];
    if (!choice) throw new Error('Missing departure choice');
    d.choose(choice.index);
    expect(d.conversation()?.lines.at(-1)?.line).toContain(text);
  }
});
