/**
 * Runs the finale inside the live simulation (OpenSpec change act4-finale): builds the arena, places the
 * twelve operatives and the Pale Sovereign, feeds `stepFinale` and publishes its cues as events.
 *
 * The Sovereign's own attacks are in `finaleSovereign.ts`, the numbers in `finaleTuning.ts`. While its
 * core is open nobody attacks: the player may answer by standing still.
 */
import type { Entity } from 'koota';
import { getSectorModule, getZoneModule, registerSectorStepHandler } from '../content/registry';
import { FINALE_CHAIR, finaleOperativeStations, type Level } from '../level';
import type { Actions, Command } from '../world/actions';
import type { Sim } from '../world/sim';
import { Clock, Corpse, Enemy, Health, Position } from '../world/traits';
import { clearLiveBossState, registerLiveBoss } from './bossChoreography';
import { killEnemy, spawnEnemy } from './combat';
import {
  createFinale,
  type FinaleInput,
  type FinaleSilenceState,
  type FinaleState,
  finaleAllowsAttack,
  finaleSilenceStage,
  finaleStart,
  stepFinale,
} from './finale';
import { holdFinaleGate, leaveFinale } from './finaleGate';
import { holdBossAtCore, isBossAtCore, releaseBossFromCore, setSplatScale } from './finaleHold';
import {
  announceCollapse,
  createSovereignAttacks,
  type SovereignAttacks,
  stepSovereignAttacks,
  stopSovereignAttacks,
} from './finaleSovereign';
import { FINALE_ARENA } from './finaleTuning';
import {
  enterLevel,
  getCampaignZoneEffectiveLevel,
  isFinaleBossDefeated,
  recordFinaleBossDefeated,
  recordStoryOver,
  refreshStats,
} from './flowState';
import { emit, must, run, type SimInternal } from './internal';
import { grantSovereignVictory } from './sovereignVictory';

export type FinaleSay = Extract<Command, { type: 'finale' }>['say'];

export interface FinaleRuntime {
  readonly level: Level;
  /** Decided on arrival, like the story does: standing still in the arena raises friction. */
  readonly refusalAllowed: boolean;
  finale: FinaleState;
  operatives: Entity[];
  boss: Entity | null;
  /** What the story said since the last step. */
  addressDone: boolean;
  choice: FinaleInput['choice'];
  lastWords: FinaleInput['lastWords'];
  attacked: boolean;
  /** The long scene of the current phase: while it is open, nobody attacks and no step of the finale passes. */
  scene: 'none' | 'open' | 'told';
  attacks: SovereignAttacks;
}

const runtimes = new WeakMap<object, FinaleRuntime>();

/** The running finale, or null outside its arena. */
export function finaleRuntime(sim: Sim): FinaleRuntime | null {
  const rt = runtimes.get(sim.world);
  return rt && rt.level === sim.level ? rt : null;
}

/** Current Silence beat progression inside the finale arena, or null outside it. */
export function finaleSilence(sim: Sim): FinaleSilenceState | null {
  const rt = finaleRuntime(sim);
  return rt ? finaleSilenceStage(rt.finale) : null;
}

/** True while the Pale Sovereign is telegraphing or executing one of its special attacks. */
export function isPaleSovereignCasting(sim: Sim): boolean {
  const rt = finaleRuntime(sim);
  return rt !== null && rt.attacks.special !== null;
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
  holdFinaleGate(s, false, false);
  const r = run(s.world);

  const freeRoam = story.freeRoam || isFinaleBossDefeated(sim);
  const start = finaleStart({ ...story, freeRoam });
  const rt: FinaleRuntime = {
    level: s.level,
    refusalAllowed: !freeRoam && r.friction >= FINALE_ARENA.refusalFriction,
    finale: createFinale({ start, freeRoam }),
    operatives: [],
    boss: null,
    addressDone: false,
    choice: null,
    lastWords: null,
    attacked: false,
    scene: 'none',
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
    damageMult: FINALE_ARENA.bossDamageMult,
  });
  registerLiveBoss(sim, boss, {
    zoneId: FINALE_ARENA.zoneId,
    bossArchetype: 'pale_sovereign',
    external: true,
  });
  holdBossAtCore(sim.world, boss);
  rt.boss = boss;
}

