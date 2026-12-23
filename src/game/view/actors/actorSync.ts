import type { Entity } from 'koota';
import { pulseHitSquash } from '../../../engine/gsapThree';
import type { SimEvent } from '../../../sim/events';
import type { WeaponClass } from '../../../sim/items';
import type { EnemyKind } from '../../../sim/level';
import type { Sim } from '../../../sim/sim';
import {
  AILMENT_DEFS,
  AILMENT_IDS,
  type AilmentsSnapshot,
  getAilmentState,
} from '../../../sim/systems/ailments';
import { getActiveChassisProfile } from '../../../sim/systems/chassisProfiles';
import {
  Corpse,
  Enemy,
  type EnemyAnim,
  Facing,
  Health,
  Inventory,
  IsPlayer,
  Player,
  type PlayerAnim,
  Position,
  PrevPosition,
  Velocity,
} from '../../../sim/traits';
import { ENEMY } from '../../../sim/tuning';
import type { ActorLookup, Fx } from '../fx';
import { eid, lerpAngle, storeOf } from '../fx/shared';
import { resolveTileset } from '../level/tilesets';
import type { FrameInfo, ViewContext } from '../types';
import type { ActorLifecycle } from './actorLifecycle';
import { type Actor, type ActorRoster, ENEMY_WEAPON_KEY, figureScale } from './actorState';
import type { SkinnedEnemy } from './anim-table';
import { animateDeath, animateEnemy, animatePlayer } from './animate';
import { bossSpecForTileset } from './bossModels';
import type { CloakView } from './cloak';
import { attachHeroMesh, syncHeroAilmentGlow } from './heroMesh';
import type { KitBody } from './kits';
import type { OrnamentLibrary } from './ornaments';
import type { PlayerGlowRig } from './playerGlow';
import { computePlayerGlowState, type PlayerGlowInput, type PlayerGlowPos } from './playerGlow';
import { CROWD, DISSOLVE_STEPS, ENEMY_MESH, figureSize, PLAYER_HEIGHT, VENDOR_NOTICE } from './tuning';

interface SyncDependencies {
  ctx: ViewContext;
  actors: Map<number, Actor>;
  roster: ActorRoster;
  lookup: ActorLookup;
  fx: Fx;
  cloaks: CloakView;
  ornaments: OrnamentLibrary;
  playerGlowRig: PlayerGlowRig;
  lifecycle: Pick<ActorLifecycle, 'release' | 'newActor' | 'setWeapon' | 'syncBossVisual'>;
}

