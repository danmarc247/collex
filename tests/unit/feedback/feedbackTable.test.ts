import { expect, test } from 'vitest';
import { applyFeedback, feedbackFor } from '../../../src/game/contracts/feedback';
import { loadUiOptionsSync, storeUiOptionsSync } from '../../../src/game/storage';
import type { SimEvent } from '../../../src/sim/world/events';

const pos = { x: 1, z: 2 };
const hit = {
  type: 'hit',
  target: 17,
  ...pos,
  amount: 8,
  player: false,
  killed: false,
  crit: false,
} as const;
const hurt = { ...hit, player: true };
const trash = { type: 'death', entity: 17, kind: 'runner', elite: false, ...pos } as const;
const boss = { ...trash, kind: 'understudy', elite: true } as const;
const explosion = { type: 'explosion', radius: 3, ...pos } as const;
const dead = { type: 'playerDeath', ...pos } as const;
const white = 0xffffff,
  red = 0xd1123f;
const cases: [SimEvent, number, number, number, number, number][] = [
  [hit, 0, 0.08, 0, white, 0],
  [{ ...hit, crit: true }, 2, 0.22, 0, white, 0.35],
  [{ ...hit, killed: true }, 0, 0.16, 0, white, 0],
  [hurt, 2, 0.35, 0.25, red, 0.6],
  [{ ...trash, elite: true }, 3, 0.5, 0.12, white, 0],
  [boss, 4, 0.85, 0.3, white, 0],
  [explosion, 3, 0.6, 0.22, 0xffb347, 0],
  [{ type: 'static', radius: 4, ...pos }, 2, 0.4, 0.18, 0x3d8bff, 0],
  [dead, 4, 0.9, 0.5, red, 0],
  [{ type: 'dodge', angle: 0, ...pos }, 0, 0.04, 0, white, 0],
  [{ type: 'shot', entity: 1, weapon: 'rifle', angle: 0, ...pos }, 0, 0.1, 0, white, 0],
  [{ type: 'propBreak', kind: 'crate#1', ...pos }, 0, 0.12, 0, white, 0],
  [{ type: 'exitOpen', ...pos }, 0, 0.2, 0.12, 0x18e0d0, 0],
];
test.each(cases)('feedback row %j', (event, hitStop, shake, amount, color, pulse) => {
  expect(feedbackFor([event], false)).toEqual({ hitStop, shake, flash: { amount, color }, pulse });
});
test('killing hit and ordinary death give one impulse', () => {
  expect(feedbackFor([{ ...hit, killed: true }, trash], false).shake).toBe(0.16);
});
test('channel maxima and flash color are independent of event order', () => {
  for (const pair of [
    [hurt, explosion],
    [explosion, hurt],
  ]) {
    expect(feedbackFor(pair, false)).toEqual({
      hitStop: 3,
      shake: 0.6,
      flash: { amount: 0.25, color: red },
      pulse: 0.6,
    });
  }
  expect(feedbackFor([dead, boss], false)).toMatchObject({ hitStop: 4, shake: 0.9 });
});
test('reduced motion caps flashes and keeps the hurt pulse', () => {
  expect(feedbackFor([boss], true)).toEqual({
    hitStop: 0,
    shake: 0,
    flash: { amount: 0.15, color: white },
    pulse: 0,
  });
  expect(feedbackFor([hurt], true)).toEqual({
    hitStop: 0,
    shake: 0,
    flash: { amount: 0.15, color: red },
    pulse: 0.6,
  });
});
test('settings migrate, clamp and round trip before independent channel scaling', () => {
  let text = '{}';
  const storage = {
    getItem: () => text,
    setItem: (_key: string, value: string) => {
      text = value;
    },
  };
  const settings = loadUiOptionsSync(storage);
  expect(settings).toMatchObject({ shakeScale: 1, flashScale: 1 });
  text = '{"shakeScale":3,"flashScale":-1,"master":0.42}';
  expect(loadUiOptionsSync(storage)).toMatchObject({ shakeScale: 1, flashScale: 0, master: 0.42 });
  expect(storeUiOptionsSync({ ...settings, shakeScale: 0.5, flashScale: 0 }, storage)).toBe(true);
  const saved = loadUiOptionsSync(storage);
  expect(feedbackFor([explosion], false, saved)).toMatchObject({ shake: 0.3, hitStop: 3 });
  expect(feedbackFor([hurt], false, saved)).toMatchObject({ flash: { amount: 0 }, pulse: 0.6, hitStop: 2 });
  expect(feedbackFor([hurt], true, { flashScale: 0.5 }).flash.amount).toBe(0.125);
});
const initial = { remaining: 0, refractory: 0 };
const frame = (state: typeof initial, elapsedSteps: number, ...events: SimEvent[]) =>
  applyFeedback(state, feedbackFor(events, false), { elapsedSteps });
test('longer freezes replace the remainder and shorter requests cannot extend them', () => {
  const first = frame(initial, 0, hurt);
  const second = frame(first, 1, explosion);
  expect(second.remaining).toBe(3);
  expect(frame(second, 0, hurt).remaining).toBe(3);
  expect(frame(second, 2.5).remaining).toBe(0.5);
});
test('runners freeze only twice in ten steps while other channels continue', () => {
  let state = initial;
  const freezes = [];
  for (let i = 0; i < 10; i++) {
    const events = i % 3 === 0 ? [hurt] : [];
    const next = frame(state, i === 0 ? 0 : 1, ...events);
    if (events.length) {
      if (next.remaining > 0) freezes.push(i);
      expect(next).toMatchObject({ shake: 0.35, flash: { amount: 0.25, color: red }, pulse: 0.6 });
    }
    state = next;
  }
  expect(freezes).toEqual([0, 9]);
});
test('boss and barrel bypass the six-step refractory period', () => {
  const hurtEnd = frame(frame(initial, 0, hurt), 2);
  expect(hurtEnd).toMatchObject({ remaining: 0, refractory: 6 });
  expect(frame(hurtEnd, 2, boss).remaining).toBe(4);
  expect(frame(hurtEnd, 2, explosion).remaining).toBe(3);
  expect(frame(hurtEnd, 5.99, hurt).remaining).toBe(0);
  expect(frame(hurtEnd, 6, hurt).remaining).toBe(2);
});

test('enabling reduced motion immediately clears a prior freeze and its cooldown', () => {
  const previous = frame(initial, 0, boss);
  expect(
    applyFeedback(previous, feedbackFor([hurt], false), { elapsedSteps: 0, reducedMotion: true }),
  ).toEqual({
    remaining: 0,
    refractory: 0,
    shake: 0,
    flash: { amount: 0.15, color: red },
    pulse: 0.6,
  });
});
