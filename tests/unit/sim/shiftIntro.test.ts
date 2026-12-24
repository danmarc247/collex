import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  advanceShiftIntro,
  createShiftIntro,
  SHIFT_INTRO_BEATS,
  SHIFT_INTRO_EVENTS,
  SHIFT_INTRO_STATES,
  type ShiftIntroEvent,
  snapshotShiftIntro,
} from '../../../src/sim/world/shiftIntro';

const BANNED_FILM_TERMS =
  /\b(movie|film|director|greenroom|gaffer|take|cut|audience|actor|cast|rehearsal|script|soundstage|clapper|backstage|cinema)\b/i;

describe('Shift Cycle 01 First-Hub Intro (src/sim/world/shiftIntro.ts)', () => {
  it('advances deterministically through all 5 beats in exact order', () => {
    const initial = createShiftIntro();
    const s0 = snapshotShiftIntro(initial);
    expect(s0.beat).toBe('arrival_lift');
    expect(s0.stepIndex).toBe(0);
    expect(s0.totalSteps).toBe(4);
    expect(s0.complete).toBe(false);
    expect(s0.skipped).toBe(false);
    expect(s0.transitionCount).toBe(0);
    expect(s0.expectedEvent).toBe('arrived');
    expect(s0.targetOperator).toBeNull();
    expect(s0.history).toEqual(['arrival_lift']);

    const afterArrived = advanceShiftIntro(initial, 'arrived');
    const s1 = snapshotShiftIntro(afterArrived);
    expect(s1.beat).toBe('kroll_briefing');
    expect(s1.stepIndex).toBe(1);
    expect(s1.complete).toBe(false);
    expect(s1.skipped).toBe(false);
    expect(s1.transitionCount).toBe(1);
    expect(s1.expectedEvent).toBe('talked_kroll');
    expect(s1.targetOperator).toBe('telemetry_archivist');
    expect(s1.history).toEqual(['arrival_lift', 'kroll_briefing']);

    const afterKroll = advanceShiftIntro(afterArrived, 'talked_kroll');
    const s2 = snapshotShiftIntro(afterKroll);
    expect(s2.beat).toBe('gear_draw');
    expect(s2.stepIndex).toBe(2);
    expect(s2.complete).toBe(false);
    expect(s2.skipped).toBe(false);
    expect(s2.transitionCount).toBe(2);
    expect(s2.expectedEvent).toBe('equipped_or_drawn');
    expect(s2.targetOperator).toBe('quartermaster');
    expect(s2.history).toEqual(['arrival_lift', 'kroll_briefing', 'gear_draw']);

    const afterGear = advanceShiftIntro(afterKroll, 'equipped_or_drawn');
    const s3 = snapshotShiftIntro(afterGear);
    expect(s3.beat).toBe('gate_deploy');
    expect(s3.stepIndex).toBe(3);
    expect(s3.complete).toBe(false);
    expect(s3.skipped).toBe(false);
    expect(s3.transitionCount).toBe(3);
    expect(s3.expectedEvent).toBe('entered_gate');
    expect(s3.targetOperator).toBeNull();
    expect(s3.history).toEqual(['arrival_lift', 'kroll_briefing', 'gear_draw', 'gate_deploy']);

    const afterGate = advanceShiftIntro(afterGear, 'entered_gate');
    const s4 = snapshotShiftIntro(afterGate);
    expect(s4.beat).toBe('complete');
    expect(s4.stepIndex).toBe(4);
    expect(s4.complete).toBe(true);
    expect(s4.skipped).toBe(false);
    expect(s4.transitionCount).toBe(4);
    expect(s4.expectedEvent).toBeNull();
    expect(s4.targetOperator).toBeNull();
    expect(s4.history).toEqual(['arrival_lift', 'kroll_briefing', 'gear_draw', 'gate_deploy', 'complete']);
  });

  it('treats out-of-order, duplicate, and post-complete events as strict idempotent no-ops', () => {
    const orderedEvents: readonly Exclude<ShiftIntroEvent, 'skip'>[] = [
      'arrived',
      'talked_kroll',
      'equipped_or_drawn',
      'entered_gate',
    ];

    let state = createShiftIntro();

    for (let step = 0; step < orderedEvents.length; step++) {
      const expected = orderedEvents[step];
      const beforeSnap = snapshotShiftIntro(state);

      // Every non-expected progression event at this beat must be ignored.
      for (const candidate of orderedEvents) {
        if (candidate === expected) continue;
        const ignored = advanceShiftIntro(state, candidate);
        expect(ignored).toBe(state);
        expect(snapshotShiftIntro(ignored)).toEqual(beforeSnap);
      }

      if (!expected) throw new Error('expected event missing');
      const next = advanceShiftIntro(state, expected);
      expect(next).not.toBe(state);

      // Re-sending the same event immediately after advancing is a duplicate no-op.
      const duplicate = advanceShiftIntro(next, expected);
      expect(duplicate).toBe(next);
      expect(snapshotShiftIntro(duplicate)).toEqual(snapshotShiftIntro(next));

      state = next;
    }

    // Once complete, all events (including skip) are strict no-ops and preserve skipped=false.
    const completedSnap = snapshotShiftIntro(state);
    expect(completedSnap.beat).toBe('complete');
    expect(completedSnap.skipped).toBe(false);

    for (const event of SHIFT_INTRO_EVENTS) {
      const postComplete = advanceShiftIntro(state, event);
      expect(postComplete).toBe(state);
      expect(snapshotShiftIntro(postComplete)).toEqual(completedSnap);
    }
  });

  it('starts directly in complete when created with { skipIntro: true }', () => {
    const bypassed = createShiftIntro({ skipIntro: true });
    const snap = snapshotShiftIntro(bypassed);

    expect(snap.beat).toBe('complete');
    expect(snap.stepIndex).toBe(4);
    expect(snap.complete).toBe(true);
    expect(snap.skipped).toBe(true);
    expect(snap.transitionCount).toBe(0);
    expect(snap.expectedEvent).toBeNull();
    expect(snap.directive).toBe(SHIFT_INTRO_BEATS.complete.directive);
    expect(snap.history).toEqual(['complete']);

    for (const event of SHIFT_INTRO_EVENTS) {
      expect(advanceShiftIntro(bypassed, event)).toBe(bypassed);
    }

    // Explicit false behaves identically to default.
    const defaultStart = createShiftIntro({ skipIntro: false });
    expect(snapshotShiftIntro(defaultStart).beat).toBe('arrival_lift');
    expect(snapshotShiftIntro(defaultStart).skipped).toBe(false);
  });

  it('allows skipping cleanly from any non-complete beat via the skip event', () => {
    const prefixEvents: readonly Exclude<ShiftIntroEvent, 'skip'>[] = [
      'arrived',
      'talked_kroll',
      'equipped_or_drawn',
    ];

    for (let advanceCount = 0; advanceCount <= prefixEvents.length; advanceCount++) {
      let state = createShiftIntro();
      for (let i = 0; i < advanceCount; i++) {
        const ev = prefixEvents[i];
        if (!ev) throw new Error('missing prefix event');
        state = advanceShiftIntro(state, ev);
      }

      const expectedPrefixBeat = SHIFT_INTRO_STATES[advanceCount];
      expect(state.beat).toBe(expectedPrefixBeat);

      const skippedState = advanceShiftIntro(state, 'skip');
      const snap = snapshotShiftIntro(skippedState);

      expect(snap.beat).toBe('complete');
      expect(snap.stepIndex).toBe(4);
      expect(snap.complete).toBe(true);
      expect(snap.skipped).toBe(true);
      expect(snap.transitionCount).toBe(advanceCount + 1);
      expect(snap.history.at(-1)).toBe('complete');
      expect(snap.history).toHaveLength(advanceCount + 2);

      // Re-skipping is idempotent.
      expect(advanceShiftIntro(skippedState, 'skip')).toBe(skippedState);
    }
  });

  it('returns deeply frozen, timestamp-free, deterministic snapshots without Math.random or Date.now', () => {
    const randomSpy = vi.spyOn(Math, 'random');
    const dateNowSpy = vi.spyOn(Date, 'now');

    try {
      const stateA = advanceShiftIntro(createShiftIntro(), 'arrived');
      const stateB = advanceShiftIntro(createShiftIntro(), 'arrived');
      const snapA = snapshotShiftIntro(stateA);
      const snapB = snapshotShiftIntro(stateB);

      expect(snapA).toEqual(snapB);
      expect(Object.isFrozen(stateA)).toBe(true);
      expect(Object.isFrozen(stateA.history)).toBe(true);
      expect(Object.isFrozen(snapA)).toBe(true);
      expect(Object.isFrozen(snapA.history)).toBe(true);
      expect(Object.isFrozen(SHIFT_INTRO_BEATS)).toBe(true);
      expect(Object.isFrozen(SHIFT_INTRO_STATES)).toBe(true);
      expect(Object.isFrozen(SHIFT_INTRO_EVENTS)).toBe(true);

      for (const stateId of SHIFT_INTRO_STATES) {
        expect(Object.isFrozen(SHIFT_INTRO_BEATS[stateId])).toBe(true);
      }

      // Timestamp-free snapshot keys
      const keys = Object.keys(snapA).join(',').toLowerCase();
      expect(keys).not.toMatch(/time|stamp|date|clock/);
      expect(randomSpy).not.toHaveBeenCalled();
      expect(dateNowSpy).not.toHaveBeenCalled();
    } finally {
      randomSpy.mockRestore();
      dateNowSpy.mockRestore();
    }
  });

  it('uses IBM Plex Mono-ready uppercase Outpost-04 directives with zero banned film-set terms', () => {
    for (const [idx, stateId] of SHIFT_INTRO_STATES.entries()) {
      const beat = SHIFT_INTRO_BEATS[stateId];
      expect(beat.id).toBe(stateId);
      expect(beat.index).toBe(idx);
      expect(beat.code).toBe(beat.code.toUpperCase());
      expect(beat.directive.length).toBeGreaterThan(12);
      expect(beat.directive).toBe(beat.directive.toUpperCase());
      expect(beat.subtext.length).toBeGreaterThan(12);
      expect(beat.subtext).toBe(beat.subtext.toUpperCase());

      expect(BANNED_FILM_TERMS.test(beat.code)).toBe(false);
      expect(BANNED_FILM_TERMS.test(beat.directive)).toBe(false);
      expect(BANNED_FILM_TERMS.test(beat.subtext)).toBe(false);
    }

    const moduleSource = readFileSync(resolve(process.cwd(), 'src/sim/world/shiftIntro.ts'), 'utf8');
    expect(BANNED_FILM_TERMS.test(moduleSource)).toBe(false);
    expect(moduleSource).not.toMatch(/^\s*import\s+/m);
    expect(moduleSource).not.toMatch(/from\s+['"]three/);
    expect(moduleSource).not.toMatch(/\b(window|document|HTMLElement)\b/);
    expect(moduleSource).not.toContain('Math.random');
    expect(moduleSource).not.toContain('Date.now');
  });
});
