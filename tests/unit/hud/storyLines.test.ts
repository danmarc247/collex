import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { pageTags, splitNarration } from '../../../src/game/hud/storyLines';

const told = (line: string) =>
  splitNarration(line)
    .filter((p) => p.narration)
    .map((p) => p.text);

describe('how a talk is set', () => {
  test('the name stands only where the speaker changes', () => {
    // One speaker: the title already names them.
    expect(pageTags(['ANSELM TERN', null, 'ANSELM TERN'])).toEqual([null, null, null]);
    expect(pageTags(['K-04', 'ANSELM TERN', null, 'ANSELM TERN', 'K-04'])).toEqual([
      'K-04',
      'ANSELM TERN',
      null,
      null,
      'K-04',
    ]);
    expect(pageTags([null])).toEqual([null]);
  });

  test('narration inside a spoken line is told apart, and no letter is lost', () => {
    const line = 'Somebody sealed this interlock a long time ago, he says softly. All I have to do is wait.';
    expect(splitNarration(line)).toEqual([
      { text: 'Somebody sealed this interlock a long time ago, ', narration: false },
      { text: 'he says softly.', narration: true },
      { text: ' All I have to do is wait.', narration: false },
    ]);
    expect(told('Somebody keeps adding doors, and at night he adds them back.')).toEqual([]);
    expect(told('What did he ask?')).toEqual([]);
  });

  test('every spoken line of the story that carries narration is recognised', () => {
    const dir = resolve(import.meta.dirname, '../../../story');
    const found: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.ink'))) {
      for (const raw of readFileSync(resolve(dir, file), 'utf8').split('\n')) {
        if (!raw.includes('#speaker:') || /#speaker:(stage|titlecard|telescreen)/.test(raw)) continue;
        const line = raw.slice(0, raw.indexOf(' #')).trim();
        expect(
          splitNarration(line)
            .map((p) => p.text)
            .join(''),
        ).toBe(line);
        found.push(...told(line));
      }
    }
    expect(found).toMatchInlineSnapshot(`
      [
        "she says quietly.",
        "she whispers loudly for the hall sensors—then drops her voice:",
        "she calls out flatly to the empty ceiling sensors.",
        "he says calmly.",
        "she whispers to the quiet bench.",
        "he murmurs.",
        "Ludo whispers fast.",
        "she says quietly.",
        "Philippa murmurs.",
        "he murmurs softly.",
        "he says quietly.",
        "he remarks.",
        "he adds quietly.",
        "he says softly.",
        "Marguerite calls down from the gantry, loudly, for the sensors. Then, lower:",
        "Marguerite calls softly from the gantry above—lifting her unpowered sodium lamp so you can see the door beyond the wall.",
        "he whispers.",
        "he stops himself, smiling faintly because there is nobody left above to log it.",
        "he says softly around the licorice.",
        "he murmurs.",
      ]
    `);
  });
});
