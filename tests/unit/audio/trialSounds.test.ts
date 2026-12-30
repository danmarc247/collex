import { expect, test } from 'vitest';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { TRIAL_EVENT_SOUNDS } from '../../../src/engine/audio/trialSounds';
import type { SimEvent } from '../../../src/shared/protocol';

type Cue = Extract<SimEvent, { type: 'trial' }>['cue'];
const CUES: Record<Cue, true> = {
  begin: true,
  warn: true,
  strike: true,
  beat: true,
  slip: true,
  cleared: true,
  retry: true,
  done: true,
  left: true,
};

test('every cue of a trial has a sound, and warning, strike, success and failure differ', () => {
  const sound = (cue: Cue) => resolveSound({ type: 'trial', cue, x: 0, z: 0 });
  const cues = Object.keys(CUES) as Cue[];
  for (const cue of cues) expect(SOUNDS[sound(cue) ?? ''], cue).toBeDefined();
  expect(Object.keys(TRIAL_EVENT_SOUNDS)).toHaveLength(cues.length);
  const apart: Cue[] = ['warn', 'strike', 'beat', 'slip', 'cleared', 'retry', 'done'];
  expect(new Set(apart.map(sound)).size).toBe(apart.length);
});
