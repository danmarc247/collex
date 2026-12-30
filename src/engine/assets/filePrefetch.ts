/**
 * Downloads files into the browser cache before they are needed. Nothing is parsed, uploaded or
 * shown, so it costs no frame time and nothing can pop in; the normal loaders find the files later.
 */
export interface FilePrefetcher {
  readonly enabled: boolean;
  /** Replaces what is still waiting. Files already fetched are left out. */
  want(paths: readonly string[]): void;
  /** Downloads all of them now, also while paused, and reports the share that has arrived. Never rejects. */
  fetchNow(paths: readonly string[], report: (share: number) => void): Promise<void>;
  /** While paused no new download starts: the files of the current place go first. */
  setPaused(paused: boolean): void;
  dispose(): void;
}

/** Default concurrent low-priority fetches used by speculative place downloads. */
export const DEFAULT_PREFETCH_CONCURRENCY = 4;

export interface FilePrefetchOptions {
  base: string;
  /** Default: off when the browser asks to save data. */
  enabled?: boolean;
  /** Max concurrent low-priority requests (defaults to 1 when omitted; place downloads use 4). */
  concurrency?: number;
  fetchFile?: (url: string, init: RequestInit) => Promise<Response>;
}

function savesData(): boolean {
  const nav = globalThis.navigator as (Navigator & { connection?: { saveData?: boolean } }) | undefined;
  return nav?.connection?.saveData === true;
}

export function createFilePrefetcher(opts: FilePrefetchOptions): FilePrefetcher {
  const enabled = opts.enabled ?? !savesData();
  const fetchFile = opts.fetchFile ?? ((url, init) => fetch(url, init));
  const maxConcurrent = Math.max(1, Math.floor(opts.concurrency ?? 1));
  const done = new Set<string>();
  const inFlight = new Set<AbortController>();
  let waiting: string[] = [];
  let active = 0;
  let paused = false;
  let disposed = false;

  const start = async (path: string, priority: RequestPriority = 'low'): Promise<void> => {
    active++;
    done.add(path);
    const ac = new AbortController();
    inFlight.add(ac);
    try {
      const response = await fetchFile(`${opts.base}${path}`, { priority, signal: ac.signal });
      // The body has to be read, or the browser may not keep the file.
      await response.arrayBuffer();
      if (!response.ok || ac.signal.aborted) done.delete(path);
    } catch {
      // The real loader asks again and reports the error.
      done.delete(path);
    } finally {
      inFlight.delete(ac);
      active--;
      if (!paused && !disposed) pump();
    }
  };

  const pump = (): void => {
    while (!paused && !disposed && active < maxConcurrent && waiting.length > 0) {
      const path = waiting.shift();
      if (path !== undefined) void start(path);
    }
  };

  const FRONT_CONCURRENCY = 8;

  return {
    enabled,
    async fetchNow(paths, report) {
      const list = [...new Set(paths)].filter((path) => !done.has(path));
      let next = 0;
      let arrived = 0;
      const lane = async (): Promise<void> => {
        while (!disposed && next < list.length) {
          const path = list[next++];
          if (path === undefined) return;
          await start(path, 'auto');
          report(++arrived / list.length);
        }
      };
      await Promise.all(Array.from({ length: FRONT_CONCURRENCY }, lane));
    },
    want(paths) {
      if (!enabled || disposed) return;
      waiting = [...new Set(paths)].filter((path) => !done.has(path));
      pump();
    },
    setPaused(value) {
      paused = value;
      if (!paused && !disposed) pump();
    },
    dispose() {
      disposed = true;
      waiting = [];
      paused = true;
      for (const ac of inFlight) ac.abort();
      inFlight.clear();
    },
  };
}
