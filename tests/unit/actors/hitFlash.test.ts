import { describe, expect, it } from 'vitest';
import { HIT_FLASH, HitFlashes } from '../../../src/game/view/actors/hitFlash';
import { FLASH_TIME } from '../../../src/game/view/actors/tuning';

describe('light on struck enemies', () => {
  it('starts full, fades and is gone after its time', () => {
    const f = new HitFlashes();
    const a = {};
    expect(f.read(a, -1e9, 1, false)).toBe(0);
    expect(f.read(a, 1, 1, false)).toBe(1);
    expect(f.read(a, 1, 1 + FLASH_TIME / 2, false)).toBeCloseTo(0.5);
    expect(f.read(a, 1, 1 + FLASH_TIME, false)).toBeCloseTo(0);
  });

  it('a stream of hits lights one enemy at most three times a second', () => {
    const f = new HitFlashes();
    const a = {};
    let starts = 0;
    let before = 0;
    for (let i = 0; i < 60; i++) {
      const lit = f.read(a, i / 60, i / 60, false);
      if (lit > before) starts++;
      before = lit;
    }
    expect(starts).toBe(3);
  });

  it('an area hit lights six enemies, and others once those are out', () => {
    const f = new HitFlashes();
    const crowd = Array.from({ length: 20 }, () => ({}));
    const lit = (at: number) => crowd.filter((a) => f.read(a, at, at, false) > 0).length;
    expect(lit(1)).toBe(HIT_FLASH.most);
    expect(lit(1.2)).toBe(HIT_FLASH.most);
  });

  it('shows nothing with reduced flashing', () => {
    expect(new HitFlashes().read({}, 1, 1, true)).toBe(0);
  });
});
