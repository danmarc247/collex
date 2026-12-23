import { expect, test } from 'vitest';
import { readDownloads, summarizeDownloads } from '../shared/downloads';

test('reads the document and same-origin downloads without exposing addresses', async () => {
  const before = readDownloads();
  expect(before.some((row) => row.initiatorType === 'navigation')).toBe(true);
  const response = await fetch('/?download-probe=1', { cache: 'no-store' });
  await response.arrayBuffer();
  await expect
    .poll(() => summarizeDownloads(readDownloads()).transferBytes)
    .toBeGreaterThan(summarizeDownloads(before).transferBytes);
  expect(JSON.stringify(readDownloads())).not.toContain('download-probe');
});
