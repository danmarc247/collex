/** Bench of Outpost III: make and tune Lenses and Cues, put them into a frame and take them out. */
import { TUNE_MAX_TIER } from '../../../../sim/economy/craftAccess';
import type { Item } from '../../../../sim/items';
import {
  calculateSocketExtractCost,
  calculateSocketInsertCost,
} from '../../../../sim/items/craftingParadox/sockets';
import { isGem } from '../../itemActions';
import { bagRefusal, craftOffer } from '../../prices';
import { STR } from '../../strings';
import { section } from '../common';
import { itemPicks, type OutpostCtx, order, serviceRow } from '../outpostRows';
import { recipeRow, rows } from './recipeRow';

const T = STR.outposts;

const looseGems = ({ c }: OutpostCtx) => c.s.items.filter((i) => isGem(i) && !i.locked);
const pickedGem = (o: OutpostCtx) => {
  const gems = looseGems(o);
  return gems.find((g) => g.id === o.c.local.gemId) ?? gems[0];
};

export function galleryBench(o: OutpostCtx): HTMLElement[] {
  const { c } = o;
  const bagFull = bagRefusal(c.s);
  const make = (recipeId: 'gallery_synthesize_lens' | 'gallery_synthesize_cue') =>
    recipeRow(o, { recipeId }, T.make, undefined, bagFull);
  const out = [
    section(T.bench.hub_gallery, rows(make('gallery_synthesize_lens'), make('gallery_synthesize_cue'))),
  ];
  const gem = pickedGem(o);
  if (!gem) return out;
  const tune = recipeRow(
    o,
    { recipeId: 'gallery_optics_tune', gemId: gem.id },
    T.tune,
    gem,
    gem.tier >= TUNE_MAX_TIER ? T.highestTier : null,
  );
  const picks = itemPicks(c, T.pickGem, looseGems(o), gem, (id) => {
    c.local.gemId = id;
  });
  return [...out, section(T.pickGem, picks), section(T.services(gem.name), rows(tune))];
}

/** Sockets of the picked item: what sits in them, and the picked Lens or Cue to put in. */
export function gallerySockets(o: OutpostCtx, frame: Item): HTMLElement[] {
  if (!frame.sockets) return [];
  const { c, at } = o;
  const out: HTMLElement[] = [];
  const gem = pickedGem(o);
  if (gem && isGem(gem)) {
    const seated = frame.sockets[gem.kind as 'lens' | 'cue'];
    const recipeId = 'gallery_socket_assemble';
    out.push(
      serviceRow(c, {
        id: 'insert',
        name: T.insertName(gem.name),
        note: seated ? T.insertSwaps(seated.name) : T.insertNote,
        button: T.insert,
        offer: craftOffer(c.s, at.standingTier, recipeId, {
          cost: calculateSocketInsertCost(frame, gem),
          refusal: seated?.locked ? T.locked : null,
        }),
        onClick: () => order(o, { recipeId, frameId: frame.id, gemId: gem.id }),
      }),
    );
  }
  for (const slotKind of ['lens', 'cue'] as const) {
    const seated = frame.sockets[slotKind];
    if (!seated) continue;
    const recipeId = 'gallery_socket_extract';
    out.push(
      serviceRow(c, {
        id: `extract-${slotKind}`,
        name: T.inSocket(seated.name),
        note: T.extractNote,
        button: T.extract,
        offer: craftOffer(c.s, at.standingTier, recipeId, {
          cost: calculateSocketExtractCost(frame, seated),
          refusal: seated.locked ? T.locked : bagRefusal(c.s),
        }),
        onClick: () => order(o, { recipeId, frameId: frame.id, slotKind }),
      }),
    );
  }
  return out;
}
