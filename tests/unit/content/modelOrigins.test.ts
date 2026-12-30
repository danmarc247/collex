import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { fileOrigins, kitOrigins, type ModelOrigin } from '../../../assets-src/modelOrigins';

const FOLDERS = ['props', 'landmarks', 'field', 'towers', 'characters', 'enemies', 'bosses'];

const files = FOLDERS.flatMap((folder) =>
  readdirSync(`public/assets/${folder}`, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.replace('public/assets/', '')),
);
const kit = JSON.parse(readFileSync('src/game/view/actors/foundry.kit', 'utf8')) as {
  models: Record<string, unknown>;
};
/** A far version belongs to the line of the full one. */
const parts = [...new Set(Object.keys(kit.models).map((name) => name.replace(/^economy_/, '')))];

// Scenario: Missing entry
describe.each<[string, string[], readonly ModelOrigin[]]>([
  ['published files', files, fileOrigins],
  ['kit parts', parts, kitOrigins],
])('Origin of the %s', (_, shipped, table) => {
  const listed = table.map(([name]) => name);

  test('every model has a line', () => {
    expect(shipped.filter((name) => !listed.includes(name))).toEqual([]);
  });

  test('every line names a model that ships, once', () => {
    expect(listed.filter((name, i) => !shipped.includes(name) || listed.indexOf(name) !== i)).toEqual([]);
  });

  test('a kept model says why', () => {
    expect(table.filter(([, , state, reason]) => state === 'kept' && !reason?.trim())).toEqual([]);
  });
});
