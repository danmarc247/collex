import { describe, expect, test } from 'vitest';
import {
  createFinale,
  type FinaleCue,
  type FinaleInput,
  type FinaleState,
  finaleAllowsAttack,
  finaleGateMissing,
  finaleNotice,
  finaleSilenceStage,
  finaleStart,
  type SilenceBeat,
  stepFinale,
} from '../../../src/sim/systems/finale';
import { FINALE } from '../../../src/sim/systems/finaleTuning';

const IDLE: FinaleInput = {
  distanceToChair: 16,
  attack: false,
  addressDone: false,
  choice: null,
  lastWords: null,
  refusalAllowed: true,
  operativesDown: 0,
  bossHealth: 1,
  bossShockwave: false,
  playerHealth: 1,
};

function run(s: FinaleState, steps: number, input: Partial<FinaleInput> = {}): FinaleCue[] {
  const cues: FinaleCue[] = [];
  for (let i = 0; i < steps; i++) cues.push(...stepFinale(s, { ...IDLE, ...input }));
  return cues;
}

const at = (start: 'ensemble' | 'sovereign') => createFinale({ start, freeRoam: false });

function atCore(input: Partial<FinaleInput> = {}): FinaleState {
  const s = at('sovereign');
  run(s, 1, { ...input, attack: true, bossHealth: 0 });
  expect(s.core).toBe(0);
  return s;
}

describe('finale: address and pivot', () => {
  test('Address by distance', () => {
    const s = createFinale({ start: 'approach', freeRoam: false });
    let step = 0;
    while (s.phase === 'approach') {
      step++;
      stepFinale(s, { ...IDLE, distanceToChair: 16 - (6 * step) / 60 });
    }
    expect(s.phase).toBe('address');
    expect(step).toBeGreaterThanOrEqual(59);
    expect(step).toBeLessThanOrEqual(61);
  });

  test('Address by time', () => {
    const s = createFinale({ start: 'approach', freeRoam: false });
    run(s, 299);
    expect(s.phase).toBe('approach');
    expect(run(s, 1)).toEqual(['address']);
    expect(s.phase).toBe('address');
  });

  test('No attack in Address', () => {
    const s = createFinale({ start: 'approach', freeRoam: false });
    run(s, 300);
    run(s, 600, { attack: true });
    expect(s.phase).toBe('address');
    expect(finaleAllowsAttack(s)).toBe(false);
    run(s, 1, { addressDone: true });
    expect(s.phase).toBe('pivot');
    run(s, 2000, { attack: true });
    expect(s.phase).toBe('pivot');
    expect(finaleAllowsAttack(s)).toBe(false);
    run(s, 1, { choice: 'raise' });
    expect(s.phase).toBe('ensemble');
    expect(finaleAllowsAttack(s)).toBe(true);
  });

  test('Refusing at the pivot is final', () => {
    const s = createFinale({ start: 'approach', freeRoam: false });
    run(s, 300);
    run(s, 1, { addressDone: true });
    run(s, 1, { choice: 'refuse' });
    expect(s.phase).toBe('silence');
    expect(run(s, 600, { attack: true })).toEqual([]); // the conversation itself goes on to the last words
    expect(s.phase).toBe('silence');
    run(s, 1, { lastWords: 'quiet' });
    expect([s.phase, s.ending, s.defeated]).toEqual(['ending', 'quiet', false]);
  });

  test('a refusal that is not allowed is ignored at the pivot', () => {
    const s = createFinale({ start: 'approach', freeRoam: false });
    run(s, 300);
    run(s, 1, { addressDone: true });
    run(s, 1, { choice: 'refuse', refusalAllowed: false });
    expect(s.phase).toBe('pivot');
  });
});

describe('finale: retry', () => {
  test('Retry after a death', () => {
    const base = { freeRoam: false, chapterTold: false, sovereignRisen: false };
    expect(finaleStart(base)).toBe('approach');
    expect(finaleStart({ ...base, chapterTold: true })).toBe('ensemble');
    expect(finaleStart({ ...base, chapterTold: true, sovereignRisen: true })).toBe('sovereign');
    expect(finaleStart({ ...base, freeRoam: true })).toBe('sovereign');
    expect(run(at('sovereign'), 2)).toEqual(['sovereign_after_death']);
    // Refusal stays possible although the pivot is not offered again.
    const s = at('ensemble');
    run(s, 480);
    expect(s.phase).toBe('silence');
  });
});

