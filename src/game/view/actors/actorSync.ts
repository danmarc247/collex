import { dropDrawn } from '../../../engine/forgetDrawn';
import type { ItemSlot, WeaponClass } from '../../../sim/items';
import type { EnemyKind } from '../../../sim/level';
import { observeWorld } from '../../../sim/observations';
import { AILMENT_DEFS, AILMENT_IDS, type AilmentsSnapshot, readInspector } from '../../../sim/systems';
import { ENEMY, staggerStepsOf } from '../../../sim/tuning';
import type { SimEvent } from '../../../sim/world/events';
import type { Sim } from '../../../sim/world/sim';
import type { EnemyAnim, PlayerAnim } from '../../../sim/world/traits';
import type { ActorLookup, Fx } from '../fx';
import { lerpAngle } from '../fx/shared';
import { resolveTileset } from '../level/tilesets';
import type { FrameInfo, ViewContext } from '../types';
import type { ActorLifecycle } from './actorLifecycle';
import { type Actor, type ActorRoster, ENEMY_WEAPON_KEY, figureScale } from './actorState';
import type { SkinnedEnemy } from './anim-table';
import { animateDeath, animateEnemy, animatePlayer } from './animate';
import { bossSpecForTileset } from './bossModels';
import type { CloakView } from './cloak';
import { nearBoss } from './crew';
import { type GaitTable, KIT_GAIT, LEAN_GAIT } from './gait';
import { HeroLean } from './heroLean';
import { attachHeroMesh, syncHeroAilmentGlow } from './heroMesh';
import { HeroMotion } from './heroMotion';
import { HeroTrail } from './heroMotion/trail';
import type { InspectorGear } from './inspectorGear';
import type { KitBody } from './kits';
import { isLean } from './kits/table';
import type { OrnamentLibrary } from './ornaments';
import {
  computePlayerGlowState,
  type PlayerGlowInput,
  type PlayerGlowPos,
  type PlayerGlowRig,
} from './playerGlow';
import { ReactionSync } from './reactions/sync';
import { casterStance, Turns } from './stance/droneStance';
import { flierOf } from './stance/fliers';
import { deathSigns, fallSteps, gazeAt, playerDistance } from './stance/signs';
import { tempoOf } from './stance/tempo';
import type { SupportGear } from './supportGear';
import { CROWD, DISSOLVE_STEPS, ENEMY_MESH, figureSize, PLAYER_HEIGHT } from './tuning';

interface SyncDependencies {
  /** Armour slots that show a model of their own instead of the standard piece. */
  readonly worn: ReadonlySet<ItemSlot>;
  ctx: ViewContext;
  actors: Map<number, Actor>;
  roster: ActorRoster;
  lookup: ActorLookup;
  fx: Fx;
  cloaks: CloakView;
  ornaments: OrnamentLibrary;
  supportGear: SupportGear;
  inspectorGear: InspectorGear;
  playerGlowRig: PlayerGlowRig;
  lifecycle: Pick<ActorLifecycle, 'release' | 'newActor' | 'setWeapon' | 'syncBossVisual'>;
}

/** A step of the player shorter than this (m) makes no sound. */
const HEARD = 0.25;

