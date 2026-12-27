import type { InventoryState, Item } from '../../sim/items';
import type { WorldObservation } from '../../sim/observations';
import { type LoadoutPreview, previewLoadout } from '../../sim/systems';

export interface GearPreview {
  cue: string;
  detail: string;
  priority: number;
}

function changes(before: LoadoutPreview, after: LoadoutPreview, item: Item, empty: boolean): GearPreview {
  const values = [
    ['DPS', after.dps - before.dps],
    ['HP', after.maxHp - before.maxHp],
    ['ARMOR', after.armor - before.armor],
  ] as const;
  let cue = empty ? 'EMPTY' : '';
  const details = [(item.weaponClass ?? item.kind).toUpperCase(), `LV ${item.level}`];
  for (const [label, diff] of values) {
    const delta = Math.round(diff * 10) / 10;
    if (!delta) continue;
    const text = `${delta > 0 ? '+' : ''}${delta} ${label}`;
    if (!cue && delta > 0) cue = text;
    details.push(text);
  }
  if (details.length === 2) details.push('No DPS, HP or armor change');
  return { cue, detail: details.join(' · '), priority: empty ? 2 : cue ? 1 : 0 };
}

/** Equipped snapshots and observed drop items are immutable. Reuse previews across frames. */
export function createGearPreview() {
  let worn: InventoryState['equipped'] | undefined;
  let catalysts: InventoryState['sovereignCatalysts'];
  let level = 0;
  let chassis: WorldObservation['chassis'] | undefined;
  let current: LoadoutPreview;
  let cache = new WeakMap<Item, GearPreview>();
  return (world: WorldObservation, item: Item): GearPreview | undefined => {
    const inv = world.inventory;
    const kind = item.kind;
    if (!inv || !world.run || kind === 'lens' || kind === 'cue' || kind === 'prop') return;
    if (
      worn !== inv.equipped ||
      catalysts !== inv.sovereignCatalysts ||
      level !== world.run.level ||
      chassis !== world.chassis
    ) {
      worn = inv.equipped;
      catalysts = inv.sovereignCatalysts;
      level = world.run.level;
      chassis = world.chassis;
      current = previewLoadout(worn, level, chassis, catalysts);
      cache = new WeakMap();
    }
    let preview = cache.get(item);
    if (!preview) {
      const replacement = previewLoadout({ ...worn, [kind]: item }, level, chassis, catalysts);
      preview = changes(current, replacement, item, !worn[kind]);
      cache.set(item, preview);
    }
    return preview;
  };
}