describe('finale: ensemble and sovereign', () => {
  test('Ensemble ends', () => {
    const s = at('ensemble');
    run(s, 5, { attack: true, operativesDown: 11 });
    expect(s.phase).toBe('ensemble');
    expect(run(s, 1, { attack: true, operativesDown: 12 })).toEqual(['sovereign_rises']);
    expect(s.phase).toBe('sovereign');
  });

  test('phase lines play once, at their health', () => {
    const s = at('sovereign');
    run(s, 1);
    const f = { attack: true };
    expect(run(s, 3, { ...f, bossHealth: 0.8, bossShockwave: true })).toEqual([]);
    expect(run(s, 3, { ...f, bossHealth: 0.75 })).toEqual([]);
    expect(run(s, 3, { ...f, bossHealth: 0.75, bossShockwave: true })).toEqual(['sovereign_floor_rings']);
    expect(run(s, 3, { ...f, bossHealth: 0.4 })).toEqual(['sovereign_folds_room']);
    expect(run(s, 3, { ...f, bossHealth: 0.4, playerHealth: 0.29 })).toEqual(['sovereign_player_hurt']);
    expect(run(s, 3, { ...f, bossHealth: 0.4, playerHealth: 0.2 })).toEqual([]);
  });

  test('the still lines play at 180 and 330 steps, only where refusal is allowed', () => {
    const s = at('sovereign');
    run(s, 1, { attack: true });
    expect(run(s, 179)).toEqual([]);
    expect(run(s, 1)).toEqual(['sovereign_player_still']);
    expect(run(s, 149)).toEqual([]);
    expect(run(s, 1)).toEqual(['sovereign_player_still']);
    const no = at('sovereign');
    run(no, 1);
    expect(run(no, 2000, { refusalAllowed: false })).toEqual([]);
  });
});

describe('finale: the silence trigger', () => {
  test('Eight seconds', () => {
    const s = at('ensemble');
    run(s, 479);
    expect(s.phase).toBe('ensemble');
    run(s, 1);
    expect(s.phase).toBe('silence');
  });

  test('Attack resets', () => {
    const s = at('ensemble');
    run(s, 300);
    run(s, 1, { attack: true });
    expect(s.still).toBe(0);
    run(s, 479);
    expect(s.phase).toBe('ensemble');
    run(s, 1);
    expect(s.phase).toBe('silence');
  });

  test('Not allowed', () => {
    const s = at('ensemble');
    run(s, 2000, { refusalAllowed: false });
    expect([s.phase, s.still]).toEqual(['ensemble', 0]);
  });

  test('the count carries on from the Ensemble into the Sovereign phase', () => {
    const s = at('ensemble');
    run(s, 300);
    run(s, 1, { operativesDown: 12 });
    run(s, 178, { operativesDown: 12 });
    expect(s.phase).toBe('sovereign');
    run(s, 1, { operativesDown: 12 });
    expect(s.phase).toBe('silence');
  });
});

describe('finale: silence', () => {
  test('Choice appears at 480', () => {
    const s = at('ensemble');
    run(s, 480);
    expect(run(s, 479)).toEqual([]);
    expect(run(s, 1)).toEqual(['last_words']);
    // From here on nothing takes the choice away.
    expect(run(s, 100, { attack: true })).toEqual([]);
    expect(s.phase).toBe('silence');
  });

  test('the last words know that the Sovereign stands', () => {
    const s = at('sovereign');
    run(s, 480);
    expect(run(s, 480)).toEqual(['last_words_sovereign']);
  });

  test('Attack breaks it', () => {
    for (const start of ['ensemble', 'sovereign'] as const) {
      const s = at(start);
      run(s, 480);
      run(s, 200);
      run(s, 1, { attack: true });
      expect([s.phase, s.still]).toEqual([start, 0]);
      // A second silence still reaches the last words.
      run(s, 480);
      expect(run(s, 480).length).toBe(1);
    }
  });

  test('last words given before step 480 are ignored', () => {
    const s = at('ensemble');
    run(s, 480);
    run(s, 10, { lastWords: 'quiet' });
    expect(s.ending).toBe('');
  });
});

