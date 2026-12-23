import { prepareReview } from './reviewStart';

/** The simulation a page load starts with: from the save, or new, at the place the address asks for. */

import { parseSave } from '../../sim/save';
import type { Sim } from '../../sim/sim';
import { setActiveChassisProfile } from '../../sim/systems/chassisProfiles';
import { type CharacterSession, createCharacterSession } from '../characterSession';
import { startLocalSession } from '../contracts/simTransport';
import { jumpToZone } from '../deployZone';
import { getActiveSlot, loadRoster } from '../rosterStorage';
import { paintDuration } from './paintDecay';
import type { GameOptions } from './types';

export interface StartState {
  readonly sim: Sim;
  readonly session: CharacterSession;
  readonly save: ReturnType<typeof parseSave>;
  /** Seed of the character: the one in the save wins over the one of the page. */
  readonly seed: number;
  readonly useSaves: boolean;
}

/** Foundry levels that differ only in their look and hazards; the address can ask for one directly. */
const FOUNDRY_VARIANTS = ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'] as const;

function applyFoundryVariant(sim: Sim, zone: string | null | undefined): void {
  const variant = FOUNDRY_VARIANTS.find((id) => id === zone);
  if (sim.level.theme !== 'foundry' || !variant) return;
  sim.level.zoneId = variant;
  sim.level.tilesetId = variant;
  if (sim.act2Hazards) sim.act2Hazards.zoneId = variant;
}

export function createStartState(opts: GameOptions): StartState {
  const { testMode, review } = opts;
  const useSaves = !review && (opts.useSaves ?? !testMode);
  const save = useSaves ? parseSave(opts.rawSave) : null;
  const seed = review?.seed ?? save?.seed ?? opts.seed;
  const sim = startLocalSession({
    seed,
    paintDecaySteps: paintDuration(opts.settings.paintDecay, testMode, globalThis.location?.search),
    scene: review?.scene ?? opts.scene ?? 'hub',
    skipPrologue: !!review || testMode || Boolean(save),
    ...(review && 'depth' in review ? { depth: review.depth } : {}),
    ...(!review && opts.depth != null ? { depth: opts.depth } : {}),
    ...(save ? { save } : {}),
  });
  const slot = review ? null : opts.loadedSlot === undefined ? getActiveSlot(loadRoster()) : opts.loadedSlot;
  const session = createCharacterSession({
    loadedSlot: slot,
    hasSave: save !== null,
    legacyFixture: testMode && useSaves,
  });
  if (testMode && useSaves) session.begin();
  if (!testMode) {
    if (slot && !save) setActiveChassisProfile(sim, slot.chassisProfile);
    if (slot && save) {
      const { level, sectorsCleared } = save.run;
      session.recordProgress({ unitLevel: level, sectorClearedCount: sectorsCleared });
    }
  }
  if (review) prepareReview(sim, review);
  else applyFoundryVariant(sim, opts.zone);
  // Dev and test builds can jump straight into a Zone of Sectors III to V, through the normal deployment.
  if (!review && (testMode || import.meta.env.DEV)) jumpToZone(sim, opts.zone);
  return { sim, session, save, seed, useSaves };
}
