/**
 * Runs the finale inside the live simulation (OpenSpec change act4-finale): builds the arena, places the
 * twelve operatives and the Pale Sovereign, feeds `stepFinale` and publishes its cues as events.
 *
 * The Sovereign uses the boss body and melee of the `understudy`. Its shockwave and laser are added here
 * and shown through the boss telegraphs the view already draws. While its core is open nobody attacks:
 * the player may answer by standing still.
 */
import type { Entity } from 'koota';
import type { Actions } from '../actions';
import type { BossAttackInstance } from '../ai/bossChoreography';
import { getSectorModule, getZoneModule, registerSectorStepHandler } from '../content/registry';
import {
  ACT5_FINALE_ATTACK_SPECS,
  ACT5_FINALE_BOSS_SPEC,
  type Act5FinaleBossPhase,
  type Act5ResonanceShockwaveRing,
  type Act5SweepingLaserState,
  createAct5ResonanceShockwave,
  createAct5SweepingLaser,
  resolveAct5FinaleBossPhase,
  stepAct5ResonanceShockwave,
  stepAct5SweepingLaser,
} from '../enemies/act5CollapseRoster';
import type { Level } from '../level';
import { FINALE_CHAIR, finaleOperativeStations } from '../level/wetRoomFinale';
import type { Sim } from '../sim';
import { Body, Clock, Corpse, Enemy, Health, Player, Position, Run } from '../traits';
import { clearLiveBossState, type LiveBossChoreographyState, registerLiveBoss } from './bossChoreography';
import { enemyDamage, hurtPlayer, killEnemy, spawnEnemy } from './combat';
import {
  createFinale,
  type FinaleInput,
  type FinaleState,
  finaleAllowsAttack,
  finaleStart,
  stepFinale,
} from './finale';
import { holdBossAtCore, isBossAtCore, releaseBossFromCore, setSplatScale } from './finaleHold';
import { enterLevel, getCampaignZoneEffectiveLevel, recordFinaleBossDefeated } from './flowState';
import { emit, must, run, type SimInternal } from './internal';

const ZONE_ID = 'wet_room_finale';
const ZONE_LEVEL = 30;
const OPERATIVE_PACK = 9001;
const BOSS_PACK = 9999;
const BOSS_DISTANCE = 4;
/** Longer than any visit: the fallen keep lying in the water. */
const LIE_FLAT_STEPS = 0x3fffffff;
const REFUSAL_FRICTION = 15;
const ENSEMBLE_SPLAT_SCALE = 1.5;
/** Steps of calm between two special attacks. */
const SPECIAL_REST_STEPS = 90;

export type FinaleSay = 'address_done' | 'raise' | 'refuse' | 'quiet' | 'courtesy' | 'audit';

interface SpecialAttack {
  readonly kind: 'ring' | 'laser';
  /** Steps of warning left; 0 while it runs. */
  windup: number;
  ring: Act5ResonanceShockwaveRing | null;
  laser: Act5SweepingLaserState | null;
  /** One attack hits once. */
  struck: boolean;
}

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
  special: SpecialAttack | null;
  rest: number;
  /** Special attacks so far: every second one in the folded room is a laser. */
  specials: number;
  bossPhase: Act5FinaleBossPhase;
  telegraphIndex: number;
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
  const zone = getZoneModule(ZONE_ID);
  if (!zone?.buildLevel) throw new Error(`Zone module '${ZONE_ID}' does not implement buildLevel().`);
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
    special: null,
    rest: SPECIAL_REST_STEPS,
    specials: 0,
    bossPhase: 0,
    telegraphIndex: 0,
  };
  runtimes.set(s.world, rt);
  if (rt.finale.phase === 'sovereign') spawnSovereign(s, rt);
  else spawnOperatives(s, rt);
  if (rt.finale.phase === 'ensemble') wakeOperatives(rt);
}

