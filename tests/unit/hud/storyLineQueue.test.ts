import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { FIGHT_RANGE, fightNear } from '../../../src/game/hud/fightNear';
import type { HudState } from '../../../src/game/hud/state';
import {
  createStoryLineQueue,
  roomBelowFigure,
  STORY_LINES,
  type StoryMoment,
} from '../../../src/game/hud/storyLineQueue';

const { slots, lifeMs, minReadMs } = STORY_LINES;

describe('story lines during a fight', () => {
  test('One line during a fight: the next one follows once the first could be read', () => {
    const q = createStoryLineQueue<string>();
    for (const l of ['a', 'b', 'c']) q.add(l);
    q.step(0, 'fight');
    expect(q.visible()).toEqual(['a']);
    q.step(minReadMs - 1, 'fight');
    expect(q.visible()).toEqual(['a']);
    q.step(1, 'fight');
    expect(q.visible()).toEqual(['b']);
  });

  test('The fight pauses: the waiting lines appear at once', () => {
    const q = createStoryLineQueue<string>();
    for (const l of ['a', 'b', 'c']) q.add(l);
    q.step(0, 'fight');
    q.step(10, 'calm');
    expect(q.visible()).toEqual(['a', 'b', 'c']);
  });

  test('Five barks outside a fight: four show, and the fifth takes the place of the first after 3.5 s', () => {
    const q = createStoryLineQueue<string>();
    for (const l of ['a', 'b', 'c', 'd', 'e']) q.add(l);
    q.step(0, 'calm', roomBelowFigure(1080));
    expect(q.visible()).toEqual(['a', 'b', 'c', 'd']);
    q.step(3499, 'calm');
    expect(q.visible()).toEqual(['a', 'b', 'c', 'd']);
    q.step(1, 'calm');
    expect(q.visible()).toContain('e');
    expect(q.visible()).not.toContain('a');
    expect(q.visible()).toHaveLength(4);
  });

  test('The stack ends below the figure of the player', () => {
    expect([360, 620, 720, 1080, 1440].map(roomBelowFigure)).toEqual([1, 2, 3, 4, 4]);
  });

  test('A fight begins: lines that could not be read yet come again', () => {
    const q = createStoryLineQueue<string>();
    for (const l of ['a', 'b', 'c']) q.add(l);
    q.step(0, 'calm');
    q.step(1000, 'fight');
    expect(q.visible()).toEqual(['a']);
    q.step(minReadMs, 'fight');
    expect(q.visible()).toEqual(['b']);
  });

  test('Nothing is lost: any mix of fights, talks and pauses shows every line in order, long enough to read', () => {
    const phase = fc.record({
      ms: fc.integer({ min: 1, max: 3000 }),
      moment: fc.constantFrom('fight' as const, 'calm' as const, 'talk' as const),
      add: fc.nat(3),
    });
    fc.assert(
      fc.property(fc.array(phase, { maxLength: 40 }), (phases) => {
        const q = createStoryLineQueue<number>();
        const time = new Map<number, number>();
        const first: number[] = [];
        let n = 0;
        const step = (ms: number, moment: StoryMoment) => {
          for (const l of q.visible()) time.set(l, (time.get(l) ?? 0) + ms);
          q.step(ms, moment);
          expect(q.visible().length).toBeLessThanOrEqual({ talk: 0, fight: 1, calm: slots }[moment]);
          for (const l of q.visible()) if (!first.includes(l)) first.push(l);
        };
        for (const p of phases) {
          for (let i = 0; i < p.add; i++) q.add(n++);
          step(p.ms, p.moment);
        }
        for (let i = 0; i < n + 2; i++) step(lifeMs, i % 2 === 0 ? 'fight' : 'calm');
        expect(first).toEqual(Array.from({ length: n }, (_, i) => i));
        for (let i = 0; i < n; i++) expect(time.get(i)).toBeGreaterThanOrEqual(minReadMs);
        expect(q.visible()).toEqual([]);
      }),
    );
  });
});

describe('fightNear', () => {
  const state = (o: Partial<HudState>) =>
    ({
      flow: 'playing',
      scene: 'stacks',
      boss: null,
      conversation: null,
      me: { x: 0, z: 0 },
      dots: [],
      ...o,
    }) as HudState;
  const dot = (x: number) => ({ dots: [{ x, z: 0, kind: 'enemy' as const }] });

  test('an awake enemy near the player, or a boss that still stands', () => {
    expect(fightNear(state({}))).toBe(false);
    expect(fightNear(state(dot(FIGHT_RANGE)))).toBe(true);
    expect(fightNear(state(dot(FIGHT_RANGE + 1)))).toBe(false);
    expect(fightNear(state({ boss: { hp: 900 } as HudState['boss'] }))).toBe(true);
  });

  test('not in an Outpost or at an open core', () => {
    expect(fightNear(state({ ...dot(3), scene: 'hub' }))).toBe(false);
    expect(fightNear(state({ ...dot(3), boss: { hp: 1 } as HudState['boss'] }))).toBe(false);
  });
});
