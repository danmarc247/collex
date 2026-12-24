/** A saved character for tests of the real game, and access to the store that keeps it. */
import type { Page } from '@playwright/test';
import { createSim, destroySim } from '../../src/sim/create';
import { toSave } from '../../src/sim/save';
import { Inventory } from '../../src/sim/world/traits';

export interface StoredSave {
  inventory: {
    items: unknown[];
    equipped: Record<string, { base: string } | null>;
    stims: number;
    currencies: { scrip: number };
  };
}

/** A returning player: 12 items, worn boots, 3 stims and 500 Scrip, saved before the roster existed. */
export function oldSave(): StoredSave {
  const sim = createSim({ seed: 7, scene: 'hub' });
  const inv = sim.world.get(Inventory);
  const weapon = inv?.equipped.weapon;
  if (!inv || !weapon) throw new Error('no starter weapon');
  for (let i = 0; i < 12; i++) inv.items.push({ ...structuredClone(weapon), id: inv.nextId++ });
  inv.stims = 3;
  inv.currencies.scrip = 500;
  const save = JSON.parse(JSON.stringify(toSave(sim))) as StoredSave;
  destroySim(sim);
  return save;
}

/** Reads or writes one key of the store that idb-keyval uses. */
export function idb(page: Page, key: string, value?: unknown): Promise<unknown> {
  return page.evaluate(
    ([k, v]) =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open('keyval-store');
        open.onupgradeneeded = () => open.result.createObjectStore('keyval');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const store = open.result.transaction('keyval', 'readwrite').objectStore('keyval');
          const req = v === undefined ? store.get(k) : store.put(v, k);
          req.onsuccess = () => {
            open.result.close();
            resolve(v === undefined ? req.result : null);
          };
          req.onerror = () => reject(req.error);
        };
      }),
    [key, value] as const,
  );
}
