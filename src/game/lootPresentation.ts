import type { SimEvent } from '../sim/events';
import type { Item } from '../sim/items';
import type { Sim } from '../sim/sim';
import { Drop, Inventory } from '../sim/traits';
import { createLootFilterCache, type LootAction, type LootRule } from './lootFilter';

export interface LootDecisions {
  get(entity: number): Readonly<LootAction> | undefined;
}

/** One presentation pass before view, audio and HUD. The original events still reach gameplay and story. */
export function createLootPresentation(sim: Sim, getRules: () => readonly LootRule[]) {
  const owned = new Set<string>();
  const inv = sim.world.get(Inventory);
  if (inv) {
    for (const item of inv.items) owned.add(item.base);
    for (const item of Object.values(inv.equipped)) if (item) owned.add(item.base);
  }
  let rules = getRules();
  const cache = createLootFilterCache(rules, owned);
  const actions = new Map<number, Readonly<LootAction>>();
  const live = new Map<number, Item>();
  const audio: SimEvent[] = [];

  return {
    get evaluations() {
      return cache.evaluations;
    },
    get(id: number) {
      return actions.get(id);
    },
    begin(events: readonly SimEvent[]): readonly SimEvent[] {
      const next = getRules();
      if (rules !== next) {
        rules = next;
        cache.setRules(next);
      }
      live.clear();
      for (const entity of sim.world.query(Drop)) {
        const item = entity.get(Drop)?.item;
        if (item) live.set(entity, item);
      }
      // A pickup in the same frame has already removed its drop from the world.
      for (const e of events)
        if (e.type === 'pickup' && e.entity !== undefined && e.item) live.set(e.entity, e.item);
      // Protect the first base in spawn order even if the second copy was picked up first.
      for (const e of events) {
        if (e.type !== 'drop') continue;
        const item = live.get(e.entity);
        if (item) actions.set(e.entity, cache.get(e.entity, item));
      }
      for (const [id, item] of live) actions.set(id, cache.get(id, item));
      for (const id of actions.keys())
        if (!live.has(id)) {
          cache.release(id);
          actions.delete(id);
        }
      if (!rules.length) return events;
      audio.length = 0;
      for (const e of events) {
        if ((e.type === 'drop' || e.type === 'pickup') && e.what === 'item' && e.entity !== undefined) {
          const sound = actions.get(e.entity)?.sound;
          if (sound === 'none') continue;
          // The tier-specific cue bank is keyed by drop. Pickup normally has one generic gear sound.
          if (sound === 'alert') {
            audio.push({ type: 'drop', what: 'item', tier: 5, entity: e.entity, x: e.x, z: e.z });
            continue;
          }
        }
        audio.push(e);
      }
      return audio;
    },
  };
}
