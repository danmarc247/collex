/**
 * No film wording in what the player reads: interface, names and story (DESIGN.md, Narrative & Framing
 * Rule; spec sector1-e2e-signoff). Bead: Collex-vvw8.6. Item texts have their own stricter list in
 * `tests/unit/items/itemWording.test.ts`.
 */
import { describe, expect, test } from 'vitest';
import { classify, readSources } from '../../../scripts/story-build.mjs';
import { readTexts, sourceFiles, textsIn } from '../fixtures/playerText';

const FILM_WORDS =
  /\b(greenroom|soundstage|backstage|directors?|movies?|films?|cinemas?|clapper\w*|slates?|reels?|audiences?|scenes?|stages?|staged|actors?|actress(es)?|performers?|on-camera|off-camera|camera crew|script(s|ed)?|unscripted|rehears\w*|stunts?|understud\w*|stand-?ins?|gaffers?|casting|auditions?|props?|dubbing|studios?|footage|screenplay|premiere|encore|sequel|episodes?|seasons?|best boy|call sheet|cue cards?|(new|second) take|take \d+)\b/i;

/** Files whose texts never reach the player. */
const NOT_SHOWN: readonly (readonly [RegExp, string])[] = [
  [/^src\/game\/hud\/debug\//, 'developer menu'],
  [/^src\/game\/boot\/registry\.ts$/, 'names in error messages'],
  [/^src\/game\/story\/table\.ts$/, 'chapter titles for logs and docs; the card is in the story file'],
  [/^src\/game\/view\/level\//, 'mesh names and file paths'],
  [/^src\/sim\/level\/(templates|validate)\.ts$/, 'room template names and level checks'],
  [/^src\/sim\/enemies\/sector3Roster\//, 'design notes on affixes'],
  [/^src\/sim\/items\/renamedItems\.ts$/, 'old item names from saves, replaced on load'],
];

/** Texts that openspec/specs prescribes word for word. */
const PRESCRIBED: Readonly<Record<string, string>> = {
  'src/game/hud/collapse.ts: [START NEW TAKE]': 'collapse-ending: the button after the last chapter',
};

/** Lines that openspec/specs/story prescribes, or that use a word in its everyday sense. */
const STORY_EXCEPTIONS: Readonly<Record<string, string>> = {
  chapter_03_022: 'a lamp casting reflections',
  greet_bleach_vending_013: 'to prop a door open',
  chapter_13_001: 'card STAGE MARKS, Sector V',
  chapter_17_001: 'card RENEWED FOR ANOTHER SEASON, last chapter',
  chapter_17_020: 'closing chyron of the renewal ending',
  greet_collapse_supervisor_015: 'a season as a length of time, Outpost V',
};

const lineId = (line: string) => /#line:(\w+)/.exec(line)?.[1] ?? '';
/** The words of a story line: its text and its title card, without conditions, ids and other tags. */
function spoken(line: string): string {
  const [text = '', ...tags] = line.split(/\s#(?=\w+:)/);
  const card = tags.find((tag) => tag.startsWith('card:'))?.slice(5) ?? '';
  return `${text.replace(/^\s*-\s*\d+:.*$/, '').replace(/\{[^{}:]*:/g, ' ')} ${card}`;
}

// Scenario: Texts are scanned
describe('player wording', () => {
  test('the scan reads texts and skips ids, comparisons and errors', () => {
    const source = `
      // The director's scene
      import { x } from './scene parts';
      const a = { id: 'the scene', title: 'The last scene' };
      if (kind === 'Second Take') throw Error('Missing scene file');
      const b = \`Exit \${a} of the film\`;
      const c = ['slate', 'SLATE', '[data-x=stage]', '[NEW STAGE]'];`;
    expect(textsIn(source)).toEqual(['The last scene', 'Exit  …  of the film', 'SLATE', '[NEW STAGE]']);
    expect(spoken('Mind the step. #speaker:stage #card:CHAPTER: STAGE #line:a_1')).toBe(
      'Mind the step. CHAPTER: STAGE',
    );
  });

  test('interface texts and names hold no film word', () => {
    const files = ['game', 'sim', 'shared']
      .flatMap(sourceFiles)
      .filter((file) => !NOT_SHOWN.some(([rule]) => rule.test(file)));
    const texts = files.flatMap((file) => readTexts(file).map((text) => `${file}: ${text}`));
    expect(texts.length).toBeGreaterThan(2000);
    const found = texts.filter((entry) => FILM_WORDS.test(entry.slice(entry.indexOf(': '))));
    expect(found).toEqual(Object.keys(PRESCRIBED));
  });

  test('story lines, choices and title cards hold no film word', () => {
    const lines = Object.values(readSources())
      .flatMap((file) => file.split('\n'))
      .filter((line) => classify(line) !== 'skip' && lineId(line));
    expect(lines.length).toBeGreaterThan(1000);
    const found = lines.filter((line) => FILM_WORDS.test(spoken(line)));
    expect(found.filter((line) => !(lineId(line) in STORY_EXCEPTIONS)).map((l) => l.trim())).toEqual([]);
    // An exception that no longer applies has to go.
    expect(found.map(lineId).sort()).toEqual(Object.keys(STORY_EXCEPTIONS).sort());
  });
});
