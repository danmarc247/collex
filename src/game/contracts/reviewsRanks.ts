import { outpost } from './reviewsCombat';

const jump = {
  ...outpost,
  issue: 'asset-renewal',
  level: 12,
  check:
    'Nobody moves. From the left: an ordinary enemy, elites of the same family, and the leader behind them. Zoom out: you must know who is ordinary, elite and leader by the outline alone. The light on a mark must stay dimmer than warnings and loot.',
} as const;

/** The marks of rank, one jump per family of enemies. Part of `reviews`. */
export const rankReviews = [
  { ...jump, id: 'ranks-noir', look: 'corroded_noir' },
  { ...jump, id: 'ranks-foundry', look: 'sodium_lightbox' },
  { ...jump, id: 'ranks-gallery', look: 'triptych_monolith' },
  { ...jump, id: 'ranks-white', look: 'white_void' },
  { ...jump, id: 'ranks-abyss', look: 'splintered_web' },
] as const;
