import type { AssetKind, AssetResidencyTracker, AssetScope } from './memoryBudget';

interface Entry<T> {
  scope: AssetScope | undefined;
  promise: Promise<T>;
}

interface Resource<T> {
  value: T;
  estimatedBytes: number;
  dispose?: () => void;
}

/** Deduplicates in-flight requests. Only complete resources enter residency accounting. */
export function createAssetCache<K extends string, T>(
  tracker: AssetResidencyTracker,
  kind: AssetKind,
  onAbandon?: () => T,
) {
  const entries = new Map<K, Entry<T>>();

  function get(id: K, scope: AssetScope): Promise<T> | undefined {
    const entry = entries.get(id);
    if (!entry) return;
    if (entry.scope !== 'core') entry.scope = scope;
    const key = `${kind}:${id}`;
    if (tracker.touch(key)) tracker.setScope(key, entry.scope);
    return entry.promise;
  }

  function load(id: K, scope: AssetScope, build: () => Promise<Resource<T>>): Promise<T> {
    const cached = get(id, scope);
    if (cached) return cached;
    const key = `${kind}:${id}`;
    const forget = () => {
      if (entries.get(id) === entry) entries.delete(id);
    };
    const promise = build()
      .then(({ value, estimatedBytes, dispose }) => {
        if (value === null) {
          forget();
          return value;
        }
        if (entry.scope === undefined) {
          forget();
          dispose?.();
          if (onAbandon) return onAbandon();
          throw new DOMException('Asset scope unloaded', 'AbortError');
        }
        tracker.register({
          key,
          kind,
          scope: entry.scope,
          estimatedBytes,
          dispose() {
            forget();
            dispose?.();
          },
        });
        return value;
      })
      .catch((error) => {
        forget();
        throw error;
      });
    const entry: Entry<T> = { scope, promise };
    entries.set(id, entry);
    return promise;
  }

  // Registered entries are removed by the tracker. Leave pending requests available
  // for the next view to adopt until their downloads finish.
  function abandonInactive(active: AssetScope) {
    for (const entry of entries.values()) {
      if (entry.scope !== 'core' && entry.scope !== active) entry.scope = undefined;
    }
  }

  return { get, load, abandonInactive };
}
