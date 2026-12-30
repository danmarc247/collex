import { createSim, destroySim } from '../../../../src/sim/create';
import { type ExtendedSaveData, parseSave, toSave } from '../../../../src/sim/save';
import { step } from '../../../../src/sim/step';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { REPAIR_SITES, type RepairSite, repairsToSave } from '../../../../src/sim/systems/outpostRepairs';
import { noActions } from '../../../../src/sim/world/actions';
import { walkable } from '../../../../src/sim/world/nav';
import { Position, PrevPosition, Run } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { descend, killAll, summonBoss } from '../../fixtures/campaignRun';

const sims: SimInternal[] = [];
export function closeSims(): void {
  for (const sim of sims.splice(0)) destroySim(sim);
}

export function open(save: unknown): SimInternal {
  const parsed = parseSave(JSON.parse(JSON.stringify(save)));
  if (!parsed) throw new Error('save refused');
  const sim = createSim({ seed: 7, scene: 'hub', save: parsed }) as SimInternal;
  sims.push(sim);
  return sim;
}

/** A character with all 15 Zones cleared, standing in the outpost at `depth`. */
export function veteranSave(depth = 4): ExtendedSaveData {
  const save = saveAt(4, { cleared: 3, level: 27 });
  return { ...save, run: { ...save.run, outpost: depth } };
}

export const reopen = (sim: SimInternal): SimInternal => open(toSave(sim));

/** Repairs in hand and repaired sites, as a save holds them. */
export const held = (sim: SimInternal) => repairsToSave(sim) ?? { unspent: 0, done: [] };

/** Back to an outpost, from a Zone or from another outpost. */
export function travel(sim: SimInternal, depth: number): void {
  step(sim, { ...noActions(), commands: [{ type: 'travel_hub', hubId: siteAt(depth).id }] });
  const r = sim.world.get(Run);
  if (r?.scene !== 'hub' || r.depth !== depth) throw new Error(`no way to outpost ${depth}`);
}

/** Free floor within reach of the site, as a player would stand there. */
export function spotAt(sim: SimInternal, site: RepairSite, distance = 1.4): { x: number; z: number } {
  for (let i = 0; i < 48; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 24;
    const p = { x: site.x + Math.sin(a) * distance, z: site.z + Math.cos(a) * distance };
    if (walkable(sim.nav, p.x, p.z)) return p;
  }
  throw new Error(`nobody can stand at ${site.id}`);
}

export function stand(sim: SimInternal, at: { x: number; z: number }): void {
  sim.player?.set(Position, { ...at });
  sim.player?.set(PrevPosition, { ...at });
  step(sim, noActions());
}

/** Presses interact once and lets go; returns what the step reported. */
export function press(sim: SimInternal) {
  step(sim, { ...noActions(), interact: true });
  const events = [...sim.events];
  step(sim, noActions());
  return events;
}

/** Plays a Zone again to its end: every floor down to the boss, then the boss. */
export function finishReplay(sim: SimInternal, contract?: string): void {
  step(sim, { ...noActions(), commands: [{ type: 'deploy_zone', zoneId: 'splintered_web', contract }] });
  if (sim.level.zoneId !== 'splintered_web') throw new Error('the replay did not start');
  for (let floor = 1; floor < 3; floor++) {
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
  killAll(sim, [summonBoss(sim)]);
  step(sim, noActions());
}

export const siteAt = (depth: number): RepairSite => {
  const site = REPAIR_SITES[depth];
  if (!site) throw new Error(`no site at ${depth}`);
  return site;
};
