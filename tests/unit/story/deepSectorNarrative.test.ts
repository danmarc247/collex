import { InkList, Story } from 'inkjs';
import { describe, expect, test } from 'vitest';
import { createStoryDirector, type StoryContext, type StoryDirector } from '../../../src/game/story';
import { createNarrator, type StoryNarrator, selectIntercomKnot } from '../../../src/game/story/narrator';
import {
  DEEP_SECTOR_INTERCOM_KNOTS,
  GREETING_STATIONS,
  resolveGreetingKnot,
  resolveIntercomKnot,
} from '../../../src/game/story/table';
import { createSim, destroySim } from '../../../src/sim/create';
import type { StationKind } from '../../../src/sim/level/schema';
import type { Sim } from '../../../src/sim/sim';
import { deploySector1Zone, getSector1FloorDescent } from '../../../src/sim/systems/flowZone';
import { Clock, Run } from '../../../src/sim/traits';
import { fresh, json, STORY_SEEDS, seeded, walk } from './helpers';

const FORBIDDEN =
  /\b(greenroom|director|directorate|soundstage|movie|sword|magic|spell|wizard|sorcery|arcane|halberd|dungeon|installment|class|classes|music|song)\b/i;

/** Outpost scenes by knot, with the person who must speak in them. */
const SCENES: Readonly<Record<string, readonly string[]>> = {
  hub4: [
    'marguerite_arrival',
    'pell_arrival',
    'philippa_arrival',
    'marguerite_void_clear',
    'odalys_void_clear',
    'philippa_void_clear',
    'teddy_vellum_clear',
    'pell_vellum_clear',
    'philippa_vellum_clear',
    'sunil_frost_clear',
    'marguerite_frost_clear',
    'ludo_all_zones_clear',
  ],
  hub5: [
    'solis_arrival',
    'pell_arrival',
    'philippa_arrival',
    'odalys_web_clear',
    'teddy_web_clear',
    'philippa_web_clear',
    'pell_abyss_clear',
    'solis_abyss_clear',
    'sunil_abyss_clear',
    'teddy_cortex_clear',
    'solis_cortex_clear',
    'ludo_all_zones_clear',
  ],
};
const speakerOf = (person: string): string => (person === 'pell' ? 'merchant' : person);

const POST_STORY: readonly { knot: string; person: string | null }[] = [
  ...['vending', 'proptable', 'dubbing', 'gate'].map((s) => ({ knot: `post_story_${s}`, person: null })),
  ...Object.entries({
    hub2: ['sunil', 'odalys', 'teddy', 'ludo'],
    hub3: ['pell', 'solis', 'philippa', 'sunil', 'ludo'],
    hub4: ['pell', 'marguerite', 'philippa', 'sunil', 'odalys', 'teddy', 'ludo'],
    hub5: ['pell', 'solis', 'philippa', 'sunil', 'odalys', 'teddy', 'ludo'],
  }).flatMap(([hub, people]) => people.map((person) => ({ knot: `post_story_${hub}_${person}`, person }))),
];

function finish(d: StoryDirector | StoryNarrator): void {
  let guard = 0;
  while (d.conversation() && guard++ < 100) d.choose(d.conversation()?.choices[0]?.index ?? 0);
}

function withSim(scene: 'hub' | 'foundry', depth: number, run: (sim: Sim) => void): void {
  const sim = createSim({ seed: 7, scene, depth });
  try {
    sim.world.set(Clock, { tick: 900 });
    run(sim);
  } finally {
    destroySim(sim);
  }
}

