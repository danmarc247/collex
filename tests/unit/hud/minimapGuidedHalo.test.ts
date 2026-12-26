import { afterEach, describe, expect, test, vi } from 'vitest';
import { drawGuidedHalo } from '../../../src/game/hud/minimap/icons';
import { DEFAULT_MAP_TOKENS } from '../../../src/game/hud/minimap/tokens';
import { createMinimapFeed } from '../../../src/game/hudSync/minimap';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';

const liveSims: SimInternal[] = [];

afterEach(() => {
  for (const sim of liveSims.splice(0)) destroySim(sim);
});

describe('minimap guided contact halo', () => {
  test('marks the active shiftIntro contact (Kroll -> Pell -> Gate) with guided: true and tracks crew anchor', () => {
    const sim = createSim({ seed: 7, scene: 'hub', depth: 0 }) as SimInternal;
    liveSims.push(sim);

    const feed = createMinimapFeed();
    const emptyHostiles = { alive: 0, stragglers: [], stragglerCount: 0, boss: { id: -1 } };
    const player = { x: 0, z: 0 };

    const makeShiftIntro = (beat: 'kroll_briefing' | 'gear_draw' | 'complete') => ({
      beat,
      stepIndex: 0,
      complete: beat === 'complete',
      skipped: false,
      transitionCount: 0,
      history: [] as const,
    });

    // Beat 1: Kroll (supervisor)
    sim.shiftIntro = makeShiftIntro('kroll_briefing');
    feed.begin(sim, [], 1);
    feed.finish(sim, false, player, emptyHostiles, [{ id: 'kroll', x: 12.5, z: -4.25 }]);
    const krollDot = feed.dots.find((d) => d.station === 'supervisor');
    expect(krollDot?.guided).toBe(true);
    expect(krollDot?.x).toBe(12.5);
    expect(krollDot?.z).toBe(-4.25);
    expect(feed.dots.filter((d) => d.guided)).toHaveLength(1);

    // Beat 2: Pell (merchant)
    sim.shiftIntro = makeShiftIntro('gear_draw');
    feed.begin(sim, [], 0.016);
    feed.finish(sim, false, player, emptyHostiles, [{ id: 'pell', x: -3.5, z: 7.75 }]);
    const pellDot = feed.dots.find((d) => d.station === 'merchant');
    expect(pellDot?.guided).toBe(true);
    expect(pellDot?.x).toBe(-3.5);
    expect(pellDot?.z).toBe(7.75);
    expect(feed.dots.find((d) => d.station === 'supervisor')?.guided).toBeUndefined();

    // Beat 3: Complete -> no guided halo
    sim.shiftIntro = makeShiftIntro('complete');
    feed.begin(sim, [], 0.016);
    feed.finish(sim, false, player, emptyHostiles);
    expect(feed.dots.some((d) => d.guided)).toBe(false);
  });

  test('drawGuidedHalo renders both glow fill and pulsing outer ring', () => {
    const arc = vi.fn();
    const fill = vi.fn();
    const stroke = vi.fn();
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      arc,
      fill,
      stroke,
      fillStyle: '',
      strokeStyle: '',
      globalAlpha: 1,
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;

    drawGuidedHalo(ctx, 40, 60, 0.5, DEFAULT_MAP_TOKENS);
    expect(arc).toHaveBeenCalledTimes(2);
    expect(fill).toHaveBeenCalledTimes(1);
    expect(stroke).toHaveBeenCalledTimes(1);
  });
});
