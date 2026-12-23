import { expect, test, vi } from 'vitest';
import { AILMENT_CALLOUT, AilmentCallouts } from '../../../../src/game/view/fx/ailments/callouts';
import { AILMENT_BIT, type EnemyAilmentId } from '../../../../src/shared/ailments';

const started = (entity: number, ailment: EnemyAilmentId, stacks = 1) => ({ entity, ailment, stacks });
const at = (ailments: number) => () => ({ ailments, position: { x: 1, z: 2 } });

test('an ailment that starts is named once, further stacks are not', () => {
  const c = new AilmentCallouts();
  const show = vi.fn();
  c.note(started(1, 'burn'));
  c.flush(0, at(AILMENT_BIT.burn), show);
  c.note(started(1, 'burn', 2));
  c.flush(10, at(AILMENT_BIT.burn), show);
  expect(show.mock.calls).toEqual([['burn', 1, 2]]);
});

test('cold has no callout', () => {
  const c = new AilmentCallouts();
  const show = vi.fn();
  c.note(started(1, 'cryo'));
  c.flush(0, at(AILMENT_BIT.cryo), show);
  expect(show).not.toHaveBeenCalled();
});

test('20 enemies that start to burn together give one callout, and never more than 3 show', () => {
  const c = new AilmentCallouts();
  const born: number[] = [];
  let most = 0;
  for (let step = 0; step < 240; step++) {
    const time = step / 60;
    for (let e = 0; e < 20; e++) c.note(started(e, 'burn'));
    c.flush(time, at(AILMENT_BIT.burn), () => born.push(time));
    if (step === 0) expect(born).toHaveLength(1);
    most = Math.max(most, born.filter((b) => time - b < AILMENT_CALLOUT.life).length);
  }
  expect(most).toBe(3);
});

test('one enemy gets at most one callout in 3 s', () => {
  const c = new AilmentCallouts();
  const show = vi.fn();
  for (let step = 0; step < 170; step++) {
    c.note(started(1, step % 2 ? 'burn' : 'shock'));
    c.flush(step / 60, at(AILMENT_BIT.burn | AILMENT_BIT.shock), show);
  }
  expect(show).toHaveBeenCalledTimes(1);
});

test('an ailment that a combo used up, or whose enemy died, is not named', () => {
  const c = new AilmentCallouts();
  const show = vi.fn();
  c.note(started(1, 'shock'));
  c.flush(0, at(0), show);
  c.note(started(2, 'shock'));
  c.flush(1, () => undefined, show);
  expect(show).not.toHaveBeenCalled();
});
