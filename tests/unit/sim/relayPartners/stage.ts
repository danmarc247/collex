/** A character past the 15 first clears, with an operator on the line and an empty floor to stage a call on. */
import type { Entity } from 'koota';
import { createSim, destroySim } from '../../../../src/sim/create';
import { type ExtendedSaveData, parseSave, toSave } from '../../../../src/sim/save';
import { step } from '../../../../src/sim/step';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { type PartnerId, readPartnerCall } from '../../../../src/sim/systems/relayPartners';
import { type Command, noActions } from '../../../../src/sim/world/actions';
import { lineOfSight, walkable } from '../../../../src/sim/world/nav';
import { Enemy, Facing, Position, PrevPosition } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { descend, killAll, summonBoss } from '../../fixtures/campaignRun';
import { player, spawn } from '../helpers';

const sims: SimInternal[] = [];
export function closeAll(): void {
  for (const sim of sims.splice(0)) destroySim(sim);
}

export function start(save: ExtendedSaveData, seed = 7): SimInternal {
  const sim = createSim({ seed, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  return sim;
}
export const cleared = (seed = 7) => start(saveAt(4, { cleared: 3, level: 27 }), seed);

export function reopen(sim: SimInternal, damage?: (save: Record<string, unknown>) => void): SimInternal {
  const raw = JSON.parse(JSON.stringify(toSave(sim)));
  damage?.(raw);
  const save = parseSave(raw);
  if (!save) throw new Error('save refused');
  return start(save);
}

export const send = (sim: SimInternal, command: Command) =>
  step(sim, { ...noActions(), commands: [command] });
export const choose = (sim: SimInternal, operator: PartnerId | null) =>
  send(sim, { type: 'choose_partner', operator });
export const deploy = (sim: SimInternal, zoneId: string) => {
  send(sim, { type: 'deploy_zone', zoneId });
  if (sim.level.zoneId !== zoneId) throw new Error(`not deployed to ${zoneId}`);
};
export const travelHome = (sim: SimInternal) => send(sim, { type: 'travel_hub', hubId: 'hub_collapse' });

/** Every floor down to the boss, then the boss. */
export function finish(sim: SimInternal, floors: number): void {
  for (let floor = 1; floor < floors; floor++) {
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
  killAll(sim, [summonBoss(sim)]);
  step(sim, noActions());
}

export const callOf = readPartnerCall;

/** Steps until `done` or the limit. Returns the steps taken, or -1. */
export function until(sim: SimInternal, limit: number, done: () => boolean): number {
  for (let i = 1; i <= limit; i++) {
    step(sim, noActions());
    if (done()) return i;
  }
  return -1;
}

export interface Stage {
  readonly x: number;
  readonly z: number;
  /** Where the hero looks. */
  readonly angle: number;
}

/** A place `distance` m ahead of the hero (behind, when negative) and `side` m to the left. */
export const placeAt = ({ x, z, angle }: Stage, distance: number, side = 0) => ({
  x: x + Math.sin(angle) * distance + Math.cos(angle) * side,
  z: z + Math.cos(angle) * distance - Math.sin(angle) * side,
});

/** Empties the floor and stands the hero where a lane of `length` m is free both ahead and behind. */
export function clearStage(sim: SimInternal, length: number): Stage {
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const { nav, level } = sim;
  for (const angle of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4])
    for (let z = 1; z < nav.h; z += 1)
      for (let x = 1; x < nav.w; x += 1) {
        const at = { x, z, angle };
        const free = [-1.5, 0, 1.5].every((side) => {
          const a = placeAt(at, -length, side);
          const b = placeAt(at, length, side);
          return (
            walkable(nav, a.x, a.z) && walkable(nav, b.x, b.z) && lineOfSight(nav, level, a.x, a.z, b.x, b.z)
          );
        });
        if (!free) continue;
        const hero = player(sim);
        hero.set(Position, { x, z });
        hero.set(PrevPosition, { x, z });
        hero.set(Facing, { angle, prev: angle });
        return at;
      }
  throw new Error(`no free lane of ${length} m`);
}

/** An awake group of stand-ins, `distance` m ahead of the hero or behind. */
export function group(
  sim: SimInternal,
  stage: Stage,
  distance: number,
  { pack = 900, count = 3 } = {},
): Entity[] {
  return Array.from({ length: count }, (_, i) => {
    const at = placeAt(stage, distance, (i - (count - 1) / 2) * 0.9);
    return spawn(sim, 'standin', at.x, at.z, { pack, level: 27, awake: true });
  });
}
