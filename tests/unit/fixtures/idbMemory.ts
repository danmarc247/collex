/**
 * `idb-keyval` in memory, with real transactions: one after the other in the order they were asked for, and
 * nothing of an aborted one is stored. Use it as
 * `vi.mock('idb-keyval', async () => (await import('../fixtures/idbMemory')).idbKeyval)`.
 */
type Mode = 'readonly' | 'readwrite';
type Handler = (() => void) | null;

class Database {
  readonly data = new Map<string, unknown>();
  /** Readwrite transactions asked for so far; it counts before any `await`. */
  writes = 0;
  /** Keys whose write fails. */
  failing = new Set<string>();
  /** How many writes to `failing` keys fail before they work again. */
  failAttempts = Number.POSITIVE_INFINITY;
  /** Private mode: even asking for the keys fails. */
  blocked = false;
  private queue: Promise<unknown> = Promise.resolve();
  private gate: Promise<void> = Promise.resolve();

  reset(): void {
    this.data.clear();
    this.failing.clear();
    this.failAttempts = Number.POSITIVE_INFINITY;
    this.blocked = false;
    this.writes = 0;
    this.gate = Promise.resolve();
  }

  /** Transactions wait until the returned function is called. */
  hold(): () => void {
    let release = () => {};
    this.gate = new Promise((resolve) => {
      release = resolve;
    });
    return release;
  }

  run<T>(mode: Mode, body: (store: IDBObjectStore) => T | PromiseLike<T>): Promise<T> {
    if (mode === 'readwrite') this.writes++;
    const gate = this.gate;
    const result = this.queue.then(() => gate).then(() => this.transaction(body));
    this.queue = result.then(
      ({ closed }) => closed,
      () => {},
    );
    return result.then(({ value }) => value);
  }

  private async transaction<T>(body: (store: IDBObjectStore) => T | PromiseLike<T>) {
    const staged = new Map<string, unknown>();
    let pending = 0;
    let over = false;
    let done = () => {};
    const closed = new Promise<void>((resolve) => {
      done = resolve;
    });
    const tx = {
      oncomplete: null as Handler,
      onabort: null as Handler,
      onerror: null as Handler,
      error: null as unknown,
      abort() {
        if (over) return;
        over = true;
        queueMicrotask(() => {
          tx.onabort?.();
          done();
        });
      },
    };
    const settle = () => {
      if (over || pending > 0) return;
      over = true;
      for (const [k, v] of staged) this.data.set(k, v);
      tx.oncomplete?.();
      done();
    };
    const request = (result: unknown) => {
      const req = { result, onsuccess: null as Handler, onerror: null as Handler };
      pending++;
      queueMicrotask(() => {
        if (over) return;
        req.onsuccess?.();
        pending--;
        queueMicrotask(settle);
      });
      return req;
    };
    const store = {
      transaction: tx,
      get: (key: string) => request(structuredClone(staged.has(key) ? staged.get(key) : this.data.get(key))),
      put: (value: unknown, key: string) => {
        if (this.failing.has(key) && this.failAttempts-- > 0)
          throw new DOMException('full', 'QuotaExceededError');
        staged.set(key, structuredClone(value));
        return request(key);
      },
    };
    const value = body(store as unknown as IDBObjectStore);
    if (pending === 0) queueMicrotask(settle);
    // Wrapped: a promise as the value would be awaited here, and block the queue on itself.
    return { value, closed } as { value: Awaited<T>; closed: Promise<void> };
  }
}

export const db = new Database();

const put = (entries: [string, unknown][]) =>
  db.run('readwrite', (store) => {
    for (const [key, value] of entries) store.put(value, key);
  });

export const idbKeyval = {
  createStore: () => db.run.bind(db),
  get: (key: string) =>
    db.run(
      'readonly',
      (store) =>
        new Promise((resolve) => {
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result);
        }),
    ),
  set: (key: string, value: unknown) => put([[key, value]]),
  setMany: put,
  del: (key: string) => db.run('readwrite', () => void db.data.delete(key)),
  delMany: (keys: string[]) =>
    db.run('readwrite', () => {
      for (const key of keys) db.data.delete(key);
    }),
  keys: async () => {
    if (db.blocked) throw new DOMException('blocked', 'InvalidStateError');
    return [...db.data.keys()];
  },
};
