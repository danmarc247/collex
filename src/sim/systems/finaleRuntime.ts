/**
 * Runs the finale inside the live simulation (OpenSpec change act4-finale): builds the arena, places the
 * twelve operatives and the Pale Sovereign, feeds `stepFinale` and publishes its cues as events.
 *
 * The Sovereign's own attacks are in `finaleSovereign.ts`, the numbers in `finaleTuning.ts`. While its
 * core is open nobody attacks: the player may answer by standing still.
 */
import type { Entity } from 'koota';
import type { Actions } from '../actions';
import { getSectorModule, getZoneModule, registerSectorStepHandler } from '../content/registry';
import type { Level } from '../level';
import { FINALE_CHAIR, finaleOperativeStations } from '../level/wetRoomFinale';
import type { Sim } from '../sim';
import { Clock, Corpse, Enemy, Health, Position, Run } from '../traits';
import { clearLiveBossState, registerLiveBoss } from './bossChoreography';
import { killEnemy, spawnEnemy } from './combat';
import {
  createFinale,
  type FinaleInput,
  type FinaleState,
  finaleAllowsAttack,
  finaleStart,
  stepFinale,
} from './finale';
import { holdBossAtCore, isBossAtCore, releaseBossFromCore, setSplatScale } from './finaleHold';
import {
  createSovereignAttacks,
  type SovereignAttacks,
  stepSovereignAttacks,
  stopSovereignAttacks,
} from './finaleSovereign';
import { FINALE_ARENA } from './finaleTuning';
import {
  enterLevel,
  getCampaignZoneEffectiveLevel,
  isPostFinaleFreeroam,
  recordFinaleBossDefeated,
  refreshStats,
} from './flowState';
import { emit, must, run, type SimInternal } from './internal';
import { grantSovereignVictory } from './sovereignVictory';

export type FinaleSay = 'address_done' | 'raise' | 'refuse' | 'quiet' | 'courtesy' | 'audit';

export interface FinaleRuntime {
  readonly level: Level;
  finale: FinaleState;
  operatives: Entity[];
  boss: Entity | null;
  /** What the story said since the last step. */
  addressDone: boolean;
  choice: FinaleInput['choice'];
  lastWords: FinaleInput['lastWords'];
  attacked: boolean;
  attacks: SovereignAttacks;
}

const runtimes = new WeakMap<object, FinaleRuntime>();

/** The running finale, or null outside its arena. */
export function finaleRuntime(sim: Sim): FinaleRuntime | null {
  const rt = runtimes.get(sim.world);
  return rt && rt.level === sim.level ? rt : null;
}

/** Travels to the arena. The story tells how far this character has come. */
export function enterFinale(
  sim: Sim,
  story: { readonly freeRoam: boolean; readonly chapterTold: boolean; readonly sovereignRisen: boolean },
): void {
  const s = sim as SimInternal;
  const zone = getZoneModule(FINALE_ARENA.zoneId);
  if (!zone?.buildLevel)
    throw new Error(`Zone module '${FINALE_ARENA.zoneId}' does not implement buildLevel().`);
  const seed = must(s.world.get(Clock)).seed;
  enterLevel(s, zone.buildLevel(seed) as Level, 'stacks', 0);
  // The arena has no way out until the finale is over.
  const r = run(s.world);
  r.exitOpen = false;
  s.world.set(Run, r);
  s.events = s.events.filter((ev) => ev.type !== 'exitOpen');

  const start = finaleStart(story);
  const rt: FinaleRuntime = {
    level: s.level,
    finale: createFinale({ start, freeRoam: story.freeRoam }),
    operatives: [],
    boss: null,
    addressDone: false,
    choice: null,
    lastWords: null,
    attacked: false,
    attacks: createSovereignAttacks(),
  };
  runtimes.set(s.world, rt);
  if (rt.finale.phase === 'sovereign') spawnSovereign(s, rt);
  else spawnOperatives(s, rt);
  if (rt.finale.phase === 'ensemble') wakeOperatives(rt);
}

function spawnOperatives(sim: SimInternal, rt: FinaleRuntime): void {
  const level = getCampaignZoneEffectiveLevel(sim, FINALE_ARENA.zoneLevel);
  rt.operatives = finaleOperativeStations().map((at) =>
    spawnEnemy(sim, at.kind, at.x, at.z, {
      pack: FINALE_ARENA.operativePack,
      elite: false,
      level,
      hpMult: FINALE_ARENA.operativeHpMult,
      angle: Math.atan2(sim.level.start.x - at.x, sim.level.start.z - at.z),
    }),
  );
}

/** Wakes all twelve at once. Not through `wakePack`, which may promote elites. */
function wakeOperatives(rt: FinaleRuntime): void {
  for (const e of rt.operatives) {
    const E = e.get(Enemy);
    if (E) e.set(Enemy, { ...E, awake: true, state: 'chase', stateSteps: 0 });
  }
}

function spawnSovereign(sim: SimInternal, rt: FinaleRuntime): void {
  const boss = spawnEnemy(sim, 'understudy', FINALE_CHAIR.x, FINALE_CHAIR.z - FINALE_ARENA.bossDistance, {
    pack: FINALE_ARENA.bossPack,
    elite: false,
    level: getCampaignZoneEffectiveLevel(sim, FINALE_ARENA.zoneLevel),
    awake: true,
    angle: 0,
    hpMult: FINALE_ARENA.bossHpMult,
  });
  registerLiveBoss(sim, boss, { bossArchetype: 'pale_sovereign', external: true });
  holdBossAtCore(sim.world, boss);
  rt.boss = boss;
}

