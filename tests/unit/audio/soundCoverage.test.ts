/** No event of the game may lose its sound unnoticed (owner, 23 Dec 2026). */
import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { EVENT_SOUNDS, SOUNDS } from '../../../src/engine/audio/sounds';
import { type BuildSamples, levels, renderSound } from '../../../src/engine/audio/synth';

// zzfx opens an AudioContext on import; only its pure sample builder is used here.
vi.stubGlobal('AudioContext', class {});
const { ZZFX } = await import('zzfx');
const build: BuildSamples = (...params) => ZZFX.buildSamples(...params);

/** Silent on purpose: faded paint, and story cues that other sounds and voices already carry. */
// The Zone summary shares the existing drop cues, including the clearance prize.
const SILENT = ['finale', 'paintExpire', 'zoneFinds'];

test('every event type has a sound or is silent on purpose', () => {
  const source = readFileSync('src/shared/protocol.ts', 'utf8');
  const start = source.indexOf('export type SimEvent');
  const body = source.slice(start, source.indexOf('export type SimEventType'));
  const types = new Set(
    [...body.matchAll(/\btype:((?:\s*\|?\s*'\w+')+)/g)].flatMap((m) => m[1]?.match(/\w+/g) ?? []),
  );
  expect(types.size).toBeGreaterThan(30);
  const heard = new Set(Object.keys(EVENT_SOUNDS).map((key) => key.split(':')[0]));
  expect([...types].filter((type) => !heard.has(type)).sort()).toEqual(SILENT);
});

test.each(['hazard', 'outpost_service'])('every kind of %s has a sound', (type) => {
  const source = readFileSync('src/shared/protocol.ts', 'utf8');
  const start = source.indexOf(`type: '${type}'`);
  const list =
    source
      .slice(start)
      .match(/(?:kind|action):((?:\s*\|\s*'\w+')+)/)?.[1]
      ?.match(/\w+/g) ?? [];
  expect(list.length).toBeGreaterThan(5);
  expect(list.filter((kind) => !EVENT_SOUNDS[`${type}:${kind}`])).toEqual([]);
});

test('every sound is audible, finite and bounded', () => {
  const bad: string[] = [];
  for (const [name, def] of Object.entries(SOUNDS)) {
    const samples = renderSound(def, 44100, 99, build);
    const { peak, rms } = levels(samples);
    if (!samples.every(Number.isFinite) || peak > 1.0001 || rms <= 0.005) bad.push(`${name} ${peak} ${rms}`);
  }
  expect(bad).toEqual([]);
});
