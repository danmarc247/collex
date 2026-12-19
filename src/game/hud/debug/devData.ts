/**
 * Loads the dev-only data for the Beads, OpenSpec and ink tabs.
 *
 * Order: the dev-server endpoint `/__dev/<kind>` (scripts/vite-devdata.mjs), then the build
 * snapshot `dev/devdata.json` (written by default during dev builds; disable with DEVDATA_SNAPSHOT=0).
 * Same origin only. Returns `null` with a reason when neither exists, so the tab can show its empty state.
 */
import type { DevDataSnapshot } from './parsers';

export type DevDataKind = 'beads' | 'openspec' | 'ink';
export type DevDataResult = { ok: true; data: unknown; from: string } | { ok: false; reason: string };

let snapshot: Promise<DevDataSnapshot | null> | null = null;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('json')) throw new Error('not json');
  return res.json();
}

function loadSnapshot(): Promise<DevDataSnapshot | null> {
  snapshot ??= getJson(`${import.meta.env.BASE_URL}dev/devdata.json`)
    .then((v) => v as DevDataSnapshot)
    .catch(() => null);
  return snapshot;
}

export async function loadDevData(kind: DevDataKind): Promise<DevDataResult> {
  try {
    return { ok: true, data: await getJson(`/__dev/${kind}`), from: `live /__dev/${kind}` };
  } catch {
    // Not a dev server: try the build snapshot.
  }
  const snap = await loadSnapshot();
  if (snap && typeof snap === 'object' && kind in snap) {
    return { ok: true, data: snap[kind], from: `snapshot ${snap.generatedAt ?? ''}`.trim() };
  }
  return {
    ok: false,
    reason: 'No data in this build: run `npm run dev`, or build without DEVDATA_SNAPSHOT=0.',
  };
}
