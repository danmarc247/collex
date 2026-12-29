import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { createFloats } from '../../src/game/hudSync/floats';
import { createStoryDirector, type StoryContext } from '../../src/game/story';
import { createNarrator } from '../../src/game/story/narrator';
import { createSim, destroySim } from '../../src/sim/create';
import type { SimEvent } from '../../src/sim/world/events';

/** The compiled story, served by Vite from public/ (JSON imports from public are not allowed). */
const storyJson: object = await fetch('/story/collex.json').then((r) => r.json());

const ctx = (over: Partial<StoryContext> = {}): StoryContext => ({
  scene: 'hub',
  depth: 0,
  tick: 600,
  compliance: 0,
  friction: 0,
  deaths: 0,
  sectorsCleared: 0,
  kills: 0,
  ...over,
});
const wake = (count = 3): SimEvent => ({ type: 'wake', pack: 1, x: 0, z: 0, count });

describe('narrator and director (tasks 5.1, 5.3, 5.4)', () => {
  test('the narrator is registered with the game API and starts quiet', () => {
    const sim = createSim({ seed: 42, scene: 'hub' });
    try {
      const n = createNarrator(storyJson, 42, null);
      expect(typeof n.update).toBe('function');
      expect(n.conversation?.()).toBeNull();
      expect(n.ending?.()).toBe('');
      expect(n.collapse?.()).toEqual([]);
      expect(n.decay?.()).toBe(0);
      expect(n.greet(sim, 'exit')).toEqual([]);
    } finally {
      destroySim(sim);
    }
  });

  test('the narrator saves only after the story has said something, and a saved state restores', () => {
    const sim = createSim({ seed: 42, scene: 'tenement' });
    try {
      const a = createNarrator(storyJson, 42, null);
      expect(a.save()).toBeNull();
      const lines = a.update(sim, [{ type: 'level', scene: 'tenement', depth: 0 }]);
      expect(lines.length).toBeGreaterThan(0);
      const saved = a.save();
      expect(typeof saved).toBe('string');
      const b = createNarrator(storyJson, 42, saved);
      expect(b.save()).toBeNull();
    } finally {
      destroySim(sim);
    }
  });

  test('due at a sector entry at tick 600 starts chapter one with its title card', () => {
    const d = createStoryDirector(storyJson, 42);
    const lines = d.due(ctx({ scene: 'tenement', tick: 600 }));
    expect(lines[0]?.card).toBe('CHAPTER ONE: CYCLE FORTY-ONE');
  });

  test('greeting the merchant with a cleared sector opens chapter two: a conversation with 3 choices', () => {
    const d = createStoryDirector(storyJson, 42);
    d.greet('merchant', ctx({ sectorsCleared: 1 }));
    const c = d.conversation();
    expect(c?.choices).toHaveLength(3);
    expect(c?.choices[0]?.id.startsWith('chapter_02_')).toBe(true);
  });

  test('choose(0) advances the conversation; an index not offered changes nothing', () => {
    const d = createStoryDirector(storyJson, 42);
    d.greet('merchant', ctx({ sectorsCleared: 1 }));
    const before = JSON.stringify(d.conversation());
    d.choose(99);
    expect(JSON.stringify(d.conversation())).toBe(before);
    d.choose(0);
    expect(JSON.stringify(d.conversation())).not.toBe(before);
  });

  test('a wake in the tenement gives a telescreen bark; a second wake inside 360 steps is held back', () => {
    const d = createStoryDirector(storyJson, 42);
    const first = d.onEvents([wake()], ctx({ scene: 'tenement', tick: 1000 }));
    expect(first[0]?.id.startsWith('bark_wake_')).toBe(true);
    expect(d.onEvents([wake()], ctx({ scene: 'tenement', tick: 1100 }))).toEqual([]);
  });

  test('a fresh story has no ending and no Collapse echo; progress and decay start at zero', () => {
    const d = createStoryDirector(storyJson, 42);
    expect(d.ending()).toBe('');
    expect(d.collapse()).toEqual([]);
    expect(d.progress()).toBe(0);
  });
});

