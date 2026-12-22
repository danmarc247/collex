/** The story in a rendered frame: lines that are said, and the Collapse Sequence after a refusal. */
import type { Pipeline } from '../../engine/look';
import type { SimEvent } from '../../sim/events';
import type { Sim } from '../../sim/sim';
import type { CameraRig } from '../camera';
import type { CollapseController } from '../collapse';
import { createCollapseTrigger, rememberRefusal } from '../endingWatch';
import type { HudSync } from '../hudSync';
import type { GameModules } from '../modules';
import type { Point } from './targets';

export function createStoryFrame(deps: {
  sim: Sim;
  testMode: boolean;
  /** The narrator loads after the game: read it anew each time. */
  modules: Pick<GameModules, 'narrator'>;
  collapse: CollapseController;
  rig: Pick<CameraRig, 'camera'>;
  pipeline: Pick<Pipeline, 'controls'>;
  hudSync: Pick<HudSync, 'bark'>;
  persist(): void;
}): (events: readonly SimEvent[], hero: Point, dt: number) => void {
  const { sim, modules, collapse, rig, pipeline, hudSync } = deps;
  const collapseTrigger = createCollapseTrigger();
  const say = (lines: readonly { speaker: string; line: string }[] | undefined): void => {
    for (const l of lines ?? []) hudSync.bark(l.speaker, l.line);
  };

  return (events, hero, dt) => {
    say(modules.narrator?.update(sim, events));
    const refusal = collapseTrigger(modules.narrator);
    // Saved first: a reload during the Collapse continues after the ending.
    if (refusal === 'reached' && !deps.testMode) {
      rememberRefusal(modules.narrator?.ending?.());
      deps.persist();
    } else if (refusal === 'start' && collapse.phase === 'idle') collapse.start();
    if (collapse.phase === 'idle') return;
    collapse.update(dt, rig.camera, pipeline.controls, hero);
    say(modules.narrator?.collapse?.());
  };
}
