import type { StationKind } from '../../sim/level';
import type { StoryContext } from './context';

/**
 * The game's numbers as ink variables. Asking ink costs far more than remembering what it said:
 * `revision` counts the changes of everything its answers rest on, which is these numbers and, whenever
 * ink runs, its own variables (`inkRan`). An answer holds as long as the revision does.
 */
export function createInkInputs(setVar: (name: string, value: number | string) => void) {
  let revision = 0;
  let written = '';
  return {
    get revision() {
      return revision;
    },
    inkRan(): void {
      revision++;
    },
    write(ctx: StoryContext, station: StationKind | ''): void {
      // Changes on every step, but no function that the director asks reads it.
      setVar('tick', ctx.tick);
      const numbers = {
        scene: ctx.scene,
        station,
        zone: ctx.zone ?? '',
        depth: ctx.depth,
        sectors: ctx.sectorsCleared,
        deaths: ctx.deaths,
        kills: ctx.kills,
        compliance: ctx.compliance,
        friction: ctx.friction,
      };
      const now = Object.values(numbers).join('|');
      if (written === `${revision}|${now}`) return;
      written = `${++revision}|${now}`;
      for (const [name, value] of Object.entries(numbers)) setVar(name, value);
    },
  };
}
