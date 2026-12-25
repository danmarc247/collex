/** Every speaker of the story and of the barks: the right person, a known name, a voice of its own. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import { createDialogueVoice, styles } from '../../../src/engine/audio/dialogueVoice';
import { resolveGreetingKnot } from '../../../src/game/contracts/greetings';
import { formatSpeakerDisplayName, isKnownSpeaker } from '../../../src/game/hud/conversation';
import type { HudState } from '../../../src/game/hud/state';
import { greetingFor } from '../../../src/game/hud/stations/common';
import { noticeLine } from '../../../src/game/hudSync/noticeLine';
import { createNarrator, hubAmbientBark } from '../../../src/game/story/narrator';
import { BARKS } from '../../../src/sim/tuning';
import { saveAt } from '../fixtures/campaignRoute';
import { makeSim } from '../sim/helpers';

const story = readFileSync('public/story/collex.json', 'utf8');
/** Devices that only write a line under the picture. They never talk in a conversation, so they need no voice. */
const DEVICES = ['PROVING-04', 'OUTPOST-04'];
const STATIONS = ['merchant', 'gaffer', 'supervisor', 'vending', 'proptable', 'dubbing', 'gate'] as const;

const sources = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts'))
    .map((f) => readFileSync(`${dir}/${f}`, 'utf8'));

describe('speakers', () => {
  test('every speaker tag of the story is known and voiced, or is narration', () => {
    const tags = new Set<string>();
    for (const file of readdirSync('story').filter((f) => f.endsWith('.ink')))
      for (const [, tag] of readFileSync(`story/${file}`, 'utf8').matchAll(/#\s*speaker:\s*([^\s#]+)/g))
        tags.add(tag as string);
    expect(tags.size).toBeGreaterThan(35);
    expect([...tags].filter((t) => !isKnownSpeaker(t))).toEqual([]);
    const mute = [...tags].filter((t) => {
      const name = formatSpeakerDisplayName(t);
      return name !== null && !styles[name];
    });
    expect(mute).toEqual([]);
    expect([...tags].filter((t) => formatSpeakerDisplayName(t) === null).sort()).toEqual([
      'stage',
      'titlecard',
    ]);
  });

  test('every bark of the simulation comes from a known speaker', () => {
    const speakers = new Set<string>(Object.values(BARKS).map((b) => b.speaker));
    for (const text of sources('src/sim'))
      for (const [, name] of text.matchAll(/type: 'bark',\s*speaker: '([^']+)'/g))
        speakers.add(name as string);
    expect(speakers).toContain('K-04');
    speakers.delete('understudy'); // Shown under the name of the boss, see below.
    const names = [...speakers, hubAmbientBark('exit', 1).speaker].map(
      (s) => formatSpeakerDisplayName(s) ?? '',
    );
    expect(names.filter((n) => !styles[n] && !DEVICES.includes(n))).toEqual([]);
  });

  test('a boss line carries the name in the boss bar', () => {
    const e = { type: 'bark', ...BARKS.summon } as const;
    expect(noticeLine(e, 'corroded_noir')[0]).not.toMatch(/understudy/i);
    expect(noticeLine(e, 'corroded_noir')[0]).not.toBe(noticeLine(e, 'subdeck_media')[0]);
    expect(noticeLine(e, undefined)[0]).not.toMatch(/understudy/i);
  });

  test('an unknown speaker is reported once', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const node = {
      connect() {},
      disconnect() {},
      start() {},
      stop() {},
      gain: { cancelScheduledValues() {}, setTargetAtTime() {} },
    };
    const ctx = {
      currentTime: 0,
      createBuffer: () => ({ copyToChannel() {}, duration: 0 }),
      createBufferSource: () => ({ ...node }),
      createGain: () => ({ ...node }),
    };
    const voice = createDialogueVoice({ context: ctx } as unknown as GainNode);
    for (const glyph of 'abc') voice('K-04', glyph);
    expect(error).not.toHaveBeenCalled();
    for (const glyph of 'abc') voice('NOBODY', glyph);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0]?.[0]).toContain('NOBODY');
    error.mockRestore();
  });

  // Scenario: The same person on every visit
  test.each([
    [0, 'gaffer', 'DR. MAREN SOLIS'],
    [0, 'supervisor', 'VESPER KROLL'],
  ] as const)('Outpost at depth %i, %s: %s answers on every visit', (depth, station, name) => {
    const sim = makeSim({ scene: 'hub', save: saveAt(depth) });
    const narrator = createNarrator(story, 7, null);
    const knot = resolveGreetingKnot(station, depth) ?? undefined;
    for (const asked of [knot, knot, knot, undefined, undefined])
      for (const line of narrator.greet(sim, station, asked))
        expect(formatSpeakerDisplayName(line.speaker)).toBe(name);
  });

  // Scenario: The panel repeats the operator
  test('the station panel repeats what its operator just said, at every outpost', () => {
    for (let depth = 0; depth < 5; depth++) {
      const sim = makeSim({ scene: 'hub', save: saveAt(depth) });
      const narrator = createNarrator(story, 7, null);
      for (const station of STATIONS) {
        const said = narrator.speakKnot(sim, resolveGreetingKnot(station, depth) ?? '');
        const barks = said.map((l, id) => ({ id, speaker: l.speaker, line: l.line }));
        const last = barks.filter((b) => b.speaker !== 'stage').at(-1);
        expect(last, `${depth} ${station}`).toBeDefined();
        expect(greetingFor({ depth, barks } as unknown as HudState, station), `${depth} ${station}`).toBe(
          last?.line,
        );
      }
    }
  });
});
