import type { ZoneModule } from '../../content/contracts';
import { ensureDefaultSectorsRegistered, getZoneModule } from '../../content/registry';
import type { Item } from '../../items';
import { type Level, PROLOGUE_ZONE_ID } from '../../level';
import type { Sim } from '../../world/sim';
import { Clock, Enemy, Health, Run } from '../../world/traits';
import { inventory, run, type SimInternal } from '../internal';
import {
  advancePrologue,
  createPrologueState,
  getPrologueHudPrompt,
  isZone1UnlockedByPrologue,
  type PrologueEvent,
  type PrologueHudPrompt,
  type PrologueState,
} from '../prologueOnboarding';
import { prologueDropHeld, prologueStep, resumedPrologueState, spawnPrologueDrop } from '../prologueStep';
import { xpForLevel } from '../rating';
import { enterLevel } from './enterLevel';
import { refreshStats } from './playerStats';

function requirePrologueZone(): ZoneModule {
  ensureDefaultSectorsRegistered();
  const zone = getZoneModule('zone0_prologue');
  if (!zone) {
    throw new Error("Prologue zone module 'zone0_prologue' is not registered.");
  }
  return zone;
}

export interface PrologueHudState {
  readonly state: PrologueState;
  readonly prompt: PrologueHudPrompt;
  readonly zone1Unlocked: boolean;
}

/** Returns the current Prologue onboarding state for `sim` (defaults to skipped/completed). */
export function getPrologueState(sim: Sim): PrologueState {
  const existing = (sim as Sim & { prologue?: PrologueState }).prologue;
  if (existing) return existing;
  const fallback = createPrologueState({ skipPrologue: true });
  (sim as Sim & { prologue?: PrologueState }).prologue = fallback;
  return fallback;
}

/** Advances the live Prologue onboarding state machine for `sim` with a single deterministic event. */
export function advancePrologueEvent(sim: Sim, event: PrologueEvent): PrologueState {
  const current = getPrologueState(sim);
  const next = advancePrologue(current, event);
  if (next !== current) {
    (sim as Sim & { prologue?: PrologueState }).prologue = next;
  }
  return next;
}

/** Marks the first Outpost-04 Hub briefing complete, unlocking Sector 1 Zone 1 (`corroded_noir`). */
export function completePrologueHubBriefing(sim: Sim): PrologueState {
  return advancePrologueEvent(sim, { type: 'complete_hub_briefing' });
}

/** Returns true when Sector 1 Zone 1 (`corroded_noir`) is unlocked by the Prologue state. */
export function isPrologueZone1Unlocked(sim: Sim): boolean {
  return isZone1UnlockedByPrologue(getPrologueState(sim));
}

/** Returns the current Prologue state, HUD prompt, and Zone 1 unlock flag for `sim`. */
export function getPrologueHudState(sim: Sim): PrologueHudState {
  const state = getPrologueState(sim);
  return {
    state,
    prompt: getPrologueHudPrompt(state),
    zone1Unlocked: isZone1UnlockedByPrologue(state),
  };
}

/**
 * Starts a fresh Campaign Unit Level 1 run in the dedicated Zone 0 Prologue Corridor
 * (corroded_noir tileset, exactly 3 trivial Lv 1 enemies, East Exit Gate to Outpost-04 Hub).
 */
export function deployPrologueZone0(sim: Sim, seed?: number): void {
  const internal = sim as SimInternal;
  const world = internal.world;
  const r = run(world);
  r.level = 1;
  r.xp = 0;
  r.xpNext = xpForLevel(1);
  r.kills = 0;
  r.streak = 0;
  r.friction = 0;
  r.compliance = 0;
  r.sectorsCleared = 0;
  r.flow = 'playing';
  world.set(Run, r);

  internal.prologue = createPrologueState({ skipPrologue: false });
  internal.rarityPacing = undefined;
  internal.provingTrials = undefined;
  refreshStats(internal);
  const pe = internal.player;
  const h = pe?.get(Health);
  if (pe && h) pe.set(Health, { hp: h.max, max: h.max });

  // Already standing at its start and no step was made: the corridor is as new, and its pictures may be drawn already.
  const untouched =
    seed === undefined && sim.level.zoneId === PROLOGUE_ZONE_ID && world.get(Clock)?.tick === 0;
  if (!untouched) enterPrologueCorridor(internal, seed);
}

function enterPrologueCorridor(sim: SimInternal, seed?: number): void {
  const prologueZone = requirePrologueZone();
  if (!prologueZone.buildLevel) {
    throw new Error("Prologue zone module 'zone0_prologue' does not implement buildLevel().");
  }
  const corridor = prologueZone.buildLevel(seed ?? prologueZone.defaultSeed ?? 104) as Level;
  enterLevel(sim, corridor, 'tenement', 0);
}

/** Puts the player back at the corridor start after death or a reload; hostiles return only while the drop is not held. */
export function resumePrologue(sim: SimInternal): void {
  const state = resumedPrologueState(sim, getPrologueState(sim));
  sim.prologue = state;
  enterPrologueCorridor(sim);
  if (prologueDropHeld(sim, state) === 'none') return;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  sim.enemyExtra.clear();
  sim.guards = 0;
}

/** Runs the live prologue rules for this step (guaranteed drop, equip check, exit). */
export function stepPrologue(sim: SimInternal): void {
  prologueStep(sim, () => {
    const zone = requirePrologueZone();
    if (!zone.createGuaranteedDrop || !zone.guaranteedDropPoint) {
      throw new Error("Prologue zone module 'zone0_prologue' does not define its guaranteed drop.");
    }
    const item = zone.createGuaranteedDrop(inventory(sim.world).nextId++) as Item;
    const at = zone.guaranteedDropPoint();
    spawnPrologueDrop(sim, item, at.x, at.z);
    return item.id;
  });
}
