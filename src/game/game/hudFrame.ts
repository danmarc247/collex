import { deathCost } from '../../sim/systems/deathPenalty';
/** Copies what the HUD shows into its store, once per rendered frame. */

import type { SimEvent } from '../../sim/events';
import type { Sim } from '../../sim/sim';
import { Run } from '../../sim/traits';
import type { CameraRig } from '../camera';
import type { CollapseController } from '../collapse';
import { createOutpostGateFeed } from '../contracts/outpostGate';
import { buildDeathRecap } from '../deathRecap';
import { finaleConversation, refusalNoticeView } from '../finale/finaleLink';
import type { Flow } from '../flow';
import type { HudSync } from '../hudSync';
import type { GameModules } from '../modules';
import type { HubAccess } from './hubAccess';
import type { Point } from './targets';
import { GAME } from './tuning.data';
import type { HudStore } from './types';

/** How far the interface has decayed, 0..1: from Friction (0..1) and from the story. */
export function interfaceDecay(friction: number, story: number): number {
  return Math.min(1, friction * GAME.frictionDecay + story);
}

export function refusalPhase(step: number | undefined) {
  if (step === undefined) return null;
  return step < 120 ? 'hex' : 'cursor';
}

export function createHudFrame(deps: {
  sim: Sim;
  canvas: HTMLCanvasElement;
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
  const { sim, canvas, store, hudSync, rig, flow, hubAccess, modules, collapse } = deps;
  const outpostGate = createOutpostGateFeed(() => modules.narrator);
  const viewport = { w: 0, h: 0 };

  return (events, hero, decay, dt) => {
    const run = sim.world.get(Run);
    viewport.w = canvas.clientWidth || window.innerWidth;
    viewport.h = canvas.clientHeight || window.innerHeight;
    const patch = hudSync.build(sim, events, rig, hero, viewport, dt);
    patch.outpostGate = outpostGate(sim);
    if (run?.flow === 'dead' && flow.state !== 'dead') {
      store.setState({ deathRecap: buildDeathRecap(sim), deathCost: deathCost(sim.world) });
      flow.send({ type: 'DIED' });
    }
    if (hubAccess.leftOpenPanel(run)) patch.openStation = null;
    else delete patch.openStation;
    patch.flow = flow.state;
    patch.decay = decay;
    const conversation = modules.narrator?.conversation?.() ?? null;
    patch.conversation = finaleConversation(sim, conversation);
    patch.refusalNotice = refusalNoticeView(sim, conversation);
    const step = collapse.refusalStep;
    patch.refusalStep = step;
    patch.collapsePhase = refusalPhase(step) ?? collapse.phase;
    patch.fps = deps.fps();
    store.setState(patch);
    hubAccess.talkShown(conversation);
  };
}