/** A choice made in the conversation, sent as a command so that a run stays deterministic. */
export function finaleSay(sim: Sim, say: FinaleSay): void {
  if (say === 'over') {
    recordStoryOver(sim);
    return;
  }
  const rt = finaleRuntime(sim);
  if (!rt) return;
  if (say === 'address_done') rt.addressDone = true;
  else if (say === 'listen') rt.scene = 'open';
  else if (say === 'listened') rt.scene = 'told';
  else if (say === 'raise' || say === 'refuse') rt.choice = say;
  else rt.lastWords = say;
}

const attacks = (a: Actions): boolean => a.attack || a.skill1 || a.skill2 || a.skill3 || a.skill4;

/** The player's actions as the finale allows them: without attacks while they mean nothing. */
export function finaleActions(sim: Sim, actions: Actions): Actions {
  const rt = finaleRuntime(sim);
  if (!rt) return actions;
  const allowed = rt.scene !== 'open' && finaleAllowsAttack(rt.finale);
  rt.attacked = allowed && attacks(actions);
  if (allowed || !attacks(actions)) return actions;
  return { ...actions, attack: false, skill1: false, skill2: false, skill3: false, skill4: false };
}

/** True while enemies and projectiles stand still: before the fight, at the open core, in Silence, at the end. */
export function finaleHoldsEnemies(sim: Sim): boolean {
  const rt = finaleRuntime(sim);
  if (!rt) return false;
  const { phase, core } = rt.finale;
  return rt.scene === 'open' || core !== null || (phase !== 'ensemble' && phase !== 'sovereign');
}

/** True from the defeat in the story until its closing lines are read: rewards are announced after them. */
export function finaleTellsEnd(sim: Sim): boolean {
  const rt = finaleRuntime(sim);
  return rt !== null && rt.finale.ending === 'renewal' && rt.scene !== 'told';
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
  const first = !isFinaleBossDefeated(sim);
  const story = !finaleRuntime(sim)?.finale.freeRoam;
  const pos = boss.get(Position) ?? FINALE_CHAIR;
  if (alive(sim, boss)) {
    killEnemy(sim, boss, false, first ? (rolls) => grantSovereignVictory(sim, pos, rolls, story) : undefined);
  }
  if (first) refreshStats(sim);
  // What it called falls with it: the fight is over, and nothing may stay behind frozen.
  for (const e of [...sim.world.query(Enemy)]) killEnemy(sim, e, false);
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
  if (rt.scene === 'open' && rt.finale.phase === 'sovereign') {
    rt.attacked = false;
    if (rt.boss && alive(sim, rt.boss)) stopSovereignAttacks(sim, rt.attacks, rt.boss);
    return;
  }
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
  const sealed = f.core === null;
  const cues = stepFinale(f, {
    distanceToChair: Math.hypot(pos.x - FINALE_CHAIR.x, pos.z - FINALE_CHAIR.z),
    attack: rt.attacked,
    addressDone: rt.addressDone,
    choice: rt.choice,
    lastWords: rt.lastWords,
    refusalAllowed: rt.refusalAllowed,
    operativesDown: down,
    bossHealth: coreReached(sim, rt) ? 0 : boss ? boss.hp / boss.max : 1,
    playerHealth: health.hp / health.max,
    bossShockwave: shockwave,
  });
  rt.attacked = false;
  rt.choice = null;
  rt.lastWords = null;

  if (sealed && f.core !== null && rt.boss) announceCollapse(sim, rt.boss);
  if (before === 'pivot' && f.phase === 'ensemble') wakeOperatives(rt);
  if (before === 'ensemble' && f.phase === 'sovereign') spawnSovereign(sim, rt);
  if (f.defeated && !wasDefeated) rt.scene = 'none';
  if (f.defeated && !wasDefeated && rt.boss) defeatSovereign(sim, rt.boss);
  // Its body is that of another boss, whose stock lines would talk over the story.
  sim.events = sim.events.filter((ev) => ev.type !== 'bark' || ev.speaker !== 'understudy');
  setSplatScale(sim.level, f.phase === 'ensemble' ? FINALE_ARENA.ensembleSplatScale : 1);
  for (const cue of cues) emit(sim, { type: 'finale', cue });
  if (f.beat) emit(sim, { type: 'finaleBeat', beat: f.beat });
  holdFinaleGate(sim, f.defeated, f.defeated && !wasDefeated);
  leaveFinale(sim);
}

function coreReached(sim: SimInternal, rt: FinaleRuntime): boolean {
  return rt.boss !== null && isBossAtCore(sim.world, rt.boss);
}

registerSectorStepHandler('sector5', (sim) => finaleStep(sim as SimInternal));
