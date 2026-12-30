import { describe, expect, test } from 'vitest';
import { type AttackLockInput, createAttackLock, type LockTarget } from '../../../src/game/attackLock';

const foe = (id: number, x: number, z = 0): LockTarget => ({ id, x, z });
const frame = (over: Partial<AttackLockInput>): AttackLockInput => ({
  held: true,
  pressed: false,
  stand: false,
  hover: null,
  cursor: { x: 0, z: 0 },
  hero: { x: 0, z: 0 },
  reach: 2,
  enemies: [],
  ...over,
});

describe('A held attack keeps its target', () => {
  test('Cursor slips off: the locked enemy stays the target, also over another enemy', () => {
    const lock = createAttackLock();
    const a = foe(1, 1.5);
    const b = foe(2, -1.5);
    lock.update(frame({ pressed: true, hover: a, enemies: [a, b] }));
    expect(lock.update(frame({ cursor: { x: 9, z: 9 }, enemies: [a, b] }))).toEqual({
      kind: 'attack',
      target: a,
    });
    expect(lock.update(frame({ hover: b, cursor: b, enemies: [a, b] }))).toEqual({
      kind: 'attack',
      target: a,
    });
  });

  test('Target dies: the enemy nearest to the cursor in reach is next, without a walking frame', () => {
    const lock = createAttackLock();
    const a = foe(1, 1.5);
    const near = foe(2, 0, 1.8);
    const other = foe(3, -1.5);
    lock.update(frame({ pressed: true, hover: a, enemies: [a, near, other] }));
    expect(lock.update(frame({ cursor: { x: 0, z: 3 }, enemies: [other, near] }))).toEqual({
      kind: 'attack',
      target: near,
    });
  });

  test('Nobody left: stand until the button goes down again', () => {
    const lock = createAttackLock();
    const a = foe(1, 1.5);
    const far = foe(2, 8);
    lock.update(frame({ pressed: true, hover: a, enemies: [a, far] }));
    expect(lock.update(frame({ enemies: [far] })).kind).toBe('stand');
    expect(lock.update(frame({ hover: far, enemies: [far] })).kind).toBe('stand');
    expect(lock.update(frame({ held: false })).kind).toBe('free');
    expect(lock.update(frame({ pressed: true, enemies: [far] })).kind).toBe('free');
  });

  test('Click on ground: the cursor decides, also when it later passes over an enemy', () => {
    const lock = createAttackLock();
    const a = foe(1, 1.5);
    expect(lock.update(frame({ pressed: true, enemies: [a] })).kind).toBe('free');
    expect(lock.update(frame({ hover: a, enemies: [a] })).kind).toBe('free');
  });

  test('a far enemy is approached; once reached it is dropped more than 3 m beyond reach', () => {
    const lock = createAttackLock();
    const at = (x: number, pressed = false) =>
      lock.update(frame({ pressed, hover: pressed ? foe(1, x) : null, enemies: [foe(1, x)] })).kind;
    expect(at(12, true)).toBe('approach');
    expect(at(9)).toBe('approach');
    expect(at(2)).toBe('attack');
    expect(at(5)).toBe('approach');
    expect(at(5.1)).toBe('stand');
  });

  test('Shift stands still: a click on open ground attacks on the spot, and so does one on a far enemy', () => {
    const lock = createAttackLock();
    const far = foe(1, 9);
    expect(lock.update(frame({ pressed: true, stand: true, cursor: { x: 9, z: 0 } }))).toEqual({
      kind: 'stand',
    });
    lock.update(frame({ held: false }));
    const onFar = { hover: far, cursor: far, enemies: [far] };
    expect(lock.update(frame({ pressed: true, stand: true, ...onFar }))).toEqual({ kind: 'stand' });
    expect(lock.update(frame(onFar))).toEqual({ kind: 'approach', target: far });
  });
});

test('a live lock stops the search before scanning the rest of the crowd', () => {
  const target = foe(13, 1);
  function* crowd() {
    yield foe(12, 1.3);
    yield target;
    throw Error('scanned beyond the live lock');
  }
  expect(createAttackLock().update(frame({ pressed: true, hover: target, enemies: crowd() }))).toEqual({
    kind: 'attack',
    target,
  });
});