describe('finale: "Was it enough?"', () => {
  test('An attack finishes it', () => {
    const s = atCore();
    // A swing already under way when the core opens is not an answer.
    run(s, FINALE.coreIgnoreAttackSteps, { attack: true, bossHealth: 0 });
    expect(s.phase).toBe('sovereign');
    expect(run(s, 1, { attack: true, bossHealth: 0 })).toEqual(['sovereign_down']);
    expect([s.phase, s.ending, s.defeated]).toEqual(['ending', 'renewal', true]);
  });

  test('Standing still refuses', () => {
    const s = atCore();
    run(s, 299, { bossHealth: 0 });
    expect(s.phase).toBe('sovereign');
    run(s, 1, { bossHealth: 0 });
    expect(s.phase).toBe('silence');
    expect(run(s, 480, { bossHealth: 0 })).toEqual(['last_words_sovereign']);
    run(s, 1, { lastWords: 'audit' });
    expect([s.ending, s.defeated]).toEqual(['audit', false]);
  });

  test('Changing the answer', () => {
    const s = atCore();
    run(s, 300, { bossHealth: 0 });
    expect(run(s, 1, { attack: true, bossHealth: 0 })).toEqual(['sovereign_down']);
    expect(s.ending).toBe('renewal');
  });

  test('No refusal to give', () => {
    const s = atCore({ refusalAllowed: false });
    run(s, 299, { bossHealth: 0, refusalAllowed: false });
    expect(s.phase).toBe('sovereign');
    expect(run(s, 1, { bossHealth: 0, refusalAllowed: false })).toEqual(['sovereign_down']);
    expect(s.ending).toBe('renewal');
  });

  test('the core opens once, and a long stillness before it does not cut it short', () => {
    const s = at('sovereign');
    run(s, 470);
    expect(run(s, 1, { bossHealth: 0 })).toEqual(['sovereign_core']);
    expect(run(s, 200, { bossHealth: 0 })).toEqual([]);
    expect(s.phase).toBe('sovereign');
  });
});

describe('finale: the refusal notice', () => {
  test('Told at the pivot', () => {
    const s = createFinale({ start: 'approach', freeRoam: false });
    run(s, 300);
    run(s, 1, { addressDone: true });
    expect(finaleNotice(s)).toEqual({ secondsLeft: null, attack: null });
  });

  test('Standing still by accident', () => {
    const s = at('sovereign');
    run(s, 179);
    expect(finaleNotice(s)).toBeNull();
    run(s, 1);
    expect(finaleNotice(s)).toEqual({ secondsLeft: 5, attack: 'continue' });
    run(s, 60);
    expect(finaleNotice(s)).toEqual({ secondsLeft: 4, attack: 'continue' });
    run(s, 1, { attack: true });
    expect(finaleNotice(s)).toBeNull();
  });

  test('Notice at the open core', () => {
    const s = atCore();
    expect(finaleNotice(s)).toEqual({ secondsLeft: 5, attack: 'finish' });
    run(s, 300, { bossHealth: 0 });
    expect(finaleNotice(s)).toEqual({ secondsLeft: null, attack: 'finish' });
  });

  test('No notice when refusal is not possible', () => {
    const s = at('ensemble');
    for (let i = 0; i < 2000; i++) {
      run(s, 1, { refusalAllowed: false });
      expect(finaleNotice(s)).toBeNull();
    }
    expect(finaleNotice(atCore({ refusalAllowed: false }))).toBeNull();
  });

  test('Last words', () => {
    const s = at('ensemble');
    run(s, 480);
    expect(finaleNotice(s)).toEqual({ secondsLeft: null, attack: 'continue' });
    run(s, 480);
    expect(finaleNotice(s)).toEqual({ secondsLeft: null, attack: null });
  });
});

describe('finale: free roam', () => {
  test('Standing still in free roam', () => {
    const s = createFinale({ start: 'sovereign', freeRoam: true });
    expect(run(s, 1)).toEqual(['sovereign_again']);
    for (let i = 0; i < 2000; i++) {
      expect(run(s, 1)).toEqual([]);
      expect(finaleNotice(s)).toBeNull();
    }
    expect(s.phase).toBe('sovereign');
  });

  test('Endings stay as they were', () => {
    const s = createFinale({ start: 'sovereign', freeRoam: true });
    run(s, 1);
    expect(run(s, 1, { bossHealth: 0 })).toEqual(['sovereign_core']);
    expect(run(s, 300, { bossHealth: 0 })).toEqual([]);
    expect([s.phase, s.ending, s.defeated]).toEqual(['ending', '', true]);
  });
});

