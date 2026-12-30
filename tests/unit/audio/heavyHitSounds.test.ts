/** Task critical-hit-glitch 2.3: every disturbance of the picture has a sound that lasts as long. */
import { execFileSync } from 'node:child_process';
import { expect, test } from 'vitest';
import { createHeavyCue, HEAVY_CUE } from '../../../src/engine/audio/heavyCue';
import { SAMPLES, sampleFile } from '../../../src/engine/audio/samples/manifest';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { BREAK, BREAK_KINDS, type BreakKind, createPictureBreak } from '../../../src/engine/pictureBreak';
import type { SimEvent } from '../../../src/shared/protocol';

type Hit = Extract<SimEvent, { type: 'hit' }>;
const hit = (heavy?: BreakKind, over: Partial<Hit> = {}): Hit => ({
  type: 'hit',
  target: 1,
  x: 0,
  z: 0,
  amount: 40,
  crit: false,
  player: true,
  killed: false,
  ...(heavy && { heavy }),
  ...over,
});

// Scenario: Seven sounds
test('each of the seven kinds has its own cue, and the plain hit still sounds with it', () => {
  const names = BREAK_KINDS.map((kind) => createHeavyCue()(hit(kind), 100, false)?.name);
  expect(new Set(names).size).toBe(7);
  for (const [i, name] of names.entries()) {
    expect(name).toBe(`break_${BREAK_KINDS[i]}`);
    expect(SAMPLES[name as string]).toMatchObject({ stereo: true, variants: 4, scope: 'core' });
    expect(SOUNDS[name as string]).toBeDefined();
    expect(resolveSound(hit(BREAK_KINDS[i]))).toBe('hit_player');
  }
  expect(createHeavyCue()(hit(), 100, false)).toBeUndefined();
  expect(createHeavyCue()(hit('melee', { player: false }), 100, false)).toBeUndefined();
});

test('each recording is as long as its disturbance', () => {
  for (const kind of BREAK_KINDS) {
    const def = SAMPLES[`break_${kind}`];
    if (!def) throw Error(kind);
    for (let take = 1; take <= def.variants; take++) {
      const raw = execFileSync('ffmpeg', [
        ...['-v', 'error', '-i', `public/${sampleFile(`break_${kind}`, def, take)}`],
        ...['-ac', '1', '-f', 'f32le', '-'],
      ]);
      const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
      const heard = pcm.findLastIndex((v) => Math.abs(v) > 0.01) / 48000;
      expect(heard, `${kind} ${take}`).toBeGreaterThan(BREAK.length[kind] * 0.75);
      expect(heard, `${kind} ${take}`).toBeLessThan(BREAK.length[kind] + 0.05);
    }
  }
}, 20000);

// Scenario: Sounds in a row
test('picture and sound start together: at most one every 1.5 seconds', () => {
  const cue = createHeavyCue();
  const picture = createPictureBreak();
  const heard: number[] = [];
  const seen: number[] = [];
  for (let tick = 1; tick <= 6 * 60; tick++) {
    if (cue(hit('laser'), tick, false)) heard.push(tick);
    if (picture.start('laser', tick / 60)) seen.push(tick);
  }
  expect(heard).toEqual(seen);
  expect(heard).toHaveLength(4);
  // A new level starts its clock again.
  expect(cue(hit('melee'), 3, false)).toBeDefined();
});

test('with Reduce flashing the cue stays and is softer', () => {
  expect(createHeavyCue()(hit('explosion'), 9, false)?.level).toBe(1);
  expect(createHeavyCue()(hit('explosion'), 9, true)?.level).toBe(HEAVY_CUE.calmLevel);
  expect(HEAVY_CUE.calmLevel).toBeLessThan(0.7);
  expect(HEAVY_CUE.calmLevel).toBeGreaterThan(0.3);
});
