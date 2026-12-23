import { describe, expect, test, vi } from 'vitest';
import {
  createMusicHookController,
  createNoopMusicDriver,
  type MusicIntensityState,
  type MusicLoopDriver,
} from '../../../src/engine/audio/musicHook';
import {
  computeZoneTensionInto,
  createZoneTensionState,
  type ZoneTensionInput,
} from '../../../src/sim/systems/zoneTension';

const computeZoneTension = (input: ZoneTensionInput) =>
  computeZoneTensionInto(input, createZoneTensionState());

describe('Within-Zone Tension Director', () => {
  test.each([3, 4, 5])(
    'escalates baseline tension strictly monotonically across a %i-floor zone',
    (totalFloors) => {
      const baselines = Array.from({ length: totalFloors }, (_, idx) => {
        const floorIndex = idx + 1;
        return computeZoneTension({
          floorIndex,
          totalFloors,
          clearanceRatio: 0,
          remainingHostiles: 20,
          awakeEnemies: 0,
          bossState: 'dormant',
        });
      });

      expect(baselines[0]?.band).toBe('recon');
      expect(baselines[0]?.tension).toBeGreaterThanOrEqual(0.15);
      expect(baselines[0]?.tension).toBeLessThanOrEqual(0.3);

      expect(baselines[1]?.band).toBe('escalating');
      expect(baselines[1]?.tension).toBeGreaterThanOrEqual(0.3);
      expect(baselines[1]?.tension).toBeLessThanOrEqual(0.48);

      for (let i = 2; i < totalFloors - 1; i++) {
        expect(baselines[i]?.band).toBe('compressed');
        expect(baselines[i]?.tension).toBeGreaterThanOrEqual(0.48);
        expect(baselines[i]?.tension).toBeLessThanOrEqual(0.72);
      }

      const finalFloor = baselines[totalFloors - 1];
      expect(finalFloor?.band).toBe('compressed');
      expect(finalFloor?.tension).toBeGreaterThanOrEqual(0.72);
      expect(finalFloor?.tension).toBeLessThanOrEqual(0.88);

      for (let i = 1; i < baselines.length; i++) {
        const prev = baselines[i - 1];
        const curr = baselines[i];
        expect(prev).toBeDefined();
        expect(curr).toBeDefined();
        if (!prev || !curr) continue;
        expect(curr.tension).toBeGreaterThan(prev.tension);
        expect(curr.visualHints.fogDensityMult).toBeGreaterThan(prev.visualHints.fogDensityMult);
        expect(curr.audioHints.subBassRumble).toBeGreaterThan(prev.audioHints.subBassRumble);
        expect(curr.audioHints.ventPressure).toBeGreaterThan(prev.audioHints.ventPressure);
      }
    },
  );

  test('applies straggler (<= 5 hostiles) pre-climax compression on the final floor', () => {
    const midClearance = computeZoneTension({
      floorIndex: 4,
      totalFloors: 4,
      clearanceRatio: 0.7,
      remainingHostiles: 10,
      awakeEnemies: 0,
      bossState: 'dormant',
    });

    const fiveLeft = computeZoneTension({
      floorIndex: 4,
      totalFloors: 4,
      clearanceRatio: 0.7,
      remainingHostiles: 5,
      awakeEnemies: 0,
      bossState: 'dormant',
    });

    const oneLeft = computeZoneTension({
      floorIndex: 4,
      totalFloors: 4,
      clearanceRatio: 0.95,
      remainingHostiles: 1,
      awakeEnemies: 1,
      bossState: 'dormant',
    });

    expect(midClearance.band).toBe('compressed');
    expect(fiveLeft.band).toBe('compressed');
    expect(oneLeft.band).toBe('compressed');
    expect(fiveLeft.tension).toBeGreaterThan(midClearance.tension);
    expect(oneLeft.tension).toBeGreaterThan(fiveLeft.tension);
    expect(oneLeft.tension).toBeLessThanOrEqual(0.88);
    expect(oneLeft.visualHints.climaxPowerDip).toBe(false);
    expect(oneLeft.audioHints.alarmActive).toBe(false);
  });

  test('reaches peak tension (0.95..1.00) during Boss Telegraph and Boss Active, peaking on Phase 3', () => {
    const telegraph = computeZoneTension({
      floorIndex: 4,
      totalFloors: 4,
      clearanceRatio: 1,
      remainingHostiles: 0,
      awakeEnemies: 0,
      bossState: 'telegraphing',
    });

    expect(telegraph.band).toBe('boss_telegraph');
    expect(telegraph.tension).toBe(0.95);
    expect(telegraph.visualHints.climaxPowerDip).toBe(true);
    expect(telegraph.audioHints.alarmActive).toBe(true);

    const p1 = computeZoneTension({
      floorIndex: 4,
      totalFloors: 4,
      clearanceRatio: 1,
      remainingHostiles: 0,
      awakeEnemies: 1,
      bossState: 'boss_active',
      bossPhase: 1,
    });
    const p2 = computeZoneTension({
      floorIndex: 4,
      totalFloors: 4,
      clearanceRatio: 1,
      remainingHostiles: 0,
      awakeEnemies: 1,
      bossState: 'boss_active',
      bossPhase: 2,
    });
    const p3 = computeZoneTension({
      floorIndex: 4,
      totalFloors: 4,
      clearanceRatio: 1,
      remainingHostiles: 0,
      awakeEnemies: 1,
      bossState: 'boss_active',
      bossPhase: 3,
    });

    expect(p1.band).toBe('boss_climax');
    expect(p2.band).toBe('boss_climax');
    expect(p3.band).toBe('boss_climax');

    expect(p1.tension).toBeGreaterThanOrEqual(0.96);
    expect(p2.tension).toBeGreaterThan(p1.tension);
    expect(p3.tension).toBeGreaterThan(p2.tension);
    expect(p3.tension).toBe(1);
    expect(p3.audioHints.alarmActive).toBe(false);
  });

  test('drops to Extraction Relief (0.20) after boss defeat', () => {
    const relief = computeZoneTension({
      floorIndex: 5,
      totalFloors: 5,
      clearanceRatio: 1,
      remainingHostiles: 0,
      awakeEnemies: 0,
      bossState: 'defeated',
      bossPhase: 3,
    });

    expect(relief.band).toBe('extraction_relief');
    expect(relief.tension).toBe(0.2);
    expect(relief.visualHints.climaxPowerDip).toBe(false);
    expect(relief.audioHints.alarmActive).toBe(false);
  });

  test('is strictly deterministic for identical inputs', () => {
    const input = {
      floorIndex: 3,
      totalFloors: 5,
      clearanceRatio: 0.42,
      remainingHostiles: 4,
      awakeEnemies: 2,
      bossState: 'dormant' as const,
    };
    expect(computeZoneTension(input)).toEqual(computeZoneTension(input));
  });
});