describe('finale: the gate of Outpost V', () => {
  const READY = {
    freeRoam: false,
    level: 30,
    zonesCleared: ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex'],
    chapter15Told: true,
    knowledge: 90,
  };

  test('Due', () => {
    expect(finaleGateMissing(READY)).toEqual([]);
  });

  test('Not due', () => {
    expect(finaleGateMissing({ ...READY, level: 29 })).toEqual(['level']);
    expect(finaleGateMissing({ ...READY, zonesCleared: ['splintered_web', 'astrolabe_abyss'] })).toEqual([
      'synaptic_cortex',
    ]);
    expect(finaleGateMissing({ ...READY, chapter15Told: false })).toEqual(['chapter15']);
    expect(finaleGateMissing({ ...READY, knowledge: 89 })).toEqual(['knowledge']);
    expect(
      finaleGateMissing({ freeRoam: false, level: 1, zonesCleared: [], chapter15Told: false, knowledge: 0 }),
    ).toEqual(['splintered_web', 'astrolabe_abyss', 'synaptic_cortex', 'level', 'chapter15', 'knowledge']);
  });

  test('free roam opens it for good', () => {
    expect(finaleGateMissing({ ...READY, freeRoam: true, zonesCleared: [], knowledge: 0 })).toEqual([]);
  });
});

test('Same hash twice', () => {
  const play = () => {
    const s = createFinale({ start: 'approach', freeRoam: false });
    const log: string[] = [];
    for (let i = 0; i < 3600; i++) {
      const cues = stepFinale(s, {
        ...IDLE,
        attack: i % 97 === 0,
        addressDone: i > 500,
        choice: i > 510 ? 'raise' : null,
        operativesDown: Math.min(12, Math.floor(i / 100)),
        bossHealth: Math.max(0, 1 - i / 2500),
      });
      log.push(...cues, JSON.stringify(s));
    }
    return log;
  };
  expect(play()).toEqual(play());
});

test('attacks throughout the first 60 core steps leave the countdown running', () => {
  const s = atCore();
  expect(run(s, 60, { bossHealth: 0, attack: true })).toEqual([]);
  expect(s.phase).toBe('sovereign');
  run(s, 239, { bossHealth: 0 });
  expect(s.phase).toBe('sovereign');
  run(s, 1, { bossHealth: 0 });
  expect(s.phase).toBe('silence');
});