/** A choice made in the conversation, sent as a command so that a run stays deterministic. */
export function finaleSay(sim: Sim, say: FinaleSay): void {
  const rt = finaleRuntime(sim);
  if (!rt) return;
  if (say === 'address_done') rt.addressDone = true;
  else if (say === 'raise' || say === 'refuse') rt.choice = say;
  else rt.lastWords = say;
}

const attacks = (a: Actions): boolean => a.attack || a.skill1 || a.skill2 || a.skill3 || a.skill4;

/** The player's actions as the finale allows them: without attacks while they mean nothing. */
export function finaleActions(sim: Sim, actions: Actions): Actions {
  const rt = finaleRuntime(sim);
  if (!rt) return actions;
  const allowed = finaleAllowsAttack(rt.finale);
  rt.attacked = allowed && attacks(actions);
  if (allowed || !attacks(actions)) return actions;
  return { ...actions, attack: false, skill1: false, skill2: false, skill3: false, skill4: false };
}

/** True while enemies and projectiles stand still: before the fight, at the open core, in Silence, at the end. */
export function finaleHoldsEnemies(sim: Sim): boolean {
  const rt = finaleRuntime(sim);
  if (!rt) return false;
  const { phase, core } = rt.finale;
  return core !== null || (phase !== 'ensemble' && phase !== 'sovereign');
}

const alive = (sim: SimInternal, e: Entity): boolean => sim.world.has(e) && e.has(Enemy);

/** Operatives recover twice as fast, and lie where they fell. Returns how many are down. */
function stepOperatives(sim: SimInternal, rt: FinaleRuntime): number {
  let down = 0;
  for (const e of rt.operatives) {
    if (alive(sim, e)) {
      const E = must(e.get(Enemy));
      if (rt.finale.phase === 'ensemble' && E.state === 'recover') {
        E.stateSteps++;
        e.set(Enemy, E);
      }
      continue;
    }
    down++;
    const corpse = sim.world.has(e) ? e.get(Corpse) : undefined;
    if (corpse && corpse.steps < FINALE_ARENA.lieFlatSteps / 2)
      e.set(Corpse, { ...corpse, steps: FINALE_ARENA.lieFlatSteps });
  }
  return down;
}

/** The Pale Sovereign falls: rewards, the record of the kill and the last step of the fight. */
function defeatSovereign(sim: SimInternal, boss: Entity): void {
  releaseBossFromCore(sim.world, boss);
  clearLiveBossState(sim.world, boss);
  const first = !isPostFinaleFreeroam(sim) && grantSovereignVictory(sim, must(boss.get(Position)));
  if (alive(sim, boss)) killEnemy(sim, boss, false, first ? 'paid' : 'normal');
  if (first) refreshStats(sim);
  recordFinaleBossDefeated(sim);
  const sector = getSectorModule('sector5');
  const progress = sector?.readFromSim?.(sim);
  if (sector && progress) {
    // Through the parser, which marks the arena as cleared.
    sector.writeToSim?.(sim, sector.parseProgress({ ...progress, finaleBossDefeated: true }));
  }
}

/** One step of the finale, after players, enemies and projectiles have moved. */
export function finaleStep(sim: SimInternal): void {
  const rt = finaleRuntime(sim);
  if (!rt) return;
  const r = run(sim.world);
  if (r.flow !== 'playing' || !sim.player) return;
  const f = rt.finale;
  const wasDefeated = f.defeated;
  const down = stepOperatives(sim, rt);

  let shockwave = false;
  if (rt.boss && alive(sim, rt.boss)) {
    if (f.phase === 'sovereign' && f.core === null && !coreReached(sim, rt)) {
      shockwave = stepSovereignAttacks(sim, rt.attacks, rt.boss);
    } else {
      stopSovereignAttacks(sim, rt.attacks, rt.boss);
    }
  }

  const pos = must(sim.player.get(Position));
  const health = must(sim.player.get(Health));
  const boss = rt.boss?.get(Health);
  const before = f.phase;
  const cues = stepFinale(f, {
    distanceToChair: Math.hypot(pos.x - FINALE_CHAIR.x, pos.z - FINALE_CHAIR.z),
    attack: rt.attacked,
    addressDone: rt.addressDone,
    choice: rt.choice,
    lastWords: rt.lastWords,
    refusalAllowed: r.friction >= FINALE_ARENA.refusalFriction,
    operativesDown: down,
    bossHealth: coreReached(sim, rt) ? 0 : boss ? boss.hp / boss.max : 1,
    playerHealth: health.hp / health.max,
    bossShockwave: shockwave,
  });
  rt.attacked = false;
  rt.choice = null;
  rt.lastWords = null;

  if (before === 'pivot' && f.phase === 'ensemble') wakeOperatives(rt);
  if (before === 'ensemble' && f.phase === 'sovereign') spawnSovereign(sim, rt);
  if (f.defeated && !wasDefeated && rt.boss) {
    defeatSovereign(sim, rt.boss);
    if (f.freeRoam) {
      // The arena uses the Stacks scene, but its return gate leads to Outpost V.
      const { x, z } = sim.level.exit;
      const level: Level = { ...sim.level, stations: [{ kind: 'exit', x, z, rot: 0 }] };
      sim.level = level;
      runtimes.set(sim.world, { ...rt, level });
      sim.world.set(Run, { ...run(sim.world), exitOpen: true });
      emit(sim, { type: 'exitOpen', x, z });
    }
  }
  setSplatScale(sim.level, f.phase === 'ensemble' ? FINALE_ARENA.ensembleSplatScale : 1);
  for (const cue of cues) emit(sim, { type: 'finale', cue });
}

function coreReached(sim: SimInternal, rt: FinaleRuntime): boolean {
  return rt.boss !== null && isBossAtCore(sim.world, rt.boss);
}

registerSectorStepHandler('sector5', (sim) => finaleStep(sim as SimInternal));
