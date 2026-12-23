type Download = Pick<
  PerformanceResourceTiming,
  'initiatorType' | 'transferSize' | 'encodedBodySize' | 'decodedBodySize'
>;

/** Runs in the page. Return sizes only, without URLs, query strings or other player data. */
export function readDownloads(): Download[] {
  return ['navigation', 'resource'].flatMap((type) =>
    (performance.getEntriesByType(type) as PerformanceResourceTiming[]).map(
      ({ initiatorType, transferSize, encodedBodySize, decodedBodySize }) => ({
        initiatorType,
        transferSize,
        encodedBodySize,
        decodedBodySize,
      }),
    ),
  );
}

/** Cumulative completed requests. The browser estimates transfer overhead and reports cached hits as zero. */
export function summarizeDownloads(entries: readonly Download[]) {
  let cached = 0,
    unmeasured = 0,
    transferBytes = 0,
    encodedBytes = 0;
  const byInitiator: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.transferSize === 0) {
      if (entry.decodedBodySize || entry.encodedBodySize) cached++;
      else unmeasured++;
      continue;
    }
    transferBytes += entry.transferSize;
    encodedBytes += entry.encodedBodySize;
    byInitiator[entry.initiatorType] = (byInitiator[entry.initiatorType] ?? 0) + entry.encodedBodySize;
  }
  return { requests: entries.length, cached, unmeasured, transferBytes, encodedBytes, byInitiator };
}
