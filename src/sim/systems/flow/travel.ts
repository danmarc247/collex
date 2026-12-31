import { activeSector } from '../../content/registry';
import type { SceneId } from '../../world/actions';
import { Drop, Health, Player, Run } from '../../world/traits';
import { isOutpostOpen } from '../campaignGate';
import { settleDeath } from '../deathPenalty';
import { enterFinale, finaleRuntime } from '../finaleRuntime';
import {
  advancePrologueEvent,
  hubSector,
  isOutpost2Open,
  leaveSector,
  liveSector1States,
  loadLevel,
  nextStop,
  requireSector2Ops,
  resumePrologue,
} from '../flowState';
import { must, run, type SimInternal } from '../internal';
import { clearPassingEffects } from '../playerRecovery';
import { inActivePrologue } from '../prologueStep';
import { cancelActiveSkill, getSkillLoadout } from '../skills';

export function exitTravel(sim: SimInternal): boolean {
  const r = run(sim.world);
  if (r.scene === 'hub' || !r.exitOpen || r.nearStation !== 'exit') return false;
  const active = activeSector(sim);
  if (active?.travel) return active.travel.exit(sim);
  if (sim.prologue && !sim.prologue.prologueCompleted) {
    advancePrologueEvent(sim, { type: 'enter_hub' });
    loadLevel(sim, 'hub', 0);
    return true;
  }
  const to = nextStop(r.scene);
  leaveSector(sim, true);
  const nextDepth = to.scene === 'hub' ? hubSector(run(sim.world)) : to.depth;
  loadLevel(sim, to.scene, nextDepth);
  return true;
}

/** Validates and performs a travel command. */
export function travel(sim: SimInternal, to: SceneId, depth?: number): boolean {
  const r = run(sim.world);
  if (r.flow !== 'playing') return false;
  if (to === 'hub') {
    // The only ways out of the prologue are its exit and Skip Tutorial.
    if (r.scene === 'hub' || inActivePrologue(sim)) return false;
    if (depth !== undefined && (!Number.isInteger(depth) || depth < 0 || !isOutpostOpen(sim, depth)))
      return false;
    const active = activeSector(sim);
    const homeDepth = active ? active.hub.hubIndex - 1 : hubSector(r);
    active?.travel?.checkpoint(sim);
    leaveSector(sim, false);
    loadLevel(sim, 'hub', depth ?? homeDepth);
    return true;
  }
  if (r.scene === 'hub') {
    if (r.nearStation !== 'gate' || (to !== 'tenement' && to !== 'foundry')) return false;
    // Sector II starts at Outpost II; from Outpost-04 it stays shut until the transit is open.
    if (to === 'foundry' && r.depth === 0 && !isOutpost2Open(sim)) return false;
    loadLevel(sim, to, 0);
    return true;
  }
  const n = nextStop(r.scene);
  if (n.scene === to) return exitTravel(sim);
  return false;
}

/** Command respawn: retry the floor or return with full health. The death itself is booked already. */
export function respawn(sim: SimInternal, retryFloor = false): boolean {
  if (run(sim.world).flow !== 'dead') return false;
  settleDeath(sim);
  for (const drop of sim.world.query(Drop)) drop.destroy();
  const r = run(sim.world);
  // The death step already reset the floor checkpoint. Never save the failed attempt.
  const active = activeSector(sim);
  const first = liveSector1States.get(sim.world);
  const fallback = first?.dirty && !first.progress.canAccessOutpost2 ? 0 : hubSector(r);
  const destination = active ? active.hub.hubIndex - 1 : fallback;
  r.flow = 'playing';
  r.streak = 0;
  r.streakSteps = 0;
  sim.world.set(Run, r);
  const pe = must(sim.player);
  const P = must(pe.get(Player));
  P.state = 'idle';
  P.stateSteps = 0;
  P.energy = P.energyMax;
  P.staticDebt = 0;
  pe.set(Player, P);
  const h = must(pe.get(Health));
  pe.set(Health, { hp: h.max, max: h.max });
  clearPassingEffects(sim);
  cancelActiveSkill(getSkillLoadout(sim));
  if (sim.act2Hazards) {
    requireSector2Ops().resetAct2HazardExposure(sim);
  }
  if (inActivePrologue(sim)) {
    resumePrologue(sim);
    return true;
  }
  const arena = retryFloor && finaleRuntime(sim)?.finale;
  if (arena) {
    const phase = arena.silenceFrom ?? arena.phase;
    enterFinale(sim, {
      freeRoam: arena.freeRoam,
      chapterTold: phase !== 'approach' && phase !== 'address',
      sovereignRisen: phase === 'sovereign',
    });
    return true;
  }
  const point = retryFloor && active?.travel?.playedFloor(sim);
  // A death clears the saved checkpoint. Late sectors deploy from it directly.
  if (point) active?.travel?.checkpoint(sim, point);
  if (point && active?.travel?.deploy(sim, point.zoneId, { floorIndex: point.floor })) return true;
  loadLevel(sim, 'hub', destination);
  return true;
}
