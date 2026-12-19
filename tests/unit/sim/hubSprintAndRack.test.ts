import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CalibrationPulseSchema,
  calibrateWeaponClass,
  countUnlockedWeapons,
  createCalibrationPulse,
  createWeaponRackState,
  getWeaponCalibration,
  isWeaponUnlocked,
  listWeaponRackSlots,
  MAX_RACK_CALIBRATION,
  MIN_RACK_CALIBRATION,
  parseWeaponRack,
  parseWeaponRackOrDefault,
  SECTOR01_WEAPON_CLASSES,
  serializeWeaponRack,
  unlockWeaponClass,
  WeaponRackSchema,
} from '../../../src/sim/items/weaponRack';
import {
  cancelSprintGate,
  containsPoint,
  createSprintGate,
  DEFAULT_SPRINT_GATE_CONFIG,
  finishSprintGate,
  formatSprintLedText,
  resetSprintGate,
  SPRINT_STEP_S,
  SPRINT_TICK_HZ,
  startSprintGate,
  stepSprintGate,
  TRACTION_SURFACE_META,
  TRACTION_SURFACES,
  tractionMetaAt,
} from '../../../src/sim/systems/hubSprintGate';

describe('Pure sim constraints for hubSprintGate and weaponRack', () => {
  it('contains zero Three.js, DOM, Math.random, or Date.now references', () => {
    const files = [
      resolve(process.cwd(), 'src/sim/systems/hubSprintGate.ts'),
      resolve(process.cwd(), 'src/sim/items/weaponRack.ts'),
    ];
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      expect(src).not.toMatch(/from\s+['"]three/);
      expect(src).not.toMatch(/\b(window|document|HTMLElement)\b/);
      expect(src).not.toMatch(/Math\.random\s*\(/);
      expect(src).not.toMatch(/Date\.now\s*\(/);
    }
  });
});

describe('Hub Locomotion Sprint Gate (src/sim/systems/hubSprintGate.ts)', () => {
  it('exposes metadata for all 4 traction surface strips with expected physics characteristics', () => {
    expect(TRACTION_SURFACES).toEqual(['concrete', 'wet_asphalt', 'cyan_paint', 'ferrofluid']);

    const concrete = TRACTION_SURFACE_META.concrete;
    const wetAsphalt = TRACTION_SURFACE_META.wet_asphalt;
    const cyanPaint = TRACTION_SURFACE_META.cyan_paint;
    const ferrofluid = TRACTION_SURFACE_META.ferrofluid;

    // Dry concrete: baseline zero-overshoot stop
    expect(concrete.speedMult).toBe(1.0);
    expect(concrete.decelMult).toBe(1.0);
    expect(concrete.dragFactor).toBe(0);
    expect(concrete.foley).toBe('dry');

    // Wet asphalt: subtle sliding momentum (lower deceleration, mild drag)
    expect(wetAsphalt.decelMult).toBeLessThan(concrete.decelMult);
    expect(wetAsphalt.dragFactor).toBeGreaterThan(0);
    expect(wetAsphalt.foley).toBe('wet');

    // Cyan paint: marked speed and acceleration boost
    expect(cyanPaint.speedMult).toBeGreaterThan(concrete.speedMult);
    expect(cyanPaint.accelMult).toBeGreaterThan(concrete.accelMult);
    expect(cyanPaint.foley).toBe('slick');

    // Ochre ferrofluid: increased drag, reduced speed, squelch foley
    expect(ferrofluid.speedMult).toBeLessThan(concrete.speedMult);
    expect(ferrofluid.dragFactor).toBeGreaterThan(wetAsphalt.dragFactor);
    expect(ferrofluid.foley).toBe('squelch');

    // Coordinate lookup matches each zone and returns null outside the lane
    expect(tractionMetaAt(13, 14)?.id).toBe('concrete');
    expect(tractionMetaAt(18, 14)?.id).toBe('wet_asphalt');
    expect(tractionMetaAt(23, 14)?.id).toBe('cyan_paint');
    expect(tractionMetaAt(28, 14)?.id).toBe('ferrofluid');
    expect(tractionMetaAt(0, 0)).toBeNull();
  });

  it('transitions idle -> running -> finished deterministically across fixed ticks and updates LED best record', () => {
    expect(SPRINT_TICK_HZ).toBe(60);
    expect(SPRINT_STEP_S).toBeCloseTo(1 / 60, 12);

    let state = createSprintGate();
    expect(state.phase).toBe('idle');
    expect(state.elapsedTicks).toBe(0);
    expect(state.bestTicks).toBeNull();
    expect(state.ledDisplayText).toBe('BEST: --');

    // Idle steps outside entry gate do not start the timer
    let res = stepSprintGate(state, { x: 5, z: 14 });
    state = res.state;
    expect(state.phase).toBe('idle');
    expect(state.tick).toBe(1);
    expect(res.events).toEqual([]);

    // Stepping into entry gate starts the sprint timer
    res = stepSprintGate(state, { x: 10.5, z: 14 });
    state = res.state;
    expect(state.phase).toBe('running');
    expect(state.startTick).toBe(2);
    expect(state.elapsedTicks).toBe(0);
    expect(res.events).toEqual([{ type: 'sprintStart', startTick: 2 }]);

    // Traverse each of the 4 surface zones (10 ticks per surface = 40 ticks)
    const samplePoints = [
      { x: 13, z: 14, ticks: 10 }, // concrete
      { x: 18, z: 14, ticks: 10 }, // wet_asphalt
      { x: 23, z: 14, ticks: 10 }, // cyan_paint
      { x: 28, z: 14, ticks: 10 }, // ferrofluid
    ];
    for (const seg of samplePoints) {
      for (let i = 0; i < seg.ticks; i++) {
        res = stepSprintGate(state, { x: seg.x, z: seg.z });
        state = res.state;
        expect(state.phase).toBe('running');
        expect(res.events).toEqual([]);
      }
    }
    expect(state.elapsedTicks).toBe(40);
    expect(state.surfaceTicks).toEqual({
      concrete: 10,
      wet_asphalt: 10,
      cyan_paint: 10,
      ferrofluid: 10,
    });

    // Cross exit gate on tick 41
    res = stepSprintGate(state, { x: 31, z: 14 });
    state = res.state;
    expect(state.phase).toBe('finished');
    expect(state.elapsedTicks).toBe(41);
    expect(state.lastRunTicks).toBe(41);
    expect(state.bestTicks).toBe(41);
    expect(state.runCount).toBe(1);
    expect(state.ledDisplayText).toBe(formatSprintLedText(41));
    expect(res.events).toEqual([
      { type: 'sprintBestUpdated', previousBestTicks: null, bestTicks: 41 },
      {
        type: 'sprintFinish',
        elapsedTicks: 41,
        bestTicks: 41,
        isNewBest: true,
        surfaceTicks: { concrete: 10, wet_asphalt: 10, cyan_paint: 10, ferrofluid: 11 },
      },
    ]);
  });

  it('updates best-tick score only when a completed run beats the previous minimum', () => {
    let state = createSprintGate(30);
    expect(state.bestTicks).toBe(30);
    expect(state.ledDisplayText).toBe('BEST: 30T (0.50s)');

    // Slower run (35 ticks): bestTicks stays 30
    state = startSprintGate(state).state;
    for (let i = 0; i < 35; i++) {
      state = stepSprintGate(state, { x: 23, z: 14 }).state;
    }
    const slowFinish = finishSprintGate(state);
    state = slowFinish.state;
    expect(state.lastRunTicks).toBe(35);
    expect(state.bestTicks).toBe(30);
    expect(slowFinish.events).toEqual([
      {
        type: 'sprintFinish',
        elapsedTicks: 35,
        bestTicks: 30,
        isNewBest: false,
        surfaceTicks: { concrete: 0, wet_asphalt: 0, cyan_paint: 35, ferrofluid: 0 },
      },
    ]);

    // Faster run (24 ticks): bestTicks updates to 24
    state = startSprintGate(state).state;
    for (let i = 0; i < 24; i++) {
      state = stepSprintGate(state, { x: 23, z: 14 }).state;
    }
    const fastFinish = finishSprintGate(state);
    state = fastFinish.state;
    expect(state.lastRunTicks).toBe(24);
    expect(state.bestTicks).toBe(24);
    expect(state.ledDisplayText).toBe('BEST: 24T (0.40s)');
    expect(fastFinish.events).toEqual([
      { type: 'sprintBestUpdated', previousBestTicks: 30, bestTicks: 24 },
      {
        type: 'sprintFinish',
        elapsedTicks: 24,
        bestTicks: 24,
        isNewBest: true,
        surfaceTicks: { concrete: 0, wet_asphalt: 0, cyan_paint: 24, ferrofluid: 0 },
      },
    ]);
  });

  it('supports clean cancel, out-of-bounds cancel, and reset with or without best preservation', () => {
    // Manual cancel via step input
    let state = createSprintGate(25);
    state = stepSprintGate(state, { x: 10.5, z: 14 }).state;
    for (let i = 0; i < 8; i++) {
      state = stepSprintGate(state, { x: 13, z: 14 }).state;
    }
    expect(state.phase).toBe('running');
    expect(state.elapsedTicks).toBe(8);

    const cancelled = stepSprintGate(state, { x: 13, z: 14, cancel: true });
    expect(cancelled.state.phase).toBe('idle');
    expect(cancelled.state.elapsedTicks).toBe(0);
    expect(cancelled.state.bestTicks).toBe(25);
    expect(cancelled.events).toEqual([{ type: 'sprintCancel', reason: 'manual', elapsedTicks: 8 }]);

    // Out-of-bounds auto-cancel preserves best record
    state = stepSprintGate(cancelled.state, { x: 10.5, z: 14 }).state;
    state = stepSprintGate(state, { x: 13, z: 14 }).state;
    const oob = stepSprintGate(state, { x: 50, z: 50 });
    expect(oob.state.phase).toBe('idle');
    expect(oob.state.elapsedTicks).toBe(0);
    expect(oob.state.bestTicks).toBe(25);
    expect(oob.events).toEqual([{ type: 'sprintCancel', reason: 'out_of_bounds', elapsedTicks: 2 }]);

    // Explicit reset with preserveBest: false wipes the best record
    const startedAgain = startSprintGate(oob.state).state;
    const wiped = resetSprintGate(startedAgain, { preserveBest: false });
    expect(wiped.state.phase).toBe('idle');
    expect(wiped.state.bestTicks).toBeNull();
    expect(wiped.state.ledDisplayText).toBe('BEST: --');
    expect(wiped.events).toEqual([{ type: 'sprintCancel', reason: 'reset', elapsedTicks: 0 }]);

    // Cancelling while already idle emits no events
    const idleCancel = cancelSprintGate(wiped.state);
    expect(idleCancel.events).toEqual([]);
    expect(containsPoint(DEFAULT_SPRINT_GATE_CONFIG.entryGate, 10.5, 14)).toBe(true);
  });

  it('produces identical trajectories and outputs across repeated deterministic runs', () => {
    const inputs = [
      { x: 10.5, z: 14 },
      { x: 13, z: 14 },
      { x: 18, z: 14 },
      { x: 23, z: 14 },
      { x: 28, z: 14 },
      { x: 31, z: 14 },
    ];
    const runOnce = () => {
      let s = createSprintGate();
      const allEvents = [];
      for (const input of inputs) {
        const res = stepSprintGate(s, input);
        s = res.state;
        allEvents.push(...res.events);
      }
      return { state: s, events: allEvents };
    };
    expect(runOnce()).toEqual(runOnce());
  });
});

describe('Physical Weapon Rack Unlock & Calibration Tracker (src/sim/items/weaponRack.ts)', () => {
  it('tracks all 5 Sector 01 weapon classes with clean defaults', () => {
    expect(SECTOR01_WEAPON_CLASSES).toEqual(['halberd', 'baton', 'shotgun', 'rifle', 'proptool']);
    expect(MIN_RACK_CALIBRATION).toBe(0);
    expect(MAX_RACK_CALIBRATION).toBe(15);

    const state = createWeaponRackState();
    expect(countUnlockedWeapons(state)).toBe(0);
    for (const weaponClass of SECTOR01_WEAPON_CLASSES) {
      expect(isWeaponUnlocked(state, weaponClass)).toBe(false);
      expect(getWeaponCalibration(state, weaponClass)).toBe(0);
    }

    const slots = listWeaponRackSlots(state);
    expect(slots).toHaveLength(5);
    expect(slots.map((s) => s.weaponClass)).toEqual([...SECTOR01_WEAPON_CLASSES]);
    expect(slots.every((s) => s.maxCalibration === 15 && !s.unlocked && s.calibration === 0)).toBe(true);
  });

  it('validates via WeaponRackSchema with backward-compatible defaults and rejects out-of-range calibration', () => {
    // Missing object / empty object defaults all 5 weapons cleanly
    expect(WeaponRackSchema.parse(undefined)).toEqual(createWeaponRackState());
    expect(WeaponRackSchema.parse({})).toEqual(createWeaponRackState());
    expect(parseWeaponRack(undefined)).toEqual(createWeaponRackState());
    expect(parseWeaponRack(null)).toEqual(createWeaponRackState());

    // Partial legacy save missing newer weapon classes (e.g. proptool) or calibration map
    const partial = parseWeaponRack({
      unlocked: { halberd: true, shotgun: true },
      calibration: { halberd: 4 },
    });
    expect(partial).toEqual({
      unlocked: {
        halberd: true,
        baton: false,
        shotgun: true,
        rifle: false,
        proptool: false,
      },
      calibration: {
        halberd: 4,
        baton: 0,
        shotgun: 0,
        rifle: 0,
        proptool: 0,
      },
    });

    // Out-of-range or non-integer calibration values fail validation
    expect(WeaponRackSchema.safeParse({ calibration: { halberd: 16 } }).success).toBe(false);
    expect(WeaponRackSchema.safeParse({ calibration: { baton: -1 } }).success).toBe(false);
    expect(WeaponRackSchema.safeParse({ calibration: { rifle: 2.5 } }).success).toBe(false);
    expect(parseWeaponRack({ calibration: { proptool: 99 } })).toBeNull();
    expect(parseWeaponRackOrDefault({ calibration: { proptool: 99 } })).toEqual(createWeaponRackState());
  });

  it('unlocks weapon classes idempotently without mutating prior state', () => {
    const initial = createWeaponRackState();
    const first = unlockWeaponClass(initial, 'halberd', 120);
    expect(first.changed).toBe(true);
    expect(first.event).toEqual({
      type: 'weaponUnlock',
      weaponClass: 'halberd',
      newlyUnlocked: true,
      tick: 120,
    });
    expect(isWeaponUnlocked(first.state, 'halberd')).toBe(true);
    expect(isWeaponUnlocked(initial, 'halberd')).toBe(false);

    // Second unlock of the same weapon class is idempotent
    const duplicate = unlockWeaponClass(first.state, 'halberd', 125);
    expect(duplicate.changed).toBe(false);
    expect(duplicate.event).toEqual({
      type: 'weaponUnlock',
      weaponClass: 'halberd',
      newlyUnlocked: false,
      tick: 125,
    });
    expect(countUnlockedWeapons(duplicate.state)).toBe(1);
  });

  it('calibrates weapons deterministically in [0, 15] and emits validated CalibrationPulseEvent payloads', () => {
    let state = createWeaponRackState({ unlocked: { rifle: true } });

    // Gate on unlock when requireUnlocked is enabled
    const lockedAttempt = calibrateWeaponClass(state, 'proptool', 1, { requireUnlocked: true });
    expect(lockedAttempt.upgraded).toBe(false);
    expect(lockedAttempt.pulse).toBeNull();
    expect(lockedAttempt.reason).toBe('locked');

    // Step-by-step upgrade up to 15
    for (let step = 1; step <= 13; step++) {
      const res = calibrateWeaponClass(state, 'rifle', 1, { tick: step * 10, requireUnlocked: true });
      expect(res.upgraded).toBe(true);
      expect(res.pulse).not.toBeNull();
      const parsedPulse = CalibrationPulseSchema.parse(res.pulse);
      expect(parsedPulse).toEqual({
        type: 'calibrationPulse',
        weaponClass: 'rifle',
        previousLevel: step - 1,
        newLevel: step,
        delta: 1,
        maxCalibration: 15,
        atMax: false,
        tick: step * 10,
      });
      state = res.state;
    }
    expect(getWeaponCalibration(state, 'rifle')).toBe(13);

    // Multi-step upgrade clamps cleanly at 15 and sets atMax: true
    const capped = calibrateWeaponClass(state, 'rifle', 5, { tick: 200 });
    expect(capped.upgraded).toBe(true);
    expect(getWeaponCalibration(capped.state, 'rifle')).toBe(15);
    expect(capped.pulse).toEqual({
      type: 'calibrationPulse',
      weaponClass: 'rifle',
      previousLevel: 13,
      newLevel: 15,
      delta: 2,
      maxCalibration: 15,
      atMax: true,
      tick: 200,
    });
    expect(CalibrationPulseSchema.safeParse(capped.pulse).success).toBe(true);

    // Further calibration at cap rejects with 'at_max'
    const overCap = calibrateWeaponClass(capped.state, 'rifle', 1, { tick: 210 });
    expect(overCap.upgraded).toBe(false);
    expect(overCap.pulse).toBeNull();
    expect(overCap.reason).toBe('at_max');

    // Invalid steps reject cleanly
    const badSteps = calibrateWeaponClass(state, 'rifle', 0);
    expect(badSteps.upgraded).toBe(false);
    expect(badSteps.reason).toBe('invalid_steps');

    // Direct pulse builder rejects out-of-range levels
    expect(() => createCalibrationPulse('baton', 15, 16, 1)).toThrow();
    expect(createCalibrationPulse('baton', 0, 3, 42)).toEqual({
      type: 'calibrationPulse',
      weaponClass: 'baton',
      previousLevel: 0,
      newLevel: 3,
      delta: 3,
      maxCalibration: 15,
      atMax: false,
      tick: 42,
    });

    // Plain JSON round-trip serialization
    const serialized = serializeWeaponRack(capped.state);
    expect(parseWeaponRack(JSON.parse(JSON.stringify(serialized)))).toEqual(capped.state);
  });
});
