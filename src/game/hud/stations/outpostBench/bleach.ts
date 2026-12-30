/** Bench of Outpost IV: Cipher Keys, the step to Tier 5 and replacing one module. */
import { changeRefusal } from '../../../../sim/economy';
import type { Item } from '../../../../sim/items';
import { workshopRefusals } from '../../../contracts/strings/workshop';
import { craftOffer } from '../../prices';
import { fmtNum, STAT_LABELS, STR } from '../../strings';
import { section } from '../common';
import { type OutpostCtx, order, serviceRow } from '../outpostRows';
import { recipeRow, rows } from './recipeRow';

const T = STR.outposts;

export const bleachBench = (o: OutpostCtx): HTMLElement[] => [
  section(
    T.bench.hub_bleach,
    rows(
      recipeRow(o, { recipeId: 'bleach_mint_redaction' }, T.convert),
      recipeRow(o, { recipeId: 'bleach_declassify_redaction' }, T.convert),
    ),
  ),
];

export function bleachServices(o: OutpostCtx, item: Item): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (item.tier === 3 || item.tier === 4)
    out.push(recipeRow(o, { recipeId: 'bleach_frame_ascend', itemId: item.id }, T.ascend, item));
  item.affixes.forEach((a, affixIndex) => {
    const recipeId = 'bleach_affix_scrub';
    const kept = changeRefusal(item, affixIndex);
    out.push(
      serviceRow(o.c, {
        id: `scrub-${affixIndex}`,
        name: `${STAT_LABELS[a.stat]} ${a.value >= 0 ? '+' : '-'}${fmtNum(Math.abs(a.value))}`,
        note: T.scrubNote,
        button: T.scrub,
        offer: craftOffer(o.c.s, o.at.standingTier, recipeId, {
          item,
          refusal: kept ? workshopRefusals[kept] : null,
        }),
        onClick: () => order(o, { recipeId, itemId: item.id, affixIndex }),
      }),
    );
  });
  return out;
}