describe('Outposts IV and V: scenes', () => {
  // Philippa's Outpost IV and V scenes know whether chapter 14 has been told.
  for (const [hub, names] of Object.entries(SCENES)) {
    test.each(names)(`${hub}_%s has three answers, the right speaker and clean text`, (name) => {
      const knot = `${hub}_${name}`;
      const speaker = speakerOf(name.split('_')[0] ?? '');
      const story = walk(knot, {});
      expect(story.badLines).toEqual([]);
      expect(story.terminals).toHaveLength(3);
      for (const t of story.terminals) {
        expect(t.speakers).toContain(speaker);
        for (const line of t.texts) {
          expect(line).not.toMatch(FORBIDDEN);
          expect(line).not.toMatch(/:$/);
        }
      }
    });
  }

  test('the scenes also run clean after chapter 14 has been told', () => {
    for (const [hub, names] of Object.entries(SCENES)) {
      for (const name of names) {
        const d = createStoryDirector(json, 7);
        const at = (o: Partial<StoryContext>): StoryContext => ({ ...BASE, ...o });
        tellThroughFourteen(d, at);
        const lines = d.speakKnot(`${hub}_${name}`, at({ tick: 90_000 }));
        expect(lines.length, name).toBeGreaterThan(0);
        for (const l of lines) expect(l.id, name).toMatch(new RegExp(`^${hub}_${name}_`));
        expect(d.conversation()?.choices.length, name).toBe(3);
      }
    }
  });
});

describe('Outposts III to V: greetings', () => {
  test.each([
    [2, 'gallery'],
    [3, 'bleach'],
    [4, 'collapse'],
    [9, 'collapse'],
  ])('hub depth %i greets with greet_%s_*', (depth, name) => {
    for (const st of GREETING_STATIONS) expect(resolveGreetingKnot(st, depth)).toBe(`greet_${name}_${st}`);
    expect(resolveGreetingKnot('exit', depth)).toBeNull();
  });

  test.each([2, 3, 4])(
    'every station of hub depth %i speaks its own greeting, with or without a panel',
    (depth) => {
      withSim('hub', depth, (sim) => {
        const narrator = createNarrator(json, 7, null);
        for (const st of GREETING_STATIONS) {
          const knot = resolveGreetingKnot(st, depth) as string;
          const walked = walk(knot, {});
          expect(walked.badLines, knot).toEqual([]);
          const known = JSON.stringify(knotOf(knot));
          // An unknown or empty scene knot from the simulation falls back to the same outpost.
          for (const override of [undefined, knot, 'no_such_knot', `greet_${st}`]) {
            const lines = narrator.greet(sim, st, override);
            expect(lines.length, `${knot} ${override}`).toBeGreaterThan(0);
            for (const l of lines) {
              expect(known, `${knot} ${override}`).toContain(l.line.split('"')[0] as string);
              expect(l.line).not.toMatch(FORBIDDEN);
            }
          }
        }
      });
    },
  );
});

describe('Sectors III to V: field intercoms', () => {
  test('every zone and capstone boss has a dispatch that speaks', () => {
    for (const [trigger, knot] of Object.entries(DEEP_SECTOR_INTERCOM_KNOTS)) {
      expect(resolveIntercomKnot(trigger)).toBe(knot);
      const walked = walk(knot, {});
      expect(walked.badLines, knot).toEqual([]);
      expect(walked.terminals[0]?.texts.length, knot).toBeGreaterThan(0);
    }
    expect(resolveIntercomKnot('unknown_zone')).toBeNull();
    expect(resolveIntercomKnot('constructor')).toBeNull();
  });

  test('the zone the player stands in picks the dispatch, a boss event wins, and a hub has none', () => {
    withSim('foundry', 0, (sim) => {
      for (const zone of ['bloom_gallery', 'white_void', 'synaptic_cortex', 'wet_room_finale']) {
        sim.level.tilesetId = zone;
        (sim.level as { zoneId?: string }).zoneId = zone;
        expect(selectIntercomKnot(sim, [])).toBe(DEEP_SECTOR_INTERCOM_KNOTS[zone]);
      }
      const boss = { type: 'boss', action: 'phase', kind: 'ink_colossus', x: 0, z: 0 } as never;
      expect(selectIntercomKnot(sim, [boss])).toBe('intercom_sector4_colossus');
    });
    withSim('hub', 3, (sim) => expect(selectIntercomKnot(sim, [])).toBeNull());
  });

  test('a dispatch plays once per zone', () => {
    withSim('foundry', 0, (sim) => {
      sim.level.tilesetId = 'white_void';
      (sim.level as { zoneId?: string }).zoneId = 'white_void';
      const narrator = createNarrator(json, 7, null);
      const heard: string[] = [];
      for (let i = 0; i < 12; i++) {
        sim.world.set(Clock, { tick: 1000 + i * 10 });
        heard.push(...narrator.update(sim, []).map((l) => l.line));
      }
      const own = heard.filter((line) => JSON.stringify(knotOf('intercom_sector4_void')).includes(line));
      expect(own.length).toBeGreaterThan(0);
      expect(new Set(own).size).toBe(own.length);
    });
  });
});

