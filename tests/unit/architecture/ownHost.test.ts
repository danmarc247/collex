import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('the page and its styles ask no other host for a file', () => {
  const styles = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.css'))
    .map((name) => `src/${name}`);
  const foreign = ['index.html', ...styles].filter((file) =>
    /(?:href|src)\s*=\s*["'](?:https?:)?\/\/|url\(\s*["']?(?:https?:)?\/\/|@import\s+["'](?:https?:)?\/\//.test(
      readFileSync(file, 'utf8'),
    ),
  );
  expect(styles.length).toBeGreaterThan(20);
  expect(foreign).toEqual([]);
});
