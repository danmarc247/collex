/** The story in a rendered frame: lines that are said, and the Collapse Sequence after a refusal. */
import type { StoryMood } from '../../engine/audio/api';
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

const COLLAPSE_ECHO_MAX = 6;
const COLLAPSE_ECHO_INTERVAL_S = 7;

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
  onStorySfx?(name: string): void;
  onBarkMood?(mood: StoryMood): void;
  persist(): void;
}): (events: readonly SimEvent[], hero: Point, dt: number) => void {
  const { sim, modules, collapse, rig, pipeline, hudSync } = deps;
  let closedAt: number | undefined;
  let collapseEchoCount = 0;
  let collapseEchoElapsed = 0;
  let nextCollapseEchoAt = 0;
  const collapseTrigger = createCollapseTrigger();
  const say = (
    lines: readonly { speaker: string; line: string; sfx?: string; mood?: string }[] | undefined,
  ): void => {
    if (!lines || lines.length === 0) return;
    let played: Set<string> | null = null;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!l) continue;
      hudSync.bark(l.speaker, l.line);
      if (l.sfx) {
        played ??= new Set<string>();
        if (!played.has(l.sfx)) {
          played.add(l.sfx);
          deps.onStorySfx?.(l.sfx);
        }
      }
      if (l.mood === 'hush' || l.mood === 'hold' || l.mood === 'void') {
        deps.onBarkMood?.(l.mood);
      }
    }
  };

  return (events, hero, dt) => {
    let collapseDt = dt;
    const lines = modules.narrator?.update(sim, events);
    if (lines && lines.length > 0) say(subtitlesOf(lines, modules.narrator?.conversation?.()));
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
    if (collapse.phase === 'idle') {
      collapseEchoCount = 0;
      collapseEchoElapsed = 0;
      nextCollapseEchoAt = 0;
      return;
    }
    collapse.update(collapseDt, rig.camera, pipeline.controls, hero);
    if (collapse.phase === 'running') {
      if (
        collapseEchoCount < COLLAPSE_ECHO_MAX &&
        collapseEchoElapsed >= nextCollapseEchoAt &&
        modules.narrator?.collapse
      ) {
        say(modules.narrator.collapse());
        collapseEchoCount++;
        nextCollapseEchoAt = collapseEchoElapsed + COLLAPSE_ECHO_INTERVAL_S;
      }
      collapseEchoElapsed += Math.max(0, collapseDt);
    }
  };
}
