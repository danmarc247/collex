import { expect, test } from 'vitest';
import { summarizeDownloads } from '../../shared/downloads';

const response = { transferSize: 500, encodedBodySize: 200, decodedBodySize: 800 };

test('includes the navigation and repeated transfers, excluding cached bodies and preserving compressed sizes', () => {
  const result = summarizeDownloads([
    { ...response, initiatorType: 'navigation' },
    { ...response, initiatorType: 'script' },
    { ...response, initiatorType: 'fetch' },
    { ...response, initiatorType: 'img', transferSize: 0 },
  ]);
  expect(result).toMatchObject({
    requests: 4,
    cached: 1,
    transferBytes: 1500,
    encodedBytes: 600,
    byInitiator: { navigation: 200, script: 200, fetch: 200 },
  });
});

test('flags unmeasurable responses, and counts a revalidation without inventing a second payload', () => {
  const result = summarizeDownloads([
    { initiatorType: 'link', transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 },
    { ...response, initiatorType: 'script', transferSize: 300, encodedBodySize: 0 },
  ]);
  expect(result).toMatchObject({
    requests: 2,
    cached: 0,
    unmeasured: 1,
    transferBytes: 300,
    encodedBytes: 0,
  });
});
