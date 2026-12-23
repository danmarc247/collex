/**
 * Downloads files into the browser cache before they are needed. Nothing is parsed, uploaded or
 * shown, so it costs no frame time and nothing can pop in; the normal loaders find the files later.
 */
export interface FilePrefetcher {
  readonly enabled: boolean;
  /** Replaces what is still waiting. Files already fetched are left out. */
  want(paths: readonly string[]): void;
  /** While paused no new download starts: the files of the current place go first. */
  setPaused(paused: boolean): void;
  dispose(): void;
}

export interface FilePrefetchOptions {
  base: string;
  /** Default: off when the browser asks to save data. */
  enabled?: boolean;
  fetchFile?: (url: string, init: RequestInit) => Promise<Response>;
}

function savesData(): boolean {
  const nav = globalThis.navigator as (Navigator & { connection?: { saveData?: boolean } }) | undefined;
  return nav?.connection?.saveData === true;
}

export function createFilePrefetcher(opts: FilePrefetchOptions): FilePrefetcher {
  const enabled = opts.enabled ?? !savesData();
  const fetchFile = opts.fetchFile ?? ((url, init) => fetch(url, init));
  const done = new Set<string>();
  let waiting: string[] = [];
  let busy = false;
  let paused = false;

  const next = async (): Promise<void> => {
    if (busy || paused) return;
    const path = waiting.shift();
    if (path === undefined) return;
    busy = true;
    done.add(path);
    try {
      const response = await fetchFile(`${opts.base}${path}`, { priority: 'low' });
      // The body has to be read, or the browser may not keep the file.
      await response.arrayBuffer();
      if (!response.ok) done.delete(path);
    } catch {
      // The real loader asks again and reports the error.
      done.delete(path);
    }
    busy = false;
    void next();
  };

  return {
    enabled,
    want(paths) {
      if (!enabled) return;
      waiting = [...new Set(paths)].filter((path) => !done.has(path));
      void next();
    },
    setPaused(value) {
      paused = value;
      if (!paused) void next();
    },
    dispose() {
      waiting = [];
      paused = true;
    },
  };
}