function spawnOperatives(sim: SimInternal, rt: FinaleRuntime): void {
  const level = getCampaignZoneEffectiveLevel(sim, ZONE_LEVEL);
  rt.operatives = finaleOperativeStations().map((at) =>
    spawnEnemy(sim, at.kind, at.x, at.z, {
      pack: OPERATIVE_PACK,
      elite: false,
      level,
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
  const boss = spawnEnemy(sim, 'understudy', FINALE_CHAIR.x, FINALE_CHAIR.z - BOSS_DISTANCE, {
    pack: BOSS_PACK,
    elite: false,
    level: getCampaignZoneEffectiveLevel(sim, ZONE_LEVEL),
    awake: true,
    angle: 0,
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
    if (corpse && corpse.steps < LIE_FLAT_STEPS / 2) e.set(Corpse, { ...corpse, steps: LIE_FLAT_STEPS });
  }
  return down;
}

function publish(
  rt: FinaleRuntime,
  live: LiveBossChoreographyState,
  attack: Pick<BossAttackInstance, 'pattern' | 'shape' | 'originX' | 'originZ' | 'angle' | 'rangeMeters'> &
    Partial<BossAttackInstance>,
  progress: number,
): void {
  live.activeAttackTelegraph = {
    kind: 'boss_attack',
    entity: live.entity as number,
    zoneId: live.zoneId,
    phase: live.phase,
    progress,
    active: true,
    attack: {
      attackIndex: ++rt.telegraphIndex,
      phase: live.phase,
      callout: '',
      targetX: attack.originX,
      targetZ: attack.originZ,
      windupTicks: 0,
      activeTicks: 0,
      recoveryTicks: 0,
      arcRad: Math.PI * 2,
      innerRadiusMeters: 0,
      widthMeters: 1,
      subCount: 1,
      damageMultiplier: 1,
      knockbackMeters: 0,
      segments: [],
      ...attack,
    },
  };
}

const RING = ACT5_FINALE_ATTACK_SPECS.resonance_shockwave_ring;
const LASER = ACT5_FINALE_ATTACK_SPECS.dimensional_fold_laser_sweep;

/** Shockwave and laser of the Pale Sovereign. Returns true in the step a shockwave leaves it. */
function stepSpecials(sim: SimInternal, rt: FinaleRuntime, boss: Entity): boolean {
  const live = registerLiveBoss(sim, boss);
  const h = must(boss.get(Health));
  const at = must(boss.get(Position));
  const phase = resolveAct5FinaleBossPhase(h.hp, h.max);
  const spec = ACT5_FINALE_BOSS_SPEC.phases[phase];
  if (phase > rt.bossPhase) {
    rt.bossPhase = phase;
    rt.special = null;
    rt.rest = spec.invulnerabilityStepsOnEntry;
    live.invulnTicks = spec.invulnerabilityStepsOnEntry;
  } else if (live.invulnTicks > 0) live.invulnTicks--;
  live.activeAttackTelegraph = null;
  if (phase === 0) return false;

  if (!rt.special) {
    if (rt.rest-- > 0) return false;
    const kind = phase === 2 && rt.specials % 2 === 0 ? 'laser' : 'ring';
    rt.specials++;
    const windup = Math.round((kind === 'laser' ? LASER : RING).windupSteps * spec.cadenceMultiplier);
    rt.special = { kind, windup, ring: null, laser: null, struck: false };
  }

  const special = rt.special;
  const pe = sim.player;
  if (!pe) return false;
  const pos = must(pe.get(Position));
  const P = must(pe.get(Player));
  const player = { x: pos.x, y: pos.z, radius: must(pe.get(Body)).radius, jumping: P.state === 'dodge' };
  const damage =
    enemyDamage('understudy', must(boss.get(Enemy)).level, false) *
    spec.damageMultiplier *
    (special.kind === 'laser' ? LASER : RING).damageMult;
  let released = false;
  let hit = false;

  if (special.kind === 'ring') {
    if (!special.ring) {
      const total = Math.round(RING.windupSteps * spec.cadenceMultiplier);
      publish(
        rt,
        live,
        {
          pattern: 'halo_charge',
          shape: 'halo_ring',
          originX: at.x,
          originZ: at.z,
          angle: 0,
          rangeMeters: 2.4,
        },
        1 - special.windup / total,
      );
      if (special.windup-- > 0) return false;
      special.ring = createAct5ResonanceShockwave(at.x, at.z, phase);
      released = true;
      emit(sim, {
        type: 'boss',
        action: 'attack',
        kind: 'pale_sovereign',
        phase: live.phase,
        x: at.x,
        z: at.z,
      });
    }
    const res = stepAct5ResonanceShockwave(special.ring, player);
    special.ring = res.ring;
    hit = res.hitPlayer;
    if (!res.ring.active) rt.special = null;
    else {
      const half = res.ring.thicknessMeters / 2;
      publish(
        rt,
        live,
        {
          pattern: 'halo_charge',
          shape: 'halo_ring',
          originX: res.ring.originX,
          originZ: res.ring.originY,
          angle: 0,
          rangeMeters: res.ring.currentRadiusMeters + half,
          innerRadiusMeters: Math.max(0, res.ring.currentRadiusMeters - half),
          subCount: 2,
        },
        1,
      );
    }
  } else {
    if (!special.laser) {
      // It starts beside the player and sweeps toward them, so there is time to see it come.
      const toPlayer = Math.atan2(pos.z - at.z, pos.x - at.x);
      special.laser = createAct5SweepingLaser(at.x, at.z, toPlayer - LASER.arcRad / 2, phase);
    }
    const beam = (laser: Act5SweepingLaserState, progress: number) => {
      const dx = Math.cos(laser.angleRad);
      const dz = Math.sin(laser.angleRad);
      // Two opposite beams are one line through the Sovereign.
      publish(
        rt,
        live,
        {
          pattern: 'piercing_lance',
          shape: 'beam',
          originX: laser.originX - dx * laser.rangeMeters,
          originZ: laser.originY - dz * laser.rangeMeters,
          angle: Math.atan2(dx, dz),
          rangeMeters: laser.rangeMeters * 2,
          widthMeters: laser.beamWidthMeters,
        },
        progress,
      );
    };
    if (special.windup > 0) {
      const total = Math.round(LASER.windupSteps * spec.cadenceMultiplier);
      special.windup--;
      beam(special.laser, 1 - special.windup / total);
      return false;
    }
    const res = stepAct5SweepingLaser(special.laser, player);
    special.laser = res.laser;
    hit = res.hitPlayer;
    if (res.laser.remainingSteps <= 0) rt.special = null;
    else beam(res.laser, 1);
  }

  if (hit && !special.struck) {
    const knockback = (special.kind === 'laser' ? LASER : RING).knockbackMeters;
    if (hurtPlayer(sim, Math.round(damage), at.x, at.z, knockback, boss)) special.struck = true;
  }
  if (!rt.special) rt.rest = Math.round(SPECIAL_REST_STEPS * spec.cadenceMultiplier);
  return released;
}

/** The Pale Sovereign falls: rewards, the record of the kill and the last step of the fight. */
function defeatSovereign(sim: SimInternal, boss: Entity): void {
  releaseBossFromCore(sim.world, boss);
  clearLiveBossState(sim.world, boss);
  if (alive(sim, boss)) killEnemy(sim, boss, false);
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
      shockwave = stepSpecials(sim, rt, rt.boss);
    } else {
      rt.special = null;
      registerLiveBoss(sim, rt.boss).activeAttackTelegraph = null;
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
    refusalAllowed: r.friction >= REFUSAL_FRICTION,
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
  if (f.defeated && !wasDefeated && rt.boss) defeatSovereign(sim, rt.boss);
  setSplatScale(sim.level, f.phase === 'ensemble' ? ENSEMBLE_SPLAT_SCALE : 1);
  for (const cue of cues) emit(sim, { type: 'finale', cue });
}

function coreReached(sim: SimInternal, rt: FinaleRuntime): boolean {
  return rt.boss !== null && isBossAtCore(sim.world, rt.boss);
}

registerSectorStepHandler('sector5', (sim) => finaleStep(sim as SimInternal));
