import type { LoadStep } from './progress';

/** Before the title. Times from a first visit on the reference machine; every load corrects them. */
export const BOOT_STEPS = [
  { id: 'code', ms: 500 },
  { id: 'card', ms: 600 },
  { id: 'modules', ms: 500 },
  { id: 'game', ms: 500 },
  { id: 'files', ms: 1500 },
  { id: 'models', ms: 1500 },
  { id: 'build', ms: 1800 },
  { id: 'shaders', ms: 2500 },
] as const satisfies readonly LoadStep[];

/** Between two places. */
export const TRAVEL_STEPS = [
  { id: 'place', ms: 250 },
  { id: 'build', ms: 1800 },
  { id: 'shaders', ms: 2500 },
  { id: 'settle', ms: 300 },
] as const satisfies readonly LoadStep[];

export type BootStep = (typeof BOOT_STEPS)[number]['id'];
export type TravelStep = (typeof TRAVEL_STEPS)[number]['id'];

/** What the page says about each step. */
export const BOOT_TEXT: Readonly<Record<BootStep, string>> = {
  code: 'READING THE GAME',
  card: 'WAKING THE GRAPHICS CARD',
  modules: 'LOADING SOUND AND STORY',
  game: 'PREPARING THE TITLE',
  files: 'DOWNLOADING THE FIRST PLACE',
  models: 'UNPACKING FIGURES AND SURFACES',
  build: 'BUILDING THE FIRST PLACE',
  shaders: 'COMPILING LIGHT AND MATERIALS',
};

export const TRAVEL_TEXT: Readonly<Record<TravelStep, string>> = {
  place: 'DRAWING THE MAP',
  build: 'BUILDING THE PLACE',
  shaders: 'COMPILING LIGHT AND MATERIALS',
  settle: 'FIRST PICTURE',
};
