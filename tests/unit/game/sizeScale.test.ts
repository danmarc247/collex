/** Dialog stylesheets take padding, margin and gap from the size scale (spec ui-size-scale). */
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const HUD = 'src/game/hud/';
const inFolder = (folder: string, end: string) =>
  readdirSync(HUD + folder)
    .filter((name) => name.endsWith(end))
    .map((name) => `${folder}/${name}`);
const FILES = [
  ...['dialogs', 'buttons', 'conversation', 'panelOverrides', 'navigation', 'inventory', 'stations'].map(
    (name) => `styles/${name}.css`,
  ),
  ...[
    'storyPages.css',
    'skillLoadoutPanel.css',
    'skillInspector.css',
    'skillNumbers.css',
    'worldMap.css',
    'stashPanel/styles.ts',
  ],
  ...[
    'lootFilter.css',
    'character/characterScreen.css',
    'character/characterComparison.css',
    'inventory/comparison.css',
    'stations/sidePanel.css',
  ],
  ...inFolder('character/styles', '.css'),
  ...inFolder('menus', '.css'),
  ...inFolder('menus', '.ts'),
  ...inFolder('menus/roster', '.ts'),
];

/** Spacing declarations in CSS or in a style object with a plain pixel value above 1px. */
function rawSpacing(source: string): string[] {
  const declaration =
    /(?<![\w-])(?:padding|margin|gap|row-gap|column-gap|rowGap|columnGap)(?:-?(?:top|right|bottom|left|inline|block)(?:-start|-end)?)?:\s*[^;{}\n]+/gi;
  return [...source.matchAll(declaration)]
    .map(([text]) => text.trim())
    .filter((text) => [...text.matchAll(/(?<![\w.])(\d*\.?\d+)px/g)].some(([, size]) => Number(size) > 1));
}

test('the check names raw pixel spacing and accepts tokens and hairlines', () => {
  expect(rawSpacing('.a { padding: 14px; gap: var(--sp-md); }')).toEqual(['padding: 14px']);
  expect(rawSpacing("{ paddingTop: '12px', margin: '0' }")).toHaveLength(1);
  expect(rawSpacing('.a { margin-bottom: -1px; padding: 1px var(--sp-xs); }')).toEqual([]);
});

test('no text token can fall below 12px', () => {
  const sizes = readFileSync(`${HUD}styles/size.css`, 'utf8').match(/--fs-[a-z]+:[^;]+;/g) ?? [];
  expect(sizes).toHaveLength(5);
  for (const size of sizes) expect(size).toMatch(/max\(12px, /);
});

test.each(FILES)('%s takes its spacing from the size scale', (file) => {
  expect(rawSpacing(readFileSync(HUD + file, 'utf8')), `use --sp-* from styles/size.css in ${file}`).toEqual(
    [],
  );
});