describe('finale: silence beats', () => {
  const collectBeats = (s: FinaleState, steps: number, input: Partial<FinaleInput> = {}) => {
    const beats: { step: number; beat: SilenceBeat }[] = [];
    for (let i = 0; i < steps; i++) {
      stepFinale(s, { ...IDLE, ...input });
      if (s.beat) beats.push({ step: s.step, beat: s.beat });
    }
    return beats;
  };

  test('emits beats at 0, 240, 360 and 480 in combat Silence and advances silence stage', () => {
    for (const start of ['ensemble', 'sovereign'] as const) {
      const s = at(start);
      expect(s.beat).toBeNull();
      expect(finaleSilenceStage(s)).toEqual({
        active: false,
        emitterOn: false,
        emitterOff: false,
        waterStill: false,
        step: 0,
      });

      run(s, 479);
      expect(s.beat).toBeNull();
      run(s, 1);
      expect(s.phase).toBe('silence');
      expect(s.step).toBe(0);
      expect(s.beat).toBe('chimes_stutter');
      expect(finaleSilenceStage(s)).toEqual({
        active: true,
        emitterOn: true,
        emitterOff: false,
        waterStill: false,
        step: 0,
      });

      const rest = collectBeats(s, 500);
      expect(rest).toEqual([
        { step: FINALE.silenceBeats.radioPing, beat: 'radio_ping' },
        { step: FINALE.silenceBeats.emitterOff, beat: 'emitter_off' },
        { step: FINALE.silenceBeats.waterStill, beat: 'water_still' },
      ]);
      expect(finaleSilenceStage(s)).toEqual({
        active: true,
        emitterOn: false,
        emitterOff: true,
        waterStill: true,
        step: 500,
      });
    }
  });

  test('tracks emitterOn/emitterOff/waterStill transitions on exact boundaries', () => {
    const s = at('ensemble');
    run(s, 480);
    run(s, 359);
    expect(finaleSilenceStage(s)).toEqual({
      active: true,
      emitterOn: true,
      emitterOff: false,
      waterStill: false,
      step: 359,
    });
    run(s, 1);
    expect(s.beat).toBe('emitter_off');
    expect(finaleSilenceStage(s)).toEqual({
      active: true,
      emitterOn: false,
      emitterOff: true,
      waterStill: false,
      step: 360,
    });
    run(s, 119);
    expect(finaleSilenceStage(s)).toEqual({
      active: true,
      emitterOn: false,
      emitterOff: true,
      waterStill: false,
      step: 479,
    });
    const cues = run(s, 1);
    expect(cues).toEqual(['last_words']);
    expect(s.beat).toBe('water_still');
    expect(finaleSilenceStage(s)).toEqual({
      active: true,
      emitterOn: false,
      emitterOff: true,
      waterStill: true,
      step: 480,
    });
    run(s, 1);
    expect(s.beat).toBeNull();
  });

  test('emits all four beats during pivot Silence even when the player presses attack', () => {
    const s = createFinale({ start: 'approach', freeRoam: false });
    run(s, 300);
    run(s, 1, { addressDone: true });
    expect(run(s, 1, { choice: 'refuse' })).toEqual([]);
    expect(s.phase).toBe('silence');
    expect(s.silenceFrom).toBe('pivot');
    expect(s.beat).toBe('chimes_stutter');

    const beats = collectBeats(s, 500, { attack: true });
    expect(beats).toEqual([
      { step: 240, beat: 'radio_ping' },
      { step: 360, beat: 'emitter_off' },
      { step: 480, beat: 'water_still' },
    ]);
    expect(s.phase).toBe('silence');
    expect(finaleSilenceStage(s)).toEqual({
      active: true,
      emitterOn: false,
      emitterOff: true,
      waterStill: true,
      step: 500,
    });
  });

  test.each([240, 360, 480])(
    'attack breaking combat Silence on beat step %i emits no beat and resets stage',
    (beatStep) => {
      const s = at('ensemble');
      run(s, 480);
      run(s, beatStep - 1);
      stepFinale(s, { ...IDLE, attack: true });
      expect(s.phase).toBe('ensemble');
      expect(s.beat).toBeNull();
      expect(finaleSilenceStage(s)).toEqual({
        active: false,
        emitterOn: false,
        emitterOff: false,
        waterStill: false,
        step: 0,
      });

      // Second Silence plays all beats again.
      run(s, 480);
      expect(s.beat).toBe('chimes_stutter');
      expect(collectBeats(s, 480)).toEqual([
        { step: 240, beat: 'radio_ping' },
        { step: 360, beat: 'emitter_off' },
        { step: 480, beat: 'water_still' },
      ]);
    },
  );

  test('refusal endings keep emitterOff and waterStill true; renewal resets them to false', () => {
    const refused = at('ensemble');
    run(refused, 480);
    run(refused, 480);
    run(refused, 1, { lastWords: 'quiet' });
    expect(refused.phase).toBe('ending');
    expect(refused.defeated).toBe(false);
    expect(finaleSilenceStage(refused)).toEqual({
      active: false,
      emitterOn: false,
      emitterOff: true,
      waterStill: true,
      step: FINALE.silenceBeats.waterStill,
    });

    const renewed = atCore();
    run(renewed, 300, { bossHealth: 0 });
    expect(renewed.beat).toBe('chimes_stutter');
    run(renewed, 360, { bossHealth: 0 });
    expect(finaleSilenceStage(renewed).emitterOff).toBe(true);
    stepFinale(renewed, { ...IDLE, bossHealth: 0, attack: true });
    expect(renewed.phase).toBe('ending');
    expect(renewed.defeated).toBe(true);
    expect(renewed.beat).toBeNull();
    expect(finaleSilenceStage(renewed)).toEqual({
      active: false,
      emitterOn: false,
      emitterOff: false,
      waterStill: false,
      step: 0,
    });
  });
});