describe('post-story scenes in every outpost', () => {
  test.each(POST_STORY)('$knot closes the lore in three answers', ({ knot, person }) => {
    const walked = walk(knot, {});
    expect(walked.badLines).toEqual([]);
    expect(walked.terminals).toHaveLength(3);
    for (const t of walked.terminals) {
      if (person) expect(t.speakers).toContain(speakerOf(person));
      const text = t.texts.join(' ');
      expect(text).toMatch(/functional/i);
      expect(text).toMatch(/Sector V/);
      expect(text).not.toMatch(FORBIDDEN);
    }
  });
});

describe('the campaign tells every chapter without a Stacks floor', () => {
  test.each([true, false])('sixteen chapters in told order, Stacks detour %s', (detour) => {
    const d = createStoryDirector(json, 21);
    const cards: string[] = [];
    let tick = 1000;
    const at = (o: Partial<StoryContext>): StoryContext => {
      tick += 2000;
      return { ...BASE, tick, deaths: 3, friction: 60, ...o };
    };
    const tell = (lines: readonly { card?: string }[]): void => {
      for (const l of lines) if (l.card) cards.push(l.card);
      finish(d);
    };
    tell(d.due(at({ scene: 'tenement', deaths: 0, friction: 0 })));
    tell(d.greet('merchant', at({ sectorsCleared: 1 })));
    tell(d.due(at({ scene: 'foundry', sectorsCleared: 1 })));
    tell(d.due(at({ scene: 'foundry', sectorsCleared: 2 })));
    tell(d.due(at({ scene: 'foundry', zone: 'bloom_gallery', sectorsCleared: 2 })));
    tell(d.greet('supervisor', at({ sectorsCleared: 2 })));
    tell(d.greet('gaffer', at({ sectorsCleared: 3 })));
    tell(d.due(at({ scene: 'foundry', zone: 'white_void', sectorsCleared: 3 })));
    tell(d.due(at({ scene: 'foundry', zone: 'white_void', sectorsCleared: 3 })));
    tell(d.due(at({ scene: 'foundry', zone: 'white_void', sectorsCleared: 3, compliance: 60, kills: 200 })));
    tell(d.greet('proptable', at({ depth: 3, sectorsCleared: 4 })));
    tell(d.greet('dubbing', at({ depth: 3, sectorsCleared: 4 })));
    tell(d.due(at({ scene: 'foundry', zone: 'astrolabe_abyss', sectorsCleared: 4 })));
    expect(cards.at(-1)).toBe('CHAPTER THIRTEEN: STAGE MARKS');
    tell(d.greet('supervisor', at({ depth: 3, sectorsCleared: 5 })));
    // The last gate is still shut: no chapter 15 yet.
    tell(d.greet('gate', at({ depth: 4, sectorsCleared: 5 })));
    expect(d.seenChapters()).not.toContain(15);
    d.speakKnot('hub5_ludo_all_zones_clear', at({ depth: 4, sectorsCleared: 5 }));
    finish(d);
    tell(d.greet('gate', at({ depth: 4, sectorsCleared: 5 })));
    // A Stacks floor no longer ends the story, however deep.
    if (detour) expect(d.due(at({ scene: 'stacks', depth: 12, bestDepth: 12 }))).toEqual([]);
    tell(d.due(at({ scene: 'foundry', zone: 'wet_room_finale', sectorsCleared: 5 })));
    expect(cards).toHaveLength(16);
    expect(cards.at(-1)).toBe('CHAPTER SIXTEEN: TURN OFF THE RAIN');
    expect(d.seenChapters().slice(0, 16)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
  });

  test('chapter 13 names a Stacks floor only on a Stacks floor', () => {
    expect(
      walk('chapter_13', { best_depth: 0, zone: 'astrolabe_abyss' }).terminals[0]?.texts.join(' '),
    ).not.toMatch(/Floor 0|Sub-level 0/);
    expect(walk('chapter_13', { best_depth: 8 }).terminals[0]?.texts[0]).toContain('Floor 8');
  });
});

describe('talk chapters start from the station panel', () => {
  // The panel always names the station's plain greeting; before, that hid every talk chapter.
  const open = (depth: number, station: StationKind, deaths: number): string | undefined => {
    let card: string | undefined;
    withSim('hub', depth, (sim) => {
      const run = sim.world.get(Run);
      if (!run) throw new Error('missing Run trait');
      sim.world.set(Run, { ...run, deaths, friction: 100, sectorsCleared: 1 });
      const narrator = createNarrator(json, 7, null);
      card = narrator.greet(sim, station, resolveGreetingKnot(station, depth) ?? undefined)[0]?.card;
    });
    return card;
  };

  test('the merchant tells chapter 2 in Outpost-04', () => {
    expect(open(0, 'merchant', 1)).toBe('CHAPTER TWO: THE FOURTH COFFEE');
  });

  test("Marguerite's chapter plays only where Marguerite works", () => {
    expect(open(1, 'gaffer', 2)).toBe('CHAPTER SEVEN: THE CORRECT WAY TO FALL DOWN');
    expect(open(3, 'gaffer', 2)).toBe('CHAPTER SEVEN: THE CORRECT WAY TO FALL DOWN');
    for (const depth of [0, 2, 4]) expect(open(depth, 'gaffer', 2)).toBeUndefined();
  });

  test("Philippa's chapter does not play at Kroll's terminal", () => {
    expect(open(0, 'supervisor', 20)).toBeUndefined();
    expect(open(1, 'supervisor', 20)).toBe('CHAPTER SIX: CANDIDATE SCREENING');
  });
});

describe('chapter 15 waits for the open last gate', () => {
  const gateCard = (depth: number, gateOpen: boolean): string | undefined => {
    const d = createStoryDirector(json, 21);
    let tick = 0;
    tellThroughFourteen(d, (o) => {
      tick = o.tick ?? tick;
      return { ...BASE, ...o };
    });
    if (gateOpen) {
      d.speakKnot('hub5_ludo_all_zones_clear', { ...BASE, depth: 4, tick: tick + 2000 });
      finish(d);
    }
    let card: string | undefined;
    withSim('hub', depth, (sim) => {
      const run = sim.world.get(Run);
      if (!run) throw new Error('missing Run trait');
      sim.world.set(Clock, { tick: tick + 4000 });
      sim.world.set(Run, { ...run, deaths: 12, friction: 100, sectorsCleared: 5, bestDepth: 9 });
      const narrator = createNarrator(json, 7, d.save());
      card = narrator.greet(sim, 'gate', resolveGreetingKnot('gate', depth) ?? undefined)[0]?.card;
    });
    return card;
  };

  test('it does not start before Ludo has opened the last gate', () => {
    for (const depth of [1, 2, 3, 4]) expect(gateCard(depth, false)).toBeUndefined();
  });

  test('it starts at the gate of Outpost V only', () => {
    for (const depth of [1, 2, 3]) expect(gateCard(depth, true)).toBeUndefined();
    expect(gateCard(4, true)).toBe('CHAPTER FIFTEEN: TWELVE CLIPBOARDS');
  });
});

describe('decisions of 21 Dec 2026', () => {
  const chapter14 = (depth: number): string | undefined => {
    const d = createStoryDirector(json, 21);
    let tick = 0;
    tellThroughFourteen(d, (o) => {
      tick = o.tick ?? tick;
      return { ...BASE, ...o };
    });
    // Forget chapter 14 again, to see where it would start.
    const save = JSON.parse(d.save()) as { ink: string };
    const story = seeded(new Story(json));
    story.state.LoadJson(save.ink);
    const told = story.variablesState.$('seen') as unknown as InkList;
    const without = new InkList(told);
    for (const key of [...without.keys()]) if (key.includes('ch14')) without.delete(key);
    story.variablesState.$('seen', without);
    save.ink = story.state.ToJson();
    let card: string | undefined;
    withSim('hub', depth, (sim) => {
      const run = sim.world.get(Run);
      if (!run) throw new Error('missing Run trait');
      sim.world.set(Clock, { tick: tick + 4000 });
      sim.world.set(Run, { ...run, deaths: 12, friction: 100, sectorsCleared: 5, bestDepth: 9 });
      const narrator = createNarrator(json, 7, JSON.stringify(save));
      card = narrator.greet(sim, 'supervisor', resolveGreetingKnot('supervisor', depth) ?? undefined)[0]
        ?.card;
    });
    return card;
  };

  test('chapter 14 plays from Outpost IV on, not earlier', () => {
    for (const depth of [0, 1, 2]) expect(chapter14(depth), `depth ${depth}`).toBeUndefined();
    for (const depth of [3, 4])
      expect(chapter14(depth)).toBe('CHAPTER FOURTEEN: THE PAGES REWRITE THEMSELVES');
  });

  test('after the renewal every closing talk is the rainy one, after a refusal none is', () => {
    const knots = [
      ...POST_STORY.map((p) => p.knot),
      ...['merchant', 'gaffer', 'supervisor', 'hub2_pell', 'hub2_marguerite', 'hub2_philippa'].map(
        (k) => `post_story_${k}`,
      ),
      'post_story_hub3_odalys',
      'post_story_hub3_teddy',
    ];
    for (const knot of new Set(knots)) {
      const story = fresh({ ending: 'renewal' });
      story.ChoosePathString(knot);
      story.Continue();
      expect(
        story.currentTags?.find((t) => t.startsWith('line:')),
        knot,
      ).toMatch(/^line:renewed_/);
      const renewed = walk(knot, { ending: 'renewal' });
      expect(renewed.badLines, knot).toEqual([]);
      expect(renewed.terminals, knot).toHaveLength(3);
      for (const t of renewed.terminals) {
        expect(t.texts.join(' ')).toMatch(/functional/);
        expect(t.texts.join(' ')).not.toMatch(FORBIDDEN);
      }
      for (const ending of ['quiet', 'courtesy', 'audit']) {
        const s = fresh({ ending });
        s.ChoosePathString(knot);
        s.Continue();
        expect(
          s.currentTags?.find((t) => t.startsWith('line:')),
          knot,
        ).not.toMatch(/^line:renewed_/);
      }
    }
  });

  test('the Pale Sovereign talks, and its attempt lines can repeat', () => {
    for (const knot of [
      'sovereign_floor_rings',
      'sovereign_folds_room',
      'sovereign_core',
      'bark_sovereign_player_hurt',
      'bark_sovereign_after_death',
      'bark_sovereign_player_still',
      'bark_sovereign_again',
    ]) {
      const d = createStoryDirector(json, 21);
      const first = d.speakKnot(knot, BASE);
      expect(
        first.some((l) => l.speaker === 'sovereign'),
        knot,
      ).toBe(true);
      const again = d.speakKnot(knot, { ...BASE, tick: 5000 });
      expect(again.length > 0, knot).toBe(knot.startsWith('bark_'));
    }
  });

  test('a silence in the fight offers the same last words as at the pivot', () => {
    const vars = { friction: 40, trust_merchant: 9, has_pen: true };
    const r = walk('chapter_16_sovereign_silence', vars);
    expect(r.badLines).toEqual([]);
    expect([...r.endings].sort()).toEqual(['audit', 'courtesy', 'quiet']);
    for (const t of r.terminals) {
      expect(t.speakers).toContain('sovereign');
      expect(t.texts.join(' ')).not.toMatch(/lead operative/);
      expect(t.texts.join(' ')).toContain('sits down in the water');
    }
  });

  test('the fight is told after it is fought, not at the choice', () => {
    const raised = walk('chapter_16', { friction: 0 });
    for (const t of raised.terminals) {
      expect(t.texts.join(' ')).not.toMatch(/lateral drop|You swing|dust sheet/);
      expect(t.speakers).not.toContain('sovereign');
    }
    const rises = walk('chapter_16_sovereign_rises', {});
    expect(rises.badLines).toEqual([]);
    expect([...rises.endings]).toEqual(['']);
    for (const t of rises.terminals) {
      expect(t.texts.join(' ')).toMatch(/lateral drop.*dust sheet/);
      expect(t.speakers).toContain('sovereign');
    }
  });

  test('chapter 16 does not contradict its own choice, seat or fight', () => {
    const told = (knot: string, vars: Parameters<typeof walk>[1]): string =>
      walk(knot, vars)
        .terminals.flatMap((t) => t.texts)
        .join(' ');
    const talk = told('chapter_16', { friction: 40, trust_merchant: 9, trust_gaffer: 9 });
    // The weapon goes up only by choice, the arbitrator never stands, and no rule is promised that the game lacks.
    expect(talk).not.toMatch(/You raise the rebar pole-cannon|He rises slowly|Zero weapon cooldowns/);
    // The twelve may stand (pivot) or lie in the water (after the fight): the endings fit both.
    for (const trust_merchant of [0, 5, 9]) {
      const late = told('chapter_16_sovereign_silence', { friction: 40, trust_merchant });
      expect(late).not.toMatch(/boards lower to the water|Others stay raised|inside a ring of people/);
      expect(late).not.toMatch(/keep the pole-cannon/);
    }
  });

  test('three early choices are remembered at the end', () => {
    const at = (knot: string, vars: Parameters<typeof walk>[1]): string =>
      walk(knot, vars)
        .terminals.flatMap((t) => t.texts)
        .join(' ');
    const open = { friction: 40, trust_merchant: 9 };
    expect(at('chapter_16', { ...open, kept_receipt: true })).toMatch(/You kept it, he says/);
    expect(at('chapter_16', { ...open, refused_to_fall: true })).toMatch(/Stay up/);
    expect(at('chapter_16_sovereign_down', { k03_hash_matched: true })).toMatch(/Same forge lot/);
    expect(at('chapter_16', open)).not.toMatch(/You kept it, he says|Stay up/);
    expect(at('chapter_16_sovereign_down', {})).not.toMatch(/Same forge lot/);
  });

  test('a save that still holds a removed choice loads', () => {
    const d = createStoryDirector(json, 21);
    d.greet('merchant', { ...BASE, sectorsCleared: 1 });
    const save = JSON.parse(d.save()) as { ink: string };
    const ink = JSON.parse(save.ink) as { variablesState: Record<string, unknown> };
    ink.variablesState.told_coffee_truth = true;
    ink.variablesState.vend_pulls = 4;
    save.ink = JSON.stringify(ink);
    const back = createStoryDirector(json, 21);
    back.load(JSON.stringify(save));
    expect(back.seenChapters()).toEqual([2]);
    expect(back.conversation()?.choices.length).toBeGreaterThan(0);
  });
});

describe('lines follow what the player already holds', () => {
  const texts = (knot: string, vars: Parameters<typeof walk>[1], seed?: number): string =>
    walk(knot, vars, undefined, undefined, seed)
      .terminals.flatMap((t) => t.texts)
      .join(' ');

  test('the umbrella is not promised again once it is given', () => {
    expect(texts('hub5_odalys_web_clear', { has_umbrella: false })).toMatch(/it will be there/);
    expect(texts('hub5_odalys_web_clear', { has_umbrella: true })).not.toMatch(/will be there/);
    for (const [knot, promise] of [
      ['greet_collapse_proptable', /It will be by the gate/],
      ['greet_bleach_proptable', /I will give it to you|One umbrella/],
    ] as const) {
      let without = '';
      let walks = 0;
      for (let pick = 0; pick < 100; pick += 9) {
        for (const trust_proptable of [2, 9]) {
          const seed = STORY_SEEDS[walks++ % STORY_SEEDS.length];
          without += texts(knot, { has_umbrella: false, pick, trust_proptable }, seed);
          expect(texts(knot, { has_umbrella: true, pick, trust_proptable }, seed)).not.toMatch(promise);
        }
      }
      expect(without, knot).toMatch(promise);
    }
  });

  test('Teddy knows the bedroom plan is a second copy after chapter 8', () => {
    const d = createStoryDirector(json, 21);
    const teddy = (dir: StoryDirector, tick: number): string =>
      dir
        .speakKnot('hub3_teddy_triptych_clear', { ...BASE, depth: 2, tick })
        .map((l) => l.line)
        .join(' ');
    expect(teddy(d, 1000)).not.toMatch(/command post/);
    const later = createStoryDirector(json, 21);
    tellThroughFourteen(later, (o) => ({ ...BASE, ...o }));
    expect(later.seenChapters()).toContain(8);
    expect(teddy(later, 90000)).toMatch(/Same print run/);
  });

  test('nobody stirs at the end when trust never grew', () => {
    const low = {
      friction: 20,
      trust_merchant: 1,
      trust_gaffer: 2,
      trust_supervisor: 2,
      trust_dubbing: 2,
      trust_proptable: 2,
    };
    expect(texts('chapter_16', low)).toMatch(/Nobody stirs/);
  });
});

const BASE: StoryContext = {
  scene: 'hub',
  depth: 0,
  tick: 1000,
  compliance: 10,
  friction: 0,
  deaths: 0,
  sectorsCleared: 0,
  bestDepth: 0,
  kills: 0,
};

function knotOf(name: string): unknown {
  const root = (JSON.parse(json) as { root: unknown[] }).root;
  return (root[root.length - 1] as Record<string, unknown>)[name];
}

/** Tells chapters 2, 6, 7, 11, 12 and 14, the quickest way to have 14 behind you. */
function tellThroughFourteen(d: StoryDirector, at: (o: Partial<StoryContext>) => StoryContext): void {
  const c = { deaths: 12, friction: 100, sectorsCleared: 4, bestDepth: 9 };
  let tick = 1000;
  const next = (): number => {
    tick += 2000;
    return tick;
  };
  for (const st of ['merchant', 'gaffer', 'supervisor', 'proptable', 'dubbing'] as const) {
    d.greet(st, at({ ...c, tick: next() }));
    finish(d);
  }
  for (const scene of ['tenement', 'foundry', 'stacks', 'stacks', 'stacks'] as const) {
    d.due(at({ ...c, scene, tick: next() }));
    finish(d);
  }
  d.greet('supervisor', at({ ...c, depth: 3, tick: next() }));
  finish(d);
  expect(d.seenChapters()).toContain(14);
}

describe('Sector I intercoms', () => {
  test('every zone and zone boss of Sector I has clean intercom lines', () => {
    for (const id of ['corroded_noir', 'subdeck_media', 'cyanotype_vault', 'ochre_sovereign']) {
      const knot = resolveIntercomKnot(id);
      expect(knot, id).not.toBeNull();
      const { terminals, badLines } = walk(String(knot), {});
      expect(badLines).toEqual([]);
      expect(terminals.length).toBeGreaterThan(0);
      for (const t of terminals) for (const line of t.texts) expect(line).not.toMatch(FORBIDDEN);
    }
  });

  test('entering a zone of Sector I plays its dispatch once', () => {
    for (const [zone, knot] of [
      ['corroded_noir', 'intercom_sector1_noir'],
      ['subdeck_media', 'intercom_sector1_subdeck'],
      ['cyanotype_vault', 'intercom_sector1_cyanotype'],
    ] as const) {
      const dispatch = JSON.stringify(knotOf(knot));
      withSim('hub', 0, (sim) => {
        expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
        // The later two zones are locked in a new game; so name the zone by hand.
        Object.assign(getSector1FloorDescent(sim) ?? {}, { zoneId: zone });
        sim.level.tilesetId = zone;
        const narrator = createNarrator(json, 7, null);
        const heard: string[] = [];
        for (let i = 1; i <= 40; i++) {
          sim.world.set(Clock, { tick: 900 + i * 700 });
          for (const l of narrator.update(sim, [])) if (dispatch.includes(l.line)) heard.push(l.line);
          finish(narrator);
        }
        expect(heard, zone).toHaveLength(1);
      });
    }
  });
});
