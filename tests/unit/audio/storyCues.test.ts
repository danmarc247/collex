import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import type { AudioMix } from '../../../src/engine/audio/api';
import { LAYERS, layerGains } from '../../../src/engine/audio/layers';
import { EVENT_SOUNDS, SOUNDS, STORY_SFX } from '../../../src/engine/audio/sounds';
import { createStoryMood } from '../../../src/game/game/audioMix';

describe('story #sfx: and #mood: audio cues', () => {
  // Scenario: Story sfx tag resolves and plays
  test('every distinct #sfx: tag across story/*.ink exists in STORY_SFX and SOUNDS', () => {
    const inkFiles = readdirSync('story').filter((f) => f.endsWith('.ink'));
    expect(inkFiles.length).toBeGreaterThan(0);

    const tags = new Set<string>();
    for (const file of inkFiles) {
      const text = readFileSync(join('story', file), 'utf8');
      for (const m of text.matchAll(/#sfx:(\S+)/g)) {
        if (m[1]) tags.add(m[1]);
      }
    }

    expect(tags.size).toBeGreaterThanOrEqual(11);
    for (const tag of tags) {
      const soundId = STORY_SFX[tag];
      expect(soundId, `#sfx:${tag} missing from STORY_SFX`).toBeDefined();
      expect(SOUNDS[soundId as string], `${soundId} missing from SOUNDS`).toBeDefined();
    }
    // STORY_SFX must not leak fake SimEvent keys into EVENT_SOUNDS.
    for (const soundId of Object.values(STORY_SFX)) {
      expect(Object.keys(EVENT_SOUNDS)).not.toContain(soundId);
    }
  });

  // Scenario: Story mood ducks ambience
  test('layerGains applies storyMood ducking with strict ordering: normal > hush > hold > void === 0', () => {
    const base: AudioMix = {
      zones: { street: 1 },
      combat: 0,
      compliance: 0.5,
      friction: 0.5,
      menu: false,
    };

    const normal = layerGains(base, 2, 'street');
    const hush = layerGains({ ...base, storyMood: 'hush' }, 2, 'street');
    const hold = layerGains({ ...base, storyMood: 'hold' }, 2, 'street');
    const voidGains = layerGains({ ...base, storyMood: 'void' }, 2, 'street');

    const activeIds = LAYERS.map((l) => l.id).filter((id) => (normal[id] ?? 0) > 0);
    expect(activeIds.length).toBeGreaterThan(0);

    for (const id of activeIds) {
      const n = normal[id] ?? 0;
      const hu = hush[id] ?? 0;
      const ho = hold[id] ?? 0;
      const v = voidGains[id] ?? 0;
      expect(hu, id).toBeCloseTo(n * 0.55, 6);
      expect(ho, id).toBeCloseTo(n * 0.25, 6);
      expect(n, id).toBeGreaterThan(hu);
      expect(hu, id).toBeGreaterThan(ho);
      expect(ho, id).toBeGreaterThan(v);
      expect(v, id).toBe(0);
    }

    // Even finale emitter whine is silenced under void mood.
    const finaleVoid = layerGains(
      {
        ...base,
        finaleSilence: { emitterOn: true, emitterOff: false, waterStill: false },
        storyMood: 'void',
      },
      4,
      'flooded',
      'wet_room_finale',
    );
    expect(finaleVoid.finale_emitter_whine).toBe(0);
  });

  test('createStoryMood prioritizes conversation mood and expires bark mood after 6 s TTL', () => {
    let clock = 1000;
    const mood = createStoryMood(() => clock);
    expect(mood.current()).toBeNull();

    mood.setBark('hush');
    expect(mood.current()).toBe('hush');

    clock += 5999;
    expect(mood.current()).toBe('hush');

    clock += 1;
    expect(mood.current()).toBeNull();

    mood.setBark('hold');
    mood.setConversation('void');
    expect(mood.current()).toBe('void');

    mood.setConversation(null);
    expect(mood.current()).toBeNull();
  });
});
