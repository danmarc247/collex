import { PROPS, RATING } from '../../../sim/tuning';
import { STEP } from '../../../sim/world/sim';

export const outpost2 = {
  sectionSupply: 'OUTPOST II // RESTOCK TIER',
  sectionRepair: 'ARMOR & SHIELD REPAIR',
  sectionShield: 'HEAT-SHIELD CALIBRATION (OPT-02)',
  sectionFoundryCraft: 'OUTPOST II // SMELT-REFORGE FURNACE',
  /** Heat meter of the dock: in words, so that the warning does not rest on colour. */
  heatRail: { calm: 'THRM', warning: 'HEAT HIGH', overheated: 'OVERHEAT' },
  sectionSupplies: 'FIELD SUPPLIES // USED ON THEIR OWN',
  held: (have: number, max: number) => `You hold ${have} of ${max}`,
  full: 'You carry the most you can hold',
  needsTier: (tier: number) => `Needs Restock Tier ${tier}`,
  /** What the hero carries, beside the heat meter in the field. */
  vials: (n: number) => `VIALS ${n}`,
  /** Pairs in the bag, and in brackets how long the worn pair still holds. */
  cleats: (pairs: number, worn: number) => `CLEATS ${pairs}${worn > 0 ? ` (${worn}s)` : ''}`,
  shield: (charge: number, max: number, seconds: number) => `SHIELD ${charge}/${max} ${seconds}s`,
} as const;

export const outposts = {
  shop: {
    hub_gallery: 'OUTPOST III // OPTICS COUNTER',
    hub_bleach: 'OUTPOST IV // ARCHIVE DESK',
    hub_collapse: 'OUTPOST V // CONTRABAND TERMINAL',
  },
  bench: {
    hub_gallery: 'OUTPOST III // OPTICS BENCH',
    hub_bleach: 'OUTPOST IV // CIPHER VAULT',
    hub_collapse: 'OUTPOST V // PARADOX PRESS',
  },
  pick: 'PICK AN ITEM',
  pickGem: 'PICK A LENS OR CUE',
  services: (item: string) => `SERVICES // ${item}`,
  calibration: (pips: number) => `Calibration +${pips}`,
  calibrationNote: (max: number) => `Raises the item by one step, up to +${max}.`,
  calibrationFull: (max: number) => `MAX +${max}`,
  standing: (tier: number) => `STANDING TIER ${tier}`,
  points: (points: number, next: number | null) =>
    next === null
      ? `${points} points, the highest standing.`
      : `${points} of ${next} points. Trading, crafting and calibrating here raise it.`,
  restock: 'RESTOCK',
  sold: 'SOLD',
  convert: 'CONVERT',
  ascend: 'ASCEND',
  scrub: 'SCRUB',
  scrubNote: 'Replaces this module with another one.',
  make: 'MAKE',
  tune: 'TUNE',
  highestTier: 'Highest tier reached',
  insert: 'INSERT',
  insertName: (gem: string) => `Insert ${gem}`,
  insertNote: 'Goes into the free socket of this item.',
  insertSwaps: (gem: string) => `Takes the place of ${gem}, which returns to your bag.`,
  extract: 'TAKE OUT',
  extractNote: 'Returns to your bag undamaged.',
  inSocket: (gem: string) => `In socket: ${gem}`,
  locked: 'Locked. Unlock it first',
  forge: 'FORGE',
  imbue: 'IMBUE',
  reforge: 'REFORGE',
  needsFriction: (amount: number) => `Needs ${amount} ENTROPY`,
  frictionHint:
    'Paradox work runs on ENTROPY, and you earn it in the field: ' +
    `break a camera post (+${PROPS.cameraFriction}), ` +
    `stand still for ${Math.round(RATING.stillSteps * STEP)} seconds while enemies hunt you (+${RATING.stillFriction}), ` +
    `or return to an outpost without a single kill (+${RATING.emptySectorFriction}).`,
} as const;
