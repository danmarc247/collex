/** Short lines of the crew, the same for the same seed. */
import tracery from 'tracery-grammar';
import { createRng, deriveSeed } from '../../rng';
import { markUsed } from '../../usage';
import { GROUNDED_BARK_GRAMMAR, SLIP_BARK_GRAMMAR } from './barks.data';
import type { HubKband, HubRoutineNpcId } from './ids.data';

/** Maps `know()` value in `[0, 100]` to Outpost-04 knowledge band (`0 | 1 | 2`). */
export function computeKband(know: number): HubKband {
  if (!Number.isFinite(know) || know < 25) return 0;
  if (know < 55) return 1;
  return 2;
}

/**
 * Generates a deterministic proximity bark via `tracery-grammar` + `pure-rand`.
 * `kband == 0` is strictly 100% grounded hard sci-fi; `kband >= 1` introduces subtle deadpan slips.
 */
export function generateRoutineBark(
  seed: number,
  npcId: HubRoutineNpcId,
  barkIndex: number,
  kband: HubKband = 0,
): string {
  markUsed('tracery-grammar');
  const barkSeed = deriveSeed(seed, `hub-routine-bark-${npcId}-${kband}-${barkIndex}`);
  const rng = createRng(barkSeed);
  tracery.setRng(() => rng.next());

  if (kband === 0) {
    const grammar = tracery.createGrammar(GROUNDED_BARK_GRAMMAR);
    grammar.addModifiers(tracery.baseEngModifiers);
    return grammar.flatten(`#${npcId}Origin#`);
  }

  const grammar = tracery.createGrammar(SLIP_BARK_GRAMMAR);
  grammar.addModifiers(tracery.baseEngModifiers);
  return grammar.flatten(`#${npcId}_${kband}#`);
}
