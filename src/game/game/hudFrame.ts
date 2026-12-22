/** Copies what the HUD shows into its store, once per rendered frame. */
import type { StoreApi } from 'zustand/vanilla';
import type { SimEvent } from '../../sim/events';
import type { Sim } from '../../sim/sim';
import { Run } from '../../sim/traits';
import type { CameraRig } from '../camera';
import type { CollapseController } from '../collapse';
import type { Flow } from '../flow';
import type { HudState } from '../hud/state';
import type { HudSync } from '../hudSync';
import type { GameModules } from '../modules';
import type { HubAccess } from './hubAccess';
import type { Point } from './targets';
import { GAME } from './tuning.data';

/** How far the interface has decayed, 0..1: from Friction (0..1) and from the story. */
export function interfaceDecay(friction: number, story: number): number {
  return Math.min(1, friction * GAME.frictionDecay + story);
}

export function createHudFrame(deps: {
  sim: Sim;
  canvas: HTMLCanvasElement;
  store: StoreApi<HudState>;
  hudSync: HudSync;
  rig: CameraRig;
  flow: Flow;
  hubAccess: Pick<HubAccess, 'leftOpenPanel' | 'talkShown'>;
  modules: Pick<GameModules, 'narrator'>;
  collapse: Pick<CollapseController, 'phase'>;
  /** Frames per second to show, 0 for none. */
  fps(): number;
}): (events: readonly SimEvent[], hero: Point, decay: number, dt: number) => void {
  const { sim, canvas, store, hudSync, rig, flow, hubAccess, modules, collapse } = deps;
  const viewport = { w: 0, h: 0 };

  return (events, hero, decay, dt) => {
    const run = sim.world.get(Run);
    viewport.w = canvas.clientWidth || window.innerWidth;
    viewport.h = canvas.clientHeight || window.innerHeight;
    const patch = hudSync.build(sim, events, rig, hero, viewport, dt);
    if (run?.flow === 'dead' && flow.state !== 'dead') flow.send({ type: 'DIED' });
    if (hubAccess.leftOpenPanel(run)) patch.openStation = null;
    else delete patch.openStation;
    patch.flow = flow.state;
    patch.decay = decay;
    const conversation = modules.narrator?.conversation?.() ?? null;
    patch.conversation = conversation;
    patch.collapsePhase = collapse.phase;
    patch.fps = deps.fps();
    store.setState(patch);
    hubAccess.talkShown(conversation);
  };
}