describe('HUD story overlay (task 5.2)', () => {
  let host: HTMLElement;
  let store: StoreApi<HudState>;
  let chosen: number[];
  let hud: Hud;

  const intents = (): HudIntents => ({
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
    chooseStory: (i: number) => chosen.push(i),
  });
  const q = <T extends Element = HTMLElement>(sel: string): T => {
    const el = host.querySelector<T>(sel);
    if (!el) throw new Error(`missing ${sel}`);
    return el;
  };

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    chosen = [];
    store = createHudStore();
    hud = createHud(host, store, intents());
  });
  afterEach(() => {
    hud.dispose();
    host.remove();
  });

  test('an open conversation shows its speaker, lines and numbered choices', () => {
    store.setState({
      flow: 'playing',
      conversation: {
        lines: [{ speaker: 'k04', line: 'Three.' }],
        choices: [
          { index: 0, text: 'Say it again.' },
          { index: 1, text: 'Say nothing.' },
        ],
      },
    });
    expect(q('[data-testid=story-dialog]').hidden).toBe(false);
    expect(q('.story-line').textContent).toContain('Three.');
    expect(q('[data-testid=story-choice-1]').textContent).toContain('Say nothing.');
  });

  test('reply pages preserve mandatory answers and focus', () => {
    const choices = Array.from({ length: 7 }, (_, i) => ({ index: 10 + i, text: `Reply ${i + 1}` }));
    store.setState({ flow: 'playing', conversation: { lines: [], choices, mustAnswer: true } });
    const more = () => q<HTMLButtonElement>('.story-more').click();
    expect(host.querySelectorAll('.story-choice')).toHaveLength(3);
    more();
    expect(document.activeElement).toBe(q('.story-choice'));
    expect(q('.story-choice').textContent).toContain('Reply 4');
    more();
    expect(host.querySelectorAll('.story-choice')).toHaveLength(1);
    expect(q('[data-testid=story-close]').hidden).toBe(true);
    more();
    expect(q('.story-choice').textContent).toContain('Reply 1');
    expect(chosen).toEqual([]);
    more();
    q<HTMLButtonElement>('[data-testid=story-choice-1]').click();
    expect(chosen).toEqual([14]);
  });

  test('clicking a choice sends its index to the story', () => {
    store.setState({
      flow: 'playing',
      conversation: {
        lines: [],
        choices: [
          { index: 0, text: 'A' },
          { index: 1, text: 'B' },
        ],
      },
    });
    q<HTMLButtonElement>('[data-testid=story-choice-1]').click();
    expect(chosen).toEqual([1]);
  });

  test('the conversation stays hidden outside play', () => {
    store.setState({
      flow: 'paused',
      conversation: { lines: [{ speaker: 'k04', line: 'Hi' }], choices: [] },
    });
    expect(q('[data-testid=story-dialog]').hidden).toBe(true);
  });

  test('a recovery notice updates the existing polite live log once without moving focus', () => {
    store.setState({ flow: 'playing' });
    const region = q('.barks');
    expect(region.getAttribute('role')).toBe('log');
    expect(region.getAttribute('aria-live')).toBe('polite');
    const before = document.activeElement;
    const notices = createFloats(() => {
      throw new Error('barks do not project world coordinates');
    });
    const line = '1 item sent to the recovery shelf in the outpost locker.';
    notices.read([{ type: 'bark', speaker: 'K-04', line }], { x: 0, z: 0 });
    store.setState({ barks: notices.barks() });
    store.setState({ barks: [...notices.barks()] });
    expect(q('.barks')).toBe(region);
    expect(region.closest('[hidden],[aria-hidden=true]')).toBeNull();
    expect(region.checkVisibility()).toBe(true);
    expect(region.querySelectorAll('.bark-line')).toHaveLength(1);
    expect(region.querySelector('.bark-line')?.textContent).toBe(line);
    expect(document.activeElement).toBe(before);
  });

  test('barks render as speaker and line rows, once per id', () => {
    store.setState({
      flow: 'playing',
      barks: [
        { id: 1, speaker: 'telescreen', line: 'Stay tuned.' },
        { id: 1, speaker: 'telescreen', line: 'Stay tuned.' },
      ],
    });
    const rows = host.querySelectorAll('.bark[data-bark="1"]');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.querySelector('.bark-line')?.textContent).toBe('Stay tuned.');
  });
});
