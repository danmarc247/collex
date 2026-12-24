import { PLAYER } from '../../tuning';
import type { Actions } from '../../world/actions';
import { Position, Run } from '../../world/traits';
import { must, run, type SimInternal } from '../internal';
import { exitTravel } from './travel';

/** Station proximity: nearest station within range. */
export function updateNear(sim: SimInternal): void {
  const r = run(sim.world);
  let kind: typeof r.nearStation = '';
  let index = -1;
  const pe = sim.player;
  if (pe) {
    const p = must(pe.get(Position));
    let best: number = PLAYER.stationRange;
    sim.level.stations.forEach((s, i) => {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d <= best) {
        best = d;
        kind = s.kind;
        index = i;
      }
    });
  }
  if (kind !== r.nearStation || index !== r.nearStationIndex) {
    r.nearStation = kind;
    r.nearStationIndex = index;
    sim.world.set(Run, r);
  }
}

/** Interact: the open exit leads onward. Vendors are opened by the HUD. */
export function interactStep(sim: SimInternal, actions: Actions): void {
  if (!actions.interact) return;
  updateNear(sim);
  exitTravel(sim);
}