describe('MusicHookController', () => {
  test('defaults to silent no-op driver and dispatches updates when hot-swapped', () => {
    const controller = createMusicHookController();
    const initialDriver = controller.getDriver();
    expect(initialDriver).toBeDefined();

    const reconState: MusicIntensityState = {
      band: 'recon',
      tension: 0.18,
      floorIndex: 1,
      totalFloors: 4,
      bossActive: false,
      bossPhase: 1,
    };

    expect(() => controller.update(reconState)).not.toThrow();
    expect(controller.getLastState()).toEqual(reconState);

    const noop = createNoopMusicDriver();
    expect(() => {
      noop.update(reconState);
      noop.dispose();
    }).not.toThrow();

    const updateSpy = vi.fn();
    const disposeSpy = vi.fn();
    const customDriver: MusicLoopDriver = {
      update: updateSpy,
      dispose: disposeSpy,
    };

    controller.setDriver(customDriver);
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenLastCalledWith(reconState);

    const climaxState: MusicIntensityState = {
      band: 'boss_climax',
      tension: 1,
      floorIndex: 4,
      totalFloors: 4,
      bossActive: true,
      bossPhase: 3,
    };
    controller.update(climaxState);

    expect(updateSpy).toHaveBeenCalledTimes(2);
    expect(updateSpy).toHaveBeenLastCalledWith(climaxState);

    controller.dispose();
    expect(disposeSpy).toHaveBeenCalledTimes(1);
    expect(controller.getLastState()).toBeNull();
  });
});
