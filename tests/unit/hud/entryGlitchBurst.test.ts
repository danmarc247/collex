import { describe, expect, test, vi } from 'vitest';
import { ORBITAL_GLITCH_PALETTE } from '../../../src/engine/orbitalGlitchVariants';
import {
  createEntryGlitchBurst,
  ENTRY_BURST_MAX_MS,
  ENTRY_BURST_MIN_MS,
  ENTRY_GLITCH_EFFECTS,
  renderEntryGlitchBurst,
  rollEntryGlitchBurst,
} from '../../../src/game/overlays/entryGlitchBurst';

const APPROVED = new Set<string>(Object.values(ORBITAL_GLITCH_PALETTE));

function makeStubCtx() {
  const colors = new Set<string>();
  let ops = 0;
  let fillStyleVal = '';
  let strokeStyleVal = '';
  const ctx = {
    get fillStyle() {
      return fillStyleVal;
    },
    set fillStyle(v: string) {
      fillStyleVal = v;
      if (v) colors.add(v);
    },
    get strokeStyle() {
      return strokeStyleVal;
    },
    set strokeStyle(v: string) {
      strokeStyleVal = v;
      if (v) colors.add(v);
    },
    lineWidth: 1,
    globalAlpha: 1,
    fillRect: vi.fn(() => {
      ops++;
    }),
    beginPath: vi.fn(),
    arc: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(() => {
      ops++;
    }),
    save: vi.fn(),
    restore: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, colors, count: () => ops };
}

describe('entryGlitchBurst', () => {
  test('rolls 2 or 3 distinct short effects with no back-to-back repeat and capped duration', () => {
    const burst = createEntryGlitchBurst();
    const seen = new Set<string>();
    let prev = '';
    for (let i = 0; i < 40; i++) {
      rollEntryGlitchBurst(burst, 7331, i, 1200);
      expect(burst.count === 2 || burst.count === 3).toBe(true);
      expect(burst.durationMs).toBeGreaterThanOrEqual(ENTRY_BURST_MIN_MS);
      expect(burst.durationMs).toBeLessThanOrEqual(ENTRY_BURST_MAX_MS);
      expect(burst.signature).not.toBe(prev);
      const picked = burst.effects.slice(0, burst.count);
      expect(new Set(picked).size).toBe(burst.count);
      for (const e of picked) seen.add(e);
      prev = burst.signature;
    }
    expect(seen.size).toBe(ENTRY_GLITCH_EFFECTS.length);
  });

  test('clamps burst duration when overlay duration is shorter', () => {
    const burst = createEntryGlitchBurst();
    rollEntryGlitchBurst(burst, 42, 0, 120);
    expect(burst.durationMs).toBeLessThanOrEqual(120);
  });

  test('every effect draws only approved palette colors during the brief window and draws nothing after', () => {
    const burst = createEntryGlitchBurst();
    for (const effect of ENTRY_GLITCH_EFFECTS) {
      burst.seed = 9001;
      burst.durationMs = 220;
      burst.count = 1;
      burst.effects[0] = effect;
      burst.signature = effect;

      const active = makeStubCtx();
      renderEntryGlitchBurst(active.ctx, 1280, 720, 45, ORBITAL_GLITCH_PALETTE.industrialCyan, burst);
      expect(active.count()).toBeGreaterThan(0);
      for (const c of active.colors) expect(APPROVED.has(c)).toBe(true);

      const done = makeStubCtx();
      renderEntryGlitchBurst(done.ctx, 1280, 720, 220, ORBITAL_GLITCH_PALETTE.industrialCyan, burst);
      expect(done.count()).toBe(0);
    }
  });
});
