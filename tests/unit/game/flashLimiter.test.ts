import { describe, expect, test } from 'vitest';
import { createFlashLimiter, FLASH_LIMIT } from '../../../src/game/flashLimiter';

const DT = 1 / 60;
const HURT = 0xd1123f;
const AMBER = 0xffb347;

describe('full-screen flash limit', () => {
  test('Hit every step: 120 hits in 2 seconds start at most 6 flashes, 3 in any second', () => {
    const flash = createFlashLimiter();
    const startedAt: number[] = [];
    let highest = 0;
    for (let step = 0; step < 120; step++) {
      const before = flash.starts;
      flash.flash(0.22, HURT);
      if (flash.starts > before) startedAt.push(step);
      flash.update(DT, false);
      highest = Math.max(highest, flash.level);
    }
    expect(startedAt.length).toBeGreaterThan(1);
    expect(startedAt.length).toBeLessThanOrEqual(6);
    for (const s of startedAt) {
      expect(startedAt.filter((t) => t >= s && t <= s + 60).length).toBeLessThanOrEqual(3);
    }
    expect(highest).toBeLessThanOrEqual(0.22);
  });

  test('a cause that comes too early extends the running flash and never raises it', () => {
    const flash = createFlashLimiter();
    flash.flash(0.1, HURT);
    flash.update(DT, false);
    const before = flash.level;
    flash.flash(0.24, AMBER);
    flash.update(DT, false);
    expect(flash.level).toBe(before);
    expect(flash.color).toBe(HURT);
    flash.update(DT, false);
    expect(flash.level).toBeLessThan(before);
  });

  test('Hit and explosion: one frame starts one flash of at most 0.25', () => {
    const flash = createFlashLimiter();
    flash.flash(0.22, HURT);
    flash.flash(0.18, AMBER);
    flash.update(0, false);
    expect(flash.starts).toBe(1);
    expect(flash.level).toBe(0.22);
    const strong = createFlashLimiter();
    strong.flash(1, HURT);
    expect(strong.level).toBe(FLASH_LIMIT.maxOpacity);
  });

  test('a lone hit looks as before: it starts at its own strength and is gone after about 0.12 s', () => {
    const flash = createFlashLimiter();
    flash.flash(0.22, HURT);
    expect(flash.level).toBe(0.22);
    for (let i = 0; i < 8; i++) flash.update(DT, false);
    expect(flash.level).toBe(0);
  });

  test('Setting on: an explosion still flashes with 0.18 while Reduce flashing is off', () => {
    const flash = createFlashLimiter();
    flash.flash(0.18, AMBER);
    flash.update(0, false);
    expect(flash.level).toBe(0.18);
    expect(flash.color).toBe(AMBER);
  });

  test('Reduce flashing on: flash and pulse stay 0, also when it is switched on during a flash', () => {
    const flash = createFlashLimiter();
    flash.flash(0.18, AMBER);
    flash.addPulse(0.6);
    flash.update(DT, true);
    expect([flash.level, flash.pulse]).toEqual([0, 0]);
    flash.flash(0.18, AMBER);
    flash.addPulse(0.6);
    flash.update(DT, true);
    expect([flash.level, flash.pulse]).toEqual([0, 0]);
  });
});