export function createActorSync({
  ctx,
  actors,
  roster,
  lookup,
  fx,
  cloaks,
  ornaments,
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
  };
  const enemyAnimParams = {
    kind: 'standin' as SkinnedEnemy,
    state: 'idle' as EnemyAnim,
    steps: 0,
    awake: false,
    speed: 0,
    attack: 0,
    windup: 0,
    seed: 0,
    figureHeight: PLAYER_HEIGHT,
    time: 0,
    style: null as KitBody['style'],
  };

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
    const w = s.world;
    roster.frameNo++;
    const pos = storeOf(w, Position);
    const prev = storeOf(w, PrevPosition);
    const fac = storeOf(w, Facing);
    const en = storeOf(w, Enemy);
    const co = storeOf(w, Corpse);
    const pl = storeOf(w, Player);
    const hp = storeOf(w, Health);
    const vel = storeOf(w, Velocity);
    const alpha = frame.alpha;

    // Player.
    const players = w.query(IsPlayer, Position);
    lookup.player.ok = false;
    for (let k = 0; k < players.length; k++) {
      const ent = players[k] as unknown as number;
      const id = eid(ent);
      let a = actors.get(ent);
      if (!a) {
        a = newActor(ent, 'player', 'player', 'auditor', null, 1);
        a.heroVisual = attachHeroMesh(a.rig);
        actors.set(ent, a);
      }
      roster.playerActor = a;
      a.seen = roster.frameNo;
      const x1 = pos.x[id] ?? 0;
      const z1 = pos.z[id] ?? 0;
      a.x = (prev.x[id] ?? x1) + (x1 - (prev.x[id] ?? x1)) * alpha;
      a.z = (prev.z[id] ?? z1) + (z1 - (prev.z[id] ?? z1)) * alpha;
      const face = lerpAngle(fac.prev[id] ?? 0, fac.angle[id] ?? 0, alpha);
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = face;
      lookup.player.x = a.x;
      lookup.player.z = a.z;
      lookup.player.ok = true;
      const wc = (pl.weaponClass[id] ?? 'halberd') as WeaponClass;
      const equipped = w.get(Inventory)?.equipped;
      setWeapon(a, equipped ? (equipped.weapon?.weaponClass ?? '') : wc, 1);
      const vx = vel.x[id] ?? (x1 - (prev.x[id] ?? x1)) * 60;
      const vz = vel.z[id] ?? (z1 - (prev.z[id] ?? z1)) * 60;
      const state = (pl.state[id] ?? 'idle') as PlayerAnim;
      if (state === 'dodge' && Number.isNaN(a.dodgeAngle)) a.dodgeAngle = lastDodge.angle;
      if (state !== 'dodge') a.dodgeAngle = Number.NaN;
      playerAnimParams.state = state;
      playerAnimParams.steps = (pl.stateSteps[id] ?? 0) + alpha;
      playerAnimParams.weapon = equipped?.weapon?.weaponClass ?? wc;
      playerAnimParams.unarmed = !!equipped && !equipped.weapon;
      playerAnimParams.combo = pl.combo[id] ?? 0;
      playerAnimParams.attackSteps = pl.attackSteps[id] ?? 0;
      playerAnimParams.speed = pl.speed[id] ?? Math.hypot(vx, vz);
      playerAnimParams.facing = face;
      const moveAngle = Math.atan2(vx, vz);
      playerAnimParams.moveAngle = moveAngle;
      playerAnimParams.dodgeAngle = Number.isNaN(a.dodgeAngle) ? moveAngle : a.dodgeAngle;
      playerAnimParams.seed = a.seed;
      playerAnimParams.figureHeight = a.height;
      animatePlayer(a.rig, playerAnimParams);

      const hpMax = hp.max[id] ?? 0;
      const hpVal = hp.hp[id] ?? 0;
      const ailmentState = getAilmentState(s);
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
      playerGlowInput.staticDebt = pl.staticDebt[id] ?? 0;
      playerGlowInput.qualityTier = ctx.quality.tier;
      playerGlowInput.reducedMotion = ctx.reducedMotion;
      ctx.effectPreview?.tint(playerGlowInput);
      playerGlowPos.x = a.x;
      playerGlowPos.z = a.z;
      const glowState = computePlayerGlowState(playerGlowInput);
      playerGlowRig.light.visible = true;
      playerGlowRig.sync(playerGlowPos, glowState, a.heroVisual?.mesh ?? null);
      syncHeroAilmentGlow(a.heroVisual?.mesh, glowState);
      a.heroVisual?.loadout.sync(getActiveChassisProfile(s), equipped);
    }
    if (!lookup.player.ok) {
      playerGlowRig.light.visible = false;
    }

    // Skinned enemies (drones are instanced separately).
    const enemies = w.query(Enemy, Position);
    for (let k = 0; k < enemies.length; k++) {
      const ent = enemies[k] as unknown as number;
      const id = eid(ent);
      const kind = (en.kind[id] ?? 'standin') as EnemyKind;
      if (kind === 'drone') continue;
      const sk = kind as SkinnedEnemy;
      let a = actors.get(ent);
      if (!inRange(a, ent, pos.x[id] ?? 0, pos.z[id] ?? 0, frame)) continue;
      const elite = !!en.elite[id];
      if (!a) {
        a = newActor(ent, 'enemy', sk, ENEMY_MESH[sk], kind, figureSize(sk, elite));
        a.elite = elite;
        if (sk === 'understudy') {
          a.ornament = ornaments.bossCrown();
          a.rig.root.add(a.ornament);
        } else if (elite) {
          a.ornament = ornaments.eliteFiligree();
          a.rig.root.add(a.ornament);
        }
        actors.set(ent, a);
      }
      if (sk === 'understudy') {
        roster.activeBossSpec = bossSpecForTileset(resolveTileset(s.level).id);
        syncBossVisual(a, roster.activeBossSpec);
      }
      if (a.elite !== elite) {
        // Promoted on wake (Friction): grow and take the rim + calligraphic filigree.
        a.elite = elite;
        a.rig.root.scale.setScalar(figureScale(a.meshId, figureSize(sk, elite)));
        a.weaponKey = '';
        if (elite && !a.ornament && sk !== 'understudy') {
          a.ornament = ornaments.eliteFiligree();
          a.rig.root.add(a.ornament);
        }
      }
      if (a.ornament && sk !== 'understudy') {
        a.ornament.rotation.y = frame.time * 0.9 + a.seed * 6.28;
      }
      a.seen = roster.frameNo;
      a.corpse = false;
      a.deathFinished = false;
      a.deathTilt = 0;
      a.deathFlash = -1;
      a.rig.root.visible = true;
      if (a.ornament) {
        a.ornament.visible = true;
        a.ornament.scale.setScalar(1);
      }
      const x1 = pos.x[id] ?? 0;
      const z1 = pos.z[id] ?? 0;
      a.x = (prev.x[id] ?? x1) + (x1 - (prev.x[id] ?? x1)) * alpha;
      a.z = (prev.z[id] ?? z1) + (z1 - (prev.z[id] ?? z1)) * alpha;
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = lerpAngle(fac.prev[id] ?? 0, fac.angle[id] ?? 0, alpha);
      a.rig.mesh.userData.elite = elite ? 1 : 0;
      a.rig.mesh.userData.dissolve = cloaks.hidden(enemies[k] as Entity);
      if (!a.bossVisual) {
        setWeapon(a, a.kit ? '' : ENEMY_WEAPON_KEY[sk], sk === 'understudy' ? 1.7 : 1);
      }
      a.dist2 = (a.x - frame.focus.x) ** 2 + (a.z - frame.focus.z) ** 2;
      const state = (en.state[id] ?? 'idle') as EnemyAnim;
      if (state === 'windup' && (en.stateSteps[id] ?? 0) === 0) a.windup = 0;
      enemyAnimParams.kind = sk;
      enemyAnimParams.state = state;
      enemyAnimParams.steps = (en.stateSteps[id] ?? 0) + alpha;
      enemyAnimParams.awake = !!en.awake[id];
      enemyAnimParams.speed = en.speed[id] ?? 0;
      enemyAnimParams.attack = en.attack[id] ?? 0;
      enemyAnimParams.windup = a.windup;
      enemyAnimParams.seed = a.seed;
      enemyAnimParams.figureHeight = a.height;
      enemyAnimParams.time = frame.time;
      enemyAnimParams.style = a.kit?.style ?? null;
      const speedMul = animateEnemy(a.rig, enemyAnimParams, a.mem);
      a.rig.speedNow = speedMul;
      if (a.bossVisual) {
        const { motion, watch } = a.bossVisual;
        motion.follow(watch.read(w, enemies[k] as Entity, enemyAnimParams, frame.tick + alpha));
      }
    }

    // Corpses: same entity as the enemy was; play the death on the same figure, then dissolve.
    const corpses = w.query(Corpse, Position);
    for (let k = 0; k < corpses.length; k++) {
      const ent = corpses[k] as unknown as number;
      const id = eid(ent);
      const kind = (co.kind[id] ?? 'standin') as EnemyKind;
      if (kind === 'drone') continue;
      const sk = kind as SkinnedEnemy;
      let a = actors.get(ent);
      if (!inRange(a, ent, pos.x[id] ?? 0, pos.z[id] ?? 0, frame)) continue;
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
      const steps = co.steps[id] ?? 0;
      const elapsed = ENEMY.corpseSteps - steps + alpha;
      a.x = pos.x[id] ?? a.x;
      a.z = pos.z[id] ?? a.z;
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = fac.angle[id] ?? a.rig.root.rotation.y;
      a.dist2 = (a.x - frame.focus.x) ** 2 + (a.z - frame.focus.z) ** 2;
      animateDeath(a.rig, elapsed, a.seed, a.kit?.style);
      a.rig.speedNow = 1;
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
        a.weapon.removeFromParent();
        a.weapon = null;
      }
    }

    // Cast stays as long as the level does.
    for (const key of roster.castKeys) {
      const a = actors.get(key);
      if (!a?.cast) continue;
      a.seen = roster.frameNo;
      const c = a.cast;
      const t = frame.time + c.phase;
      const asideDur = c.aside ? a.rig.duration(c.aside) : 0;
      if (c.aside && t % c.period < asideDur) a.rig.play(c.aside, 0.25);
      else a.rig.play(c.loop, 0.25);
      // Vendors look at the player when near.
      if (c.station && lookup.player.ok) {
        const dx = lookup.player.x - a.x;
        const dz = lookup.player.z - a.z;
        const near = dx * dx + dz * dz < VENDOR_NOTICE * VENDOR_NOTICE;
        const target = near ? Math.atan2(dx, dz) : c.angle;
        a.rig.root.rotation.y = lerpAngle(a.rig.root.rotation.y, target, Math.min(1, frame.dt * 4));
      }
      a.dist2 = (a.x - frame.focus.x) ** 2 + (a.z - frame.focus.z) ** 2;
      a.rig.speedNow = 1;
    }

    // Remove visuals whose entities are gone.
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
          if (a.type === 'enemy' && !e.killed) {
            a.flinchT0 = frame.time;
            pulseHitSquash(a.rig.root, a.rig.root.scale.x, e.crit);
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