export function createActorSync({
  worn,
  ctx,
  actors,
  roster,
  lookup,
  fx,
  cloaks,
  ornaments,
  supportGear,
  inspectorGear,
  playerGlowRig,
  lifecycle: { release, newActor, setWeapon, syncBossVisual },
}: SyncDependencies) {
  const playerAilmentsSnapshot: AilmentsSnapshot = {
    burn: {
      active: false,
      buildup: 0,
      threshold: AILMENT_DEFS.burn.threshold,
      stacks: 0,
      remainingSteps: 0,
      immunitySteps: 0,
    },
    poison: {
      active: false,
      buildup: 0,
      threshold: AILMENT_DEFS.poison.threshold,
      stacks: 0,
      remainingSteps: 0,
      immunitySteps: 0,
    },
    shock: {
      active: false,
      buildup: 0,
      threshold: AILMENT_DEFS.shock.threshold,
      stacks: 0,
      remainingSteps: 0,
      immunitySteps: 0,
    },
  };
  const playerGlowInput: PlayerGlowInput = {
    ailments: playerAilmentsSnapshot,
    hpRatio: 1,
    time: 0,
    playerState: 'idle',
    staticDebt: 0,
    qualityTier: ctx.quality.tier,
    reducedMotion: ctx.reducedMotion,
  };
  const playerGlowPos: PlayerGlowPos = { x: 0, z: 0 };
  const lastDodge = { angle: Number.NaN, tick: -1 };
  const playerAnimParams = {
    state: 'idle' as PlayerAnim,
    steps: 0,
    weapon: 'halberd' as WeaponClass,
    unarmed: false,
    combo: 0,
    attackSteps: 0,
    speed: 0,
    facing: 0,
    moveAngle: 0,
    dodgeAngle: 0,
    seed: 0,
    figureHeight: PLAYER_HEIGHT,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
  };
  const turns = new Turns();
  const enemyAnimParams = {
    kind: 'standin' as SkinnedEnemy,
    state: 'idle' as EnemyAnim,
    steps: 0,
    awake: false,
    speed: 0,
    attack: 0,
    windup: 0,
    staggerSteps: 1,
    seed: 0,
    figureHeight: PLAYER_HEIGHT,
    time: 0,
    gait: LEAN_GAIT as GaitTable,
    style: null as KitBody['style'],
  };

  const reacts = new ReactionSync();
  const build2 = CROWD.buildDistance * CROWD.buildDistance;
  const release2 = CROWD.releaseDistance * CROWD.releaseDistance;

  /**
   * Actor lifetime by distance (hysteresis): no figure is built beyond buildDistance, and one
   * beyond releaseDistance goes back to the pool. Returns false when the entity has no figure.
   */
  function inRange(a: Actor | undefined, ent: number, x: number, z: number, frame: FrameInfo): boolean {
    const d2 = (x - frame.focus.x) ** 2 + (z - frame.focus.z) ** 2;
    if (!a) return d2 <= build2;
    if (d2 <= release2) return true;
    release(a);
    actors.delete(ent);
    return false;
  }

  function syncEntities(s: Sim, frame: FrameInfo): void {
    const snapshot = observeWorld(s);
    roster.frameNo++;
    reacts.frame(s, roster.frameNo, frame.dt);
    const alpha = frame.alpha;

    // Player.
    const players = snapshot.players;
    lookup.player.ok = false;
    for (let k = 0; k < players.length; k++) {
      const row = players[k];
      if (!row) continue;
      const ent = row.id;
      let a = actors.get(ent);
      if (!a) {
        a = newActor(ent, 'player', 'player', 'auditor', null, 1);
        a.heroVisual = attachHeroMesh(a.rig);
        a.heroLean = new HeroLean();
        a.heroMotion = new HeroMotion(a.heroVisual.skeleton, () => ctx.reducedMotion);
        a.heroMotion.trail = new HeroTrail(a.heroVisual.mesh.geometry, a.heroVisual.skeleton);
        a.heroMotion.feet.onLand = (foot, x, z, far) => {
          if (far <= HEARD) return;
          ctx.footfalls?.push({ foot, x, z });
          fx.footDown(s, x, z);
        };
        a.heroVisual.skeleton.motion = a.heroMotion.write;
        actors.set(ent, a);
      }
      roster.playerActor = a;
      a.seen = roster.frameNo;
      const x1 = row.position.x ?? 0;
      const z1 = row.position.z ?? 0;
      a.x = (row.previous.x ?? x1) + (x1 - (row.previous.x ?? x1)) * alpha;
      a.z = (row.previous.z ?? z1) + (z1 - (row.previous.z ?? z1)) * alpha;
      const face = lerpAngle(row.facing?.prev ?? 0, row.facing?.angle ?? 0, alpha);
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = face;
      a.rig.root.visible = !frame.closeUp;
      lookup.player.x = a.x;
      lookup.player.z = a.z;
      lookup.player.ok = true;
      const wc = (row.player.weaponClass ?? 'halberd') as WeaponClass;
      const equipped = snapshot.inventory?.equipped;
      reacts.weapon = equipped?.weapon?.weaponClass;
      setWeapon(a, equipped ? (equipped.weapon?.weaponClass ?? '') : wc, 1);
      // Follow the displacement that survived collision resolution, including wall slides.
      const vx = row.previous.x == null ? (row.velocity?.x ?? 0) : (x1 - row.previous.x) * 60;
      const vz = row.previous.z == null ? (row.velocity?.z ?? 0) : (z1 - row.previous.z) * 60;
      const state = (row.player.state ?? 'idle') as PlayerAnim;
      if (state === 'dodge' && Number.isNaN(a.dodgeAngle)) a.dodgeAngle = lastDodge.angle;
      if (state !== 'dodge') a.dodgeAngle = Number.NaN;
      playerAnimParams.state = state;
      playerAnimParams.steps = (row.player.stateSteps ?? 0) + alpha;
      playerAnimParams.weapon = equipped?.weapon?.weaponClass ?? wc;
      playerAnimParams.unarmed = !!equipped && !equipped.weapon;
      playerAnimParams.combo = row.player.combo ?? 0;
      playerAnimParams.attackSteps = row.player.attackSteps ?? 0;
      playerAnimParams.speed = row.player.speed ?? Math.hypot(vx, vz);
      playerAnimParams.facing = face;
      const moveAngle = Math.atan2(vx, vz);
      playerAnimParams.moveAngle = moveAngle;
      playerAnimParams.dodgeAngle = Number.isNaN(a.dodgeAngle) ? moveAngle : a.dodgeAngle;
      playerAnimParams.seed = a.seed;
      playerAnimParams.figureHeight = a.height;
      playerAnimParams.x = a.x;
      playerAnimParams.z = a.z;
      playerAnimParams.vx = vx;
      playerAnimParams.vz = vz;
      animatePlayer(a.rig, playerAnimParams);
      a.heroMotion?.read(playerAnimParams);
      if (ctx.reducedMotion) a.heroLean?.rest();
      else a.heroLean?.follow(vx, vz, face, frame.dt, state === 'dodge' || state === 'dead');

      const hpMax = row.health?.max ?? 0;
      const hpVal = row.health?.hp ?? 0;
      const ailmentState = snapshot.ailments;
      for (let i = 0; i < AILMENT_IDS.length; i++) {
        const aid = AILMENT_IDS[i] as (typeof AILMENT_IDS)[number];
        const src = ailmentState?.[aid];
        const dst = playerAilmentsSnapshot[aid];
        dst.active = Boolean(src?.active);
        dst.buildup = src?.buildup ?? 0;
        dst.stacks = src?.stacks ?? 0;
        dst.remainingSteps = src?.remainingSteps ?? 0;
        dst.immunitySteps = src?.immunitySteps ?? 0;
      }
      playerGlowInput.hpRatio = hpMax > 0 ? hpVal / hpMax : 1;
      playerGlowInput.time = frame.time;
      playerGlowInput.playerState = state;
      playerGlowInput.staticDebt = row.player.staticDebt ?? 0;
      playerGlowInput.qualityTier = ctx.quality.tier;
      playerGlowInput.reducedMotion = ctx.reducedMotion;
      playerGlowInput.reduceFlashing = ctx.reduceFlashing;
      ctx.effectPreview?.tint(playerGlowInput);
      playerGlowPos.x = a.x;
      playerGlowPos.z = a.z;
      const glowState = computePlayerGlowState(playerGlowInput);
      playerGlowRig.sync(playerGlowPos, glowState, a.heroVisual?.mesh ?? null);
      syncHeroAilmentGlow(a.heroVisual?.mesh, glowState);
      a.heroVisual?.loadout.sync(snapshot.chassis, equipped, worn);
    }
    if (!lookup.player.ok) {
      playerGlowRig.light.intensity = 0;
    }

    const rival = readInspector(s)?.id;
    const enemies = snapshot.enemies;
    for (let k = 0; k < enemies.length; k++) {
      const row = enemies[k];
      if (!row) continue;
      const ent = row.id;
      const kind = (row.enemy.kind ?? 'standin') as EnemyKind;
      if (kind === 'drone') continue;
      const sk = kind as SkinnedEnemy;
      let a = actors.get(ent);
      if (!inRange(a, ent, row.position.x ?? 0, row.position.z ?? 0, frame)) continue;
      const elite = !!row.enemy.elite;
      if (!a) {
        a = newActor(ent, 'enemy', sk, ENEMY_MESH[sk], kind, figureSize(sk, elite) * row.size);
        a.elite = elite;
        a.size = row.size;
        reacts.arrived(a, !!row.enemy.awake, row.position.x ?? 0, row.position.z ?? 0, frame.focus);
        if (sk === 'understudy') {
          a.ornament = ornaments.leader();
          a.rig.root.add(a.ornament);
        } else if (elite) {
          a.ornament = ornaments.elite();
          a.rig.root.add(a.ornament);
        }
        actors.set(ent, a);
      }
      if (sk === 'understudy') {
        roster.activeBossSpec = bossSpecForTileset(resolveTileset(s.level).id);
        syncBossVisual(a, roster.activeBossSpec);
      }
      if (a.elite !== elite) {
        // Promoted on wake (Friction): grow and take the mark of an elite.
        a.elite = elite;
        a.rig.root.scale.setScalar(figureScale(a.meshId, figureSize(sk, elite) * a.size));
        a.weaponKey = '';
        if (elite && !a.ornament && sk !== 'understudy') {
          a.ornament = ornaments.elite();
          a.rig.root.add(a.ornament);
        }
      }
      if (row.support) supportGear.sync(a, row.support);
      else if (ent === rival) inspectorGear.sync(a);
      a.seen = roster.frameNo;
      a.corpse = false;
      a.ailments = row.ailments;
      a.deathFinished = false;
      a.deathTilt = 0;
      a.deathFlash = -1;
      a.rig.root.visible = true;
      if (a.ornament) {
        a.ornament.visible = true;
        if (!row.support && ent !== rival) ornaments.sway(a, frame.time, !!ctx.reducedMotion);
      }
      const x1 = row.position.x ?? 0;
      const z1 = row.position.z ?? 0;
      a.x = (row.previous.x ?? x1) + (x1 - (row.previous.x ?? x1)) * alpha;
      a.z = (row.previous.z ?? z1) + (z1 - (row.previous.z ?? z1)) * alpha;
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = lerpAngle(row.facing?.prev ?? 0, row.facing?.angle ?? 0, alpha);
      a.rig.mesh.userData.elite = elite ? 1 : 0;
      a.rig.mesh.userData.dissolve = cloaks.hidden(ent);
      if (!a.bossVisual) {
        setWeapon(a, a.kit ? '' : ENEMY_WEAPON_KEY[sk], sk === 'understudy' ? 1.7 : 1);
      }
      a.dist2 = (a.x - frame.focus.x) ** 2 + (a.z - frame.focus.z) ** 2;
      const state = (row.enemy.state ?? 'idle') as EnemyAnim;
      if (state === 'windup' && (row.enemy.stateSteps ?? 0) === 0) a.windup = 0;
      enemyAnimParams.kind = sk;
      enemyAnimParams.state = state;
      enemyAnimParams.steps = (row.enemy.stateSteps ?? 0) + alpha;
      enemyAnimParams.awake = !!row.enemy.awake;
      enemyAnimParams.speed = row.enemy.speed ?? 0;
      enemyAnimParams.attack = row.enemy.attack ?? 0;
      enemyAnimParams.windup = a.windup;
      enemyAnimParams.staggerSteps = staggerStepsOf(sk, elite);
      enemyAnimParams.seed = a.seed;
      enemyAnimParams.figureHeight = a.height;
      enemyAnimParams.time = frame.time;
      enemyAnimParams.style = a.kit?.style ?? null;
      enemyAnimParams.gait = a.kit?.style?.gait ?? (isLean(a.kit?.kit ?? null) ? LEAN_GAIT : KIT_GAIT);
      // It gets up by its entrance (reactions/), not by a leap of its clip.
      if (a.stance && a.reactions && enemyAnimParams.awake) a.mem.wasAsleep = false;
      const speedMul = animateEnemy(a.rig, enemyAnimParams, a.mem);
      a.rig.speedNow = speedMul;
      if (a.tilt && a.kit) {
        const goes = Math.min(1, enemyAnimParams.speed / 3);
        casterStance(
          a.tilt,
          state,
          enemyAnimParams.steps,
          tempoOf(a.kit.kit),
          turns.turn(ent, state),
          flierOf(a.kit.kit),
          frame.time,
          a.seed,
          !!ctx.reducedMotion,
          goes,
        );
        a.kit.open = a.tilt.open ?? 0;
      }
      if (a.stance) {
        const yaw = a.rig.root.rotation.y;
        const vx = row.velocity?.x ?? 0;
        const vz = row.velocity?.z ?? 0;
        a.stance.unit = figureScale(a.meshId, figureSize(sk, elite) * a.size);
        if (sk === 'standin') a.stance.playerDistance = playerDistance(lookup.player, a.x, a.z);
        a.stance.heading = vx || vz ? Math.atan2(vx, vz) - yaw : 0;
        if (state === 'stagger' && a.reactions?.reacting) enemyAnimParams.state = 'chase';
        a.stance.follow(enemyAnimParams, yaw, gazeAt(lookup.player, a.x, a.z, yaw));
        enemyAnimParams.state = state;
      }
      reacts.alive(a, state, !!row.enemy.awake, row.health?.max ?? 0);
      if (a.bossVisual) {
        const { motion, watch } = a.bossVisual;
        motion.follow(watch.read(row, enemyAnimParams, frame.tick + alpha));
        const posing = frame.posing?.id === ent ? frame.posing : null;
        motion.pose(posing);
        if (posing) {
          const { rotation } = a.rig.root;
          rotation.y = lerpAngle(rotation.y, posing.facing, posing.weight);
        }
      }
    }

    // Corpses: same entity as the enemy was; play the death on the same figure, then dissolve.
    const corpses = snapshot.corpses;
    for (let k = 0; k < corpses.length; k++) {
      const row = corpses[k];
      if (!row) continue;
      const ent = row.id;
      const kind = (row.corpse.kind ?? 'standin') as EnemyKind;
      if (kind === 'drone') continue;
      const sk = kind as SkinnedEnemy;
      let a = actors.get(ent);
      if (!inRange(a, ent, row.position.x ?? 0, row.position.z ?? 0, frame)) continue;
      if (!a) {
        a = newActor(ent, 'enemy', sk, ENEMY_MESH[sk], kind, figureSize(sk, false));
        actors.set(ent, a);
      }
      if (sk === 'understudy') {
        roster.activeBossSpec = bossSpecForTileset(resolveTileset(s.level).id);
        syncBossVisual(a, roster.activeBossSpec);
      }
      a.seen = roster.frameNo;
      a.corpse = true;
      a.ailments = 0;
      const steps = row.corpse.steps ?? 0;
      const elapsed = ENEMY.corpseSteps - steps + alpha;
      a.x = row.position.x ?? a.x;
      a.z = row.position.z ?? a.z;
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = row.facing?.angle ?? a.rig.root.rotation.y;
      a.dist2 = (a.x - frame.focus.x) ** 2 + (a.z - frame.focus.z) ** 2;
      animateDeath(a.rig, a.stance ? fallSteps(elapsed) : elapsed, a.seed, a.kit?.style);
      if (a.tilt) casterStance(a.tilt, 'dead', 0);
      a.stance?.follow(deathSigns(elapsed), a.rig.root.rotation.y, 0);
      a.rig.speedNow = reacts.dead(a, elapsed) ? 0 : 1;
      a.bossVisual?.motion.fall(elapsed);
      if (a.deathFinished) {
        a.rig.mesh.userData.dissolve = 1;
        a.rig.mesh.userData.elite = 0;
        a.deathFlash = 0;
        if (a.bossVisual || a.sciFiChassis) a.rig.root.visible = false;
      } else {
        a.rig.mesh.userData.dissolve =
          steps < DISSOLVE_STEPS ? Math.min(1, 1 - (steps - alpha) / DISSOLVE_STEPS) : 0;
        a.rig.mesh.userData.elite = a.elite && fx.getDeathFrame(ent) ? 1 : 0;
      }
      if (a.weapon && elapsed > 30) {
        dropDrawn(a.weapon);
        a.weapon = null;
      }
    }

    for (const key of roster.castKeys) {
      const a = actors.get(key);
      if (!a?.cast) continue;
      if (a.cast.visitor && enemies.some((e) => nearBoss(a, e))) continue;
      a.seen = roster.frameNo;
      const { loop, aside, period, phase } = a.cast;
      const busy = aside !== '' && (frame.time + phase) % period < a.rig.duration(aside);
      a.rig.play(busy ? aside : loop, 0.25);
      a.dist2 = (a.x - frame.focus.x) ** 2 + (a.z - frame.focus.z) ** 2;
      a.rig.speedNow = 1;
    }

    for (const [key, a] of actors) {
      if (a.seen !== roster.frameNo) {
        release(a);
        actors.delete(key);
      }
    }
  }

  function onEvents(events: readonly SimEvent[], frame: FrameInfo): void {
    for (const e of events) {
      if (e.type === 'hit') {
        const a = actors.get(e.target);
        if (a) {
          a.flashT0 = frame.time;
          reacts.hit(a, e);
          if (a.type === 'enemy' && !e.killed) {
            a.flinchT0 = frame.time;
            const hit = a.rig.root.userData;
            hit.flinchCrit = e.crit;
            hit.dirX = e.dirX ?? 0;
            hit.dirZ = e.dirZ ?? 0;
          }
        }
      } else if (e.type === 'death') {
        const a = actors.get(e.entity);
        if (a) {
          a.corpse = true;
          if (e.elite) a.elite = true;
        }
      } else if (e.type === 'telegraph') {
        const a = actors.get(e.entity);
        if (a) a.windup = e.steps;
      } else if (e.type === 'dodge') {
        lastDodge.angle = e.angle;
        lastDodge.tick = frame.tick;
        if (roster.playerActor) roster.playerActor.dodgeAngle = e.angle;
      }
    }
  }

  return { syncEntities, onEvents };
}
