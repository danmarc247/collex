import { observedDeathCost } from '../../sim/systems';

/** Copies what the HUD shows into its store, once per rendered frame. */

import { observeRun } from '../../sim/observations';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { CameraRig } from '../camera';
import type { CollapseController } from '../collapse';
import { createOutpostFeed } from '../contracts/outpostFeed';
import { finaleConversation, refusalNoticeView } from '../finale';
import type { Flow } from '../flow';
import type { HudSync } from '../hudSync';
import { buildDeathRecap } from './deathRecap';
import type { HubAccess } from './hubAccess';
import type { GameModules } from './modules';
import type { Point } from './targets';
import { GAME } from './tuning.data';
import type { HudStore } from './types';
import type { Viewport } from './viewport';

/** How far the interface has decayed, 0..1: from Friction (0..1) and from the story, unless the debug view forces it. */
export function interfaceDecay(friction: number, story: number, forced: number | null = null): number {
  return forced ?? Math.min(1, friction * GAME.frictionDecay + story);
}

export function refusalPhase(step: number | undefined) {
  if (step === undefined) return null;
  return step < 120 ? 'hex' : 'cursor';
}

export function createHudFrame(deps: {
  rehearsal?: (() => import('../contracts/hudState').StoryConversation | null) | undefined;
  sim: Sim;
  viewport: Viewport['cssSize'];
  store: HudStore;
  hudSync: HudSync;
  rig: CameraRig;
  flow: Flow;
  hubAccess: Pick<HubAccess, 'leftOpenPanel' | 'talkShown'>;
  modules: Pick<GameModules, 'narrator'>;
  collapse: Pick<CollapseController, 'phase' | 'refusalStep'>;
  /** Frames per second to show, 0 for none. */
  fps(): number;
}): (events: readonly SimEvent[], hero: Point, decay: number, dt: number) => void {
  const { sim, viewport, store, hudSync, rig, flow, hubAccess, modules, collapse } = deps;
  const outpostFeed = createOutpostFeed(() => modules.narrator);

  return (events, hero, decay, dt) => {
    const run = observeRun(sim);
    const patch = hudSync.build(sim, events, rig, hero, viewport, dt);
    Object.assign(patch, outpostFeed(sim));
    if (run?.flow === 'dead' && flow.state !== 'dead') {
      store.setState({ deathRecap: buildDeathRecap(sim), deathCost: observedDeathCost(sim) });
      flow.send({ type: 'DIED' });
    }
    patch.openStation = hubAccess.leftOpenPanel(run) ? null : store.getState().openStation;
    patch.flow = flow.state;
    patch.decay = decay;
    const conversation = deps.rehearsal ? deps.rehearsal() : (modules.narrator?.conversation?.() ?? null);
    if (deps.rehearsal) patch.sectorClearance = null;
    patch.conversation = finaleConversation(sim, conversation);
    patch.refusalNotice = refusalNoticeView(sim, conversation);
    const step = collapse.refusalStep;
    patch.refusalStep = step;
    patch.collapsePhase = refusalPhase(step) ?? collapse.phase;
    patch.fps = Math.round(deps.fps());
    store.setState(patch);
    hubAccess.talkShown(conversation);
  };
}
