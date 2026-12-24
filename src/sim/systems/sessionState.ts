import { createShiftIntro, shiftGreeting, shiftTravel } from '../world/shiftIntro';
import type { PaintDecaySteps, Sim } from '../world/sim';
import type { SimInternal } from './internal';
import { createPrologueState } from './prologueOnboarding';

/** What the game tells the simulation outside a step. Only these functions write it; the game never assigns. */

/** The tutorial counts as done, for a player who is past it or asked to skip it. */
export function skipTutorial(sim: Sim): void {
  sim.prologue = createPrologueState({ skipPrologue: true });
}

/** Starts the guide of the first shift anew, or marks it as over. */
export function beginShiftGuide(sim: Sim, skip: boolean): void {
  sim.shiftIntro = createShiftIntro({ skipIntro: skip });
}

/** The guide as it stands right after the first ride from the corridor to Outpost-04. */
export function arriveAtFirstShift(sim: Sim): void {
  sim.shiftIntro = shiftTravel(createShiftIntro(), true, true);
}

/** The player addressed the operator of this station. */
export function noteStationVisit(sim: Sim, station: string): void {
  if (sim.shiftIntro) sim.shiftIntro = shiftGreeting(sim.shiftIntro, station);
}

/** How long paint stays, from the next place on. */
export function choosePaintDecay(sim: Sim, steps: PaintDecaySteps): void {
  sim.nextPaintDecaySteps = steps;
}

/** Shares the talks already heard, and the ending once there is one, with operators and map. */
export function shareStory(sim: Sim, seenBeatIds: ReadonlySet<string>, ending?: () => string): void {
  sim.seenBeatIds = seenBeatIds;
  if (ending) sim.storyEnding = ending;
}

export type FoundryVariant = 'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew';

/** Turns the loaded foundry into one of its variants, which differ in look and hazards. */
export function applyFoundryVariant(sim: Sim, variant: FoundryVariant): void {
  sim.level.zoneId = variant;
  sim.level.tilesetId = variant;
  const hazards = (sim as SimInternal).act2Hazards;
  if (hazards) hazards.zoneId = variant;
}
