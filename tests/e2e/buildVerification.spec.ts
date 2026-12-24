import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

// Exercise the output already built for Playwright. A second build could hide a broken release.
test('Build verification and spec traceability checks pass with zero errors', async ({ request }) => {
  const index = await request.get('/');
  expect(index.ok()).toBe(true);
  const entry = /src="([^"]*\/assets\/index-[\w-]+\.js)"/.exec(await index.text());
  if (!entry?.[1]) throw new Error('Production entry missing from served HTML');
  const script = await request.get(entry[1]);
  expect(script.ok()).toBe(true);
  expect(script.headers()['content-type']).toContain('javascript');
  expect((await script.body()).length).toBeGreaterThan(0);
  execFileSync(process.execPath, ['scripts/spec-trace-check.ts', '--all', '--baseline'], {
    encoding: 'utf8',
  });
});
