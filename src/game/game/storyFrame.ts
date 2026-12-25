/** The story in a rendered frame: lines that are said, and the Collapse Sequence after a refusal. */
import type { Pipeline } from '../../engine/look';
import { observeClock } from '../../sim/observations';
import { FINALE_ARENA } from '../../sim/systems';
import type { SimEvent } from '../../sim/world/events';
import { type Sim, STEP } from '../../sim/world/sim';
import type { CameraRig } from '../camera';
import type { CollapseController } from '../collapse';
import { subtitlesOf } from '../contracts/subtitles';
import type { HudSync } from '../hudSync';
import { createCollapseTrigger, rememberRefusal } from './endingWatch';
import type { GameModules } from './modules';
import type { Point } from './targets';

export function createStoryFrame(deps: {
  sim: Sim;
  testMode: boolean;
  useSaves?: boolean;
  /** The narrator loads after the game: read it anew each time. */
  modules: Pick<GameModules, 'narrator'>;
  collapse: CollapseController;
  rig: Pick<CameraRig, 'camera'>;
  pipeline: Pick<Pipeline, 'controls'>;
  hudSync: Pick<HudSync, 'bark'>;
  persist(): void;
}): (events: readonly SimEvent[], hero: Point, dt: number) => void {
  const { sim, modules, collapse, rig, pipeline, hudSync } = deps;
  let closedAt: number | undefined;
  const collapseTrigger = createCollapseTrigger();
  const say = (lines: readonly { speaker: string; line: string }[] | undefined): void => {
    for (const l of lines ?? []) hudSync.bark(l.speaker, l.line);
  };

  return (events, hero, dt) => {
    let collapseDt = dt;
    const lines = modules.narrator?.update(sim, events) ?? [];
    say(subtitlesOf(lines, modules.narrator?.conversation?.()));
    const refusal = collapseTrigger(modules.narrator);
    // Saved first: a reload during the Collapse continues after the ending.
    if (refusal === 'reached') {
      if (!deps.testMode) rememberRefusal(modules.narrator?.ending?.());
      if (deps.useSaves ?? !deps.testMode) deps.persist();
    } else if (refusal === 'start' && collapse.phase === 'idle') {
      if (sim.level?.zoneId === FINALE_ARENA.zoneId) closedAt = observeClock(sim)?.tick;
      else collapse.start();
    }
    if (closedAt !== undefined) {
      const elapsed = (observeClock(sim)?.tick ?? closedAt) - closedAt;
      if (collapse.phase !== 'idle' || elapsed >= 180) {
        closedAt = undefined;
        collapse.refusalStep = undefined;
        if (collapse.phase === 'idle') {
          collapse.start();
          // A single frame can span the entire prelude in fixed-step test mode.
          collapseDt = (elapsed - 180) * STEP;
        }
      } else collapse.refusalStep = elapsed;
    }
    if (collapse.phase === 'idle') return;
    collapse.update(collapseDt, rig.camera, pipeline.controls, hero);
    say(modules.narrator?.collapse?.());
  };
}
