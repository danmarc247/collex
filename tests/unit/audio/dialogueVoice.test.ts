import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { styles, syllable } from '../../../src/engine/audio/dialogueVoice';
import { formatSpeakerDisplayName } from '../../../src/game/hud/conversation';

test('Returning operator keeps one style across hubs and every voiced Ink identity has a distinct style', () => {
  const identities = new Set<string>();
  for (const file of readdirSync('story').filter((f) => f.endsWith('.ink'))) {
    for (const [, tag] of readFileSync(`story/${file}`, 'utf8').matchAll(/#speaker:([\w-]+)/g)) {
      const name = formatSpeakerDisplayName(tag);
      if (name) identities.add(name);
    }
  }
  for (const [role, name] of [
    ['gaffer', 'marguerite'],
    ['gate', 'ludo'],
    ['supervisor', 'philippa'],
    ['vending', 'sunil'],
    ['interlocutor', 'anselm'],
    ['dubbing', 'teddy'],
    ['proptable', 'odalys'],
  ]) {
    expect(formatSpeakerDisplayName(role)).toBe(formatSpeakerDisplayName(name));
  }
  const sounds = new Set<string>();
  for (const name of identities) {
    const style = styles[name];
    if (!style) throw Error(name);
    const samples = syllable(style, 0);
    expect(samples).toEqual(syllable(style, 0));
    expect(samples).not.toEqual(syllable(style, 1));
    expect(Math.max(...samples.map(Math.abs))).toBeCloseTo(0.08, 5);
    sounds.add(JSON.stringify(samples.slice(0, 200)));
  }
  expect(sounds.size).toBe(identities.size);
});
