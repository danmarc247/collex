/** The bench of Outposts III to V: the recipes of the outpost, then the services for one picked item. */
import { isCalibratableItem } from '../../../sim/economy/outpost';
import { type Item, MAX_CALIBRATION } from '../../../sim/items';
import type { CatalogHubId } from '../../../sim/systems/outpostCommands';
import { calibrateOffer } from '../prices';
import { returnsNote } from '../returnsNote';
import { STR } from '../strings';
import { type StationCtx, section } from './common';
import { bleachBench, bleachServices } from './outpostBench/bleach';
import { collapseBench, collapseServices } from './outpostBench/collapse';
import { galleryBench, gallerySockets } from './outpostBench/gallery';
import { rows } from './outpostBench/recipeRow';
import { itemPicks, type OutpostCtx, serviceRow } from './outpostRows';

const T = STR.outposts;

interface Bench {
  readonly general: (o: OutpostCtx) => HTMLElement[];
  readonly forItem: (o: OutpostCtx, item: Item) => HTMLElement[];
}

const BENCHES: Record<CatalogHubId, Bench> = {
  hub_gallery: { general: galleryBench, forItem: gallerySockets },
  hub_bleach: { general: bleachBench, forItem: bleachServices },
  hub_collapse: { general: collapseBench, forItem: collapseServices },
};

function calibrateRow(c: StationCtx, item: Item): HTMLElement {
  const full = item.calibration >= MAX_CALIBRATION;
  return serviceRow(c, {
    id: 'calibrate',
    name: T.calibration(item.calibration),
    note: T.calibrationNote(MAX_CALIBRATION),
    button: full ? T.calibrationFull(MAX_CALIBRATION) : `${STR.actions.calibrate} +${item.calibration + 1}`,
    offer: calibrateOffer(c.s, item),
    onClick: () => c.intents.command({ type: 'calibrate', itemId: item.id }),
  });
}

export function buildOutpostBench(c: StationCtx): HTMLElement[] {
  const at = c.s.outpostServices;
  if (!at) return [];
  const o: OutpostCtx = { c, at };
  const bench = BENCHES[at.hubId];
  const out = bench.general(o);
  const gear = [...c.s.items, ...Object.values(c.s.equipped)].filter(
    (i): i is Item => i !== null && !i.locked && isCalibratableItem(i),
  );
  const item = gear.find((i) => i.id === c.local.dubId) ?? gear[0];
  if (!item) return out;
  const picks = itemPicks(c, T.pick, gear, item, (id) => {
    c.local.dubId = id;
  });
  const services = rows(calibrateRow(c, item), ...bench.forItem(o, item));
  return [...out, section(T.pick, picks), section(T.services(item.name), returnsNote(item), services)];
}
