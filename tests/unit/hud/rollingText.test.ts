import { afterEach, expect, test, vi } from 'vitest';

const rolls: { from: number; to: number; format: (v: number) => string }[] = [];
vi.mock('../../../src/engine/motion', () => ({
  rollCounter: (
    el: { textContent: string },
    from: number,
    to: number,
    opts: { format: (v: number) => string },
  ) => {
    rolls.push({ from, to, format: opts.format });
    if (from === to) el.textContent = opts.format(to);
    return { stop() {} };
  },
}));

import { createRollingText } from '../../../src/game/hud/rollingText';

afterEach(() => {
  rolls.length = 0;
});

test('the first value is written at once and an unchanged one starts nothing', () => {
  const el = { textContent: '' } as HTMLElement;
  const text = createRollingText(el);
  text.set(120);
  expect(el.textContent).toBe('120');
  text.set(120);
  expect(rolls).toHaveLength(1);
});

test('a change in mid-roll starts from the number on the screen', () => {
  const text = createRollingText({ textContent: '' } as HTMLElement);
  text.set(0);
  text.set(100);
  expect(rolls.at(-1)).toMatchObject({ from: 0, to: 100 });
  rolls.at(-1)?.format(60);
  text.set(200);
  expect(rolls.at(-1)).toMatchObject({ from: 60, to: 200 });
});

test('a new maximum rewrites the text although the value stayed', () => {
  const el = { textContent: '' } as HTMLElement;
  const text = createRollingText(el);
  text.set(80, (v) => `${v} / 100`);
  text.set(80, (v) => `${v} / 120`);
  expect(el.textContent).toBe('80 / 120');
});
