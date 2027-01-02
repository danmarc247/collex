import { operatorStandWorld } from '../../../shared/operatorStand';
import { nearTelemetryWall, TELEMETRY_WALL_SPOT } from '../../level';
import { STATION_OF_ROLE } from '../../npc/postStoryCast';
import { PLAYER } from '../../tuning';
import type { Actions } from '../../world/actions';
import { Position, Run } from '../../world/traits';
import { must, run, type SimInternal } from '../internal';
import { repairDistance } from '../outpostRepairs';
import { exitTravel } from './travel';

/** Station proximity: nearest station within range. */
export function updateNear(sim: SimInternal): void {
  const r = run(sim.world);
  let kind: typeof r.nearStation = '';
  let index = -1;
  const pe = sim.player;
  if (pe) {
    const p = must(pe.get(Position));
    let best: number =
      r.scene === 'hub' ? Math.min(PLAYER.stationRange, repairDistance(sim, p)) : PLAYER.stationRange;
    const wallDistance = nearTelemetryWall(r, p)
      ? Math.hypot(p.x - TELEMETRY_WALL_SPOT.x, p.z - TELEMETRY_WALL_SPOT.z)
      : Infinity;
    sim.level.stations.forEach((s, i) => {
      const stand = r.scene === 'hub' ? operatorStandWorld(s) : null;
      const operator =
        r.scene === 'hub' && r.depth === 0
          ? sim.npcs?.hub?.operators.find((o) => STATION_OF_ROLE[o.id] === s.kind)
          : undefined;
      const standDistance = stand ? Math.hypot(stand.x - p.x, stand.z - p.z) : Infinity;
      const operatorDistance = operator ? Math.hypot(operator.x - p.x, operator.z - p.z) : Infinity;
      const charDistance = Math.min(standDistance, operatorDistance);
      const desk = Math.hypot(s.x - p.x, s.z - p.z);
      const d = charDistance < wallDistance ? Math.min(charDistance, desk) : desk;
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
