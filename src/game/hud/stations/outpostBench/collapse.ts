/** Bench of Outpost V: Tier 6 Paradox gear, and how to earn the Friction it needs. */
import { OUTPOST_RECIPE_CATALOG } from '../../../../sim/economy/outpostServices';
import type { Item } from '../../../../sim/items';
import { h } from '../../dom';
import { bagRefusal } from '../../prices';
import { STR } from '../../strings';
import { section } from '../common';
import type { OutpostCtx } from '../outpostRows';
import { recipeRow, rows } from './recipeRow';

const T = STR.outposts;
/** With this much Friction every recipe of the bench is open. */
const ENOUGH = Math.max(
  ...Object.values(OUTPOST_RECIPE_CATALOG)
    .filter((r) => r.hubId === 'hub_collapse')
    .map((r) => r.minFriction),
);

export function collapseBench(o: OutpostCtx): HTMLElement[] {
  const { s } = o.c;
  const hint =
    s.friction < ENOUGH
      ? h('p', { class: 'muted', 'data-testid': 'outpost-friction-hint', text: T.frictionHint })
      : null;
  const forge = recipeRow(o, { recipeId: 'collapse_paradox_forge' }, T.forge, undefined, bagRefusal(s));
  return [section(T.bench.hub_collapse, hint, rows(forge))];
}

export function collapseServices(o: OutpostCtx, item: Item): HTMLElement[] {
  if (item.tier === 5)
    return [recipeRow(o, { recipeId: 'collapse_paradox_imbue', itemId: item.id }, T.imbue, item)];
  if (item.tier === 6)
    return [recipeRow(o, { recipeId: 'collapse_paradox_reforge', itemId: item.id }, T.reforge, item)];
  return [];
}
