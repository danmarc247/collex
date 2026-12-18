/**
 * Actors view: draws everything that moves. The player, skinned enemies, drones, hub vendors and
 * extras, the player's weapon, dodge afterimages, and (through ../fx) projectiles, loot with beams,
 * telegraphs, swing trails, particles, shock rings and light flashes. It also produces the
 * screen-space float and loot labels for the HUD.
 *
 * Reads the ECS (koota stores of src/sim/traits.ts) and events; never writes to the world.
 * Survives level changes: on a `level` event (or a new sim.level) it drops all entity visuals into
 * the rig pools and rebuilds from the world.
 *
 * Budget: only what the camera can see is drawn (frustum and distance from the focus, with
 * hysteresis). Of the visible figures the nearest few get the full mesh, the next ones the
 * decimated mesh (same skeleton), the rest an instanced impostor; a figure without a rig runs
 * no mixer. Enemy weapons and all costume gear are baked into the role mesh (one draw call per
 * figure). Real shadows only for the nearest few; every figure gets a contact blob.
 *
 * Update order inside update(): events -> entity sync (data only) -> visibility and detail ->
 * rigs, animation state machines, mixers, materials, motion -> ground marks -> fx -> labels.
 */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { loadCharacter } from '../../../engine/assets/loader';
import type { CharacterId } from '../../../engine/assets/manifest';
import type { SimEvent } from '../../../sim/events';
import type { WeaponClass } from '../../../sim/items/types';
import type { EnemyKind } from '../../../sim/level/schema';
import type { Sim } from '../../../sim/sim';
import {
  Corpse,
  Drop,
  Enemy,
  type EnemyAnim,
  Facing,
  IsPlayer,
  Player,
  type PlayerAnim,
  Position,
  PrevPosition,
  Velocity,
} from '../../../sim/traits';
import { ENEMY } from '../../../sim/tuning';
import type { FeedbackOptions } from '../../feedback';
import type { FloatText, LootLabel } from '../../hud/state';
import { type ActorLookup, Fx } from '../fx';
import { CameraBasis, eid, hash01, lerpAngle, storeOf, viewTime } from '../fx/shared';
import type { FrameInfo, View, ViewContext } from '../types';
import { Afterimages } from './afterimage';
import type { SkinnedEnemy } from './anim-table';
import {
  animateDeath,
  animateEnemy,
  animatePlayer,
  asleepClipFor,
  type EnemyAnimInput,
  type EnemyAnimMemory,
  type PlayerAnimInput,
} from './animate';
import { type CastMember, castFor } from './cast';
import { CharacterRig, RigPool } from './character';
import { Drones } from './drones';
import { GEAR } from './gear';
import { GroundMarks } from './ground';
import { Impostors } from './impostors';
import { Labels } from './labels';
import { createPropMaterial } from './prop-geo';
import { createActorMaterial, createGhostMaterial, initActorUserData } from './rematerial';
import { type MergedCharacter, mergeCharacter } from './rig';
import type { Role } from './roles';
import { UNNAMED_ITEM } from './strings';
import {
  AFTERIMAGE,
  CROWD,
  DETAIL,
  DISSOLVE_STEPS,
  ELITE_SCALE,
  ENEMY_SIZE,
  FLASH_TIME,
  FLINCH,
  GROUND,
  MOTION,
  PLAYER_HEIGHT,
  STAND_IN_DISSOLVE,
  VENDOR_NOTICE,
  VIEW_CULL,
} from './tuning';
import { ENEMY_WEAPONS, WeaponLibrary } from './weapons';

export interface ActorsView extends View {
  readonly group: THREE.Group;
  ready: Promise<void>;
  /** Screen-space labels for the HUD, recomputed in update(): floating numbers and loot labels. */
  floats(): FloatText[];
  loot(): LootLabel[];
  /** Options for feedbackFor() (elite lookup). */
  readonly feedbackOptions: FeedbackOptions;
  /** Counters for tests and the debug overlay. */
  debug(): ActorsDebug;
}

export interface ActorsDebug {
  actors: number;
  enemies: number;
  corpses: number;
  vendors: number;
  drones: number;
  drops: number;
  beams: number;
  telegraphs: number;
  trails: number;
  particles: number;
  projectiles: number;
  rigsCreated: number;
  afterimages: number;
  /** Figures drawn this frame by detail: full mesh, decimated mesh, instanced impostor. */
  full: number;
  lod: number;
  impostors: number;
  /** Skinned figures casting real shadows this frame. */
  shadowCasters: number;
  /** Clip in front for the player, '' when none. */
  playerClip: string;
  playerWeapon: string;
  /** Source sub-meshes per role, merged triangles and decimated triangles, from load. */
  merged: Record<string, { sourceMeshes: number; triangles: number; lodTriangles: number }>;
}

type ActorType = 'player' | 'enemy' | 'cast';

/** Detail a figure is drawn at this frame. */
const D = { hidden: 0, impostor: 1, lod: 2, full: 3 } as const;

interface Actor {
  ent: number;
  type: ActorType;
  role: Role;
  rig: CharacterRig | null;
  kind: EnemyKind | null;
  elite: boolean;
  /** A Second Take stand-in: drawn half dissolved, never with the elite rim. */
  standIn: boolean;
  /** Figure height in metres and size factor relative to the player. */
  height: number;
  sizeMul: number;
  seed: number;
  weaponKey: string;
  weapon: THREE.Mesh | null;
  flashT0: number;
  flinchT0: number;
  mem: EnemyAnimMemory;
  windup: number;
  dodgeAngle: number;
  corpse: boolean;
  seen: number;
  dist2: number;
  x: number;
  z: number;
  /** Simulated facing, drawn facing (smoothed), and the drawn facing a frame ago. */
  yaw: number;
  drawYaw: number;
  /** Ground speed (m/s) for the lean. */
  speed: number;
  leanX: number;
  leanZ: number;
  shown: boolean;
  detail: number;
  cast: CastMember | null;
  frameSkip: number;
  /** Which state machine drives the rig this frame. */
  drive: 'player' | 'enemy' | 'corpse' | 'cast';
  pin: PlayerAnimInput;
  ein: EnemyAnimInput;
  corpseElapsed: number;
  dissolve: number;
}

/** Source mesh of each costume role; the understudy wears the enforcer's figure. */
const ROLE_MESH: Record<Role, CharacterId> = {
  player: 'auditor',
  standin: 'standin',
  runner: 'runner',
  enforcer: 'enforcer',
  heretic: 'heretic',
  understudy: 'enforcer',
  merchant: 'merchant',
  gaffer: 'gaffer',
  supervisor: 'supervisor',
  actor: 'actor',
};
const ROLES = Object.keys(ROLE_MESH) as Role[];

function newPlayerInput(): PlayerAnimInput {
  return {
    state: 'idle',
    steps: 0,
    weapon: 'halberd',
    combo: 0,
    attackSteps: 0,
    speed: 0,
    facing: 0,
    moveAngle: 0,
    dodgeAngle: Number.NaN,
    seed: 0,
    figureHeight: PLAYER_HEIGHT,
  };
}

function newEnemyInput(): EnemyAnimInput {
  return {
    kind: 'standin',
    state: 'idle',
    steps: 0,
    awake: false,
    speed: 0,
    attack: 0,
    windup: 0,
    seed: 0,
    figureHeight: PLAYER_HEIGHT,
    time: 0,
  };
}

export function createActorsView(ctx: ViewContext, sim: Sim): ActorsView {
  const group = new THREE.Group();
  group.name = 'actors';
  ctx.scene.add(group);

  const tier = DETAIL[ctx.quality.tier];
  const propMaterial = createPropMaterial();
  const tinted: THREE.Material[] = [];
  const fx = new Fx(ctx.quality, propMaterial, (t) => {
    const m = createPropMaterial(t);
    tinted.push(m);
    return m;
  });
  group.add(fx.group);
  const drones = new Drones(96, ctx.quality.tier !== 'low');
  group.add(drones.group);
  const ground = new GroundMarks();
  group.add(ground.mesh);
  const impostors = new Impostors();
  group.add(impostors.group);
  const labels = new Labels();
  const pool = new RigPool();
  const weapons = new WeaponLibrary(propMaterial);
  const cam = new CameraBasis();
  const merged = new Map<Role, MergedCharacter>();
  const materials = new Map<Role, THREE.MeshStandardNodeMaterial>();
  const ghostMaterial = createGhostMaterial(AFTERIMAGE.color);
  let afterimages: Afterimages | null = null;
  const actors = new Map<number, Actor>();
  const sorted: Actor[] = [];
  let loaded = false;
  let disposed = false;
  let frameNo = 0;
  let level: Sim['level'] | null = null;
  let castKeys: number[] = [];
  let playerActor: Actor | null = null;
  const lastDodge = { angle: Number.NaN, tick: -1 };
  const frustum = new THREE.Frustum();
  const projScreen = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  const counts = { full: 0, lod: 0, impostors: 0, shadows: 0 };

  const ready = (async () => {
    const ids = [...new Set(Object.values(ROLE_MESH))];
    const templates = await Promise.all(ids.map((id) => loadCharacter(id)));
    if (disposed) return;
    const byId = new Map(ids.map((id, i) => [id, templates[i]]));
    for (const role of ROLES) {
      const tpl = byId.get(ROLE_MESH[role]);
      if (!tpl) continue;
      const make = (ENEMY_WEAPONS as Partial<Record<string, () => THREE.BufferGeometry>>)[role];
      const weapon = make ? make() : null;
      const mc = mergeCharacter(tpl, { gear: GEAR[role], weapon });
      weapon?.dispose();
      merged.set(role, mc);
      const mat = createActorMaterial(role, mc.map);
      materials.set(role, mat);
      impostors.register(role, mc.impostor, mat);
    }
    if (ctx.quality.tier !== 'low') {
      afterimages = new Afterimages(merged.get('player') as MergedCharacter, ghostMaterial);
      group.add(afterimages.group);
    }
    loaded = true;
  })();

  function scaleOf(a: Actor): number {
    const mc = merged.get(a.role);
    return mc ? (PLAYER_HEIGHT / mc.height) * a.sizeMul : 1;
  }

  /** Gives an actor a rig from the pool (full or decimated mesh). */
  function ensureRig(a: Actor, lod: boolean): CharacterRig {
    let rig = a.rig;
    if (!rig) {
      const mat = materials.get(a.role) as THREE.Material;
      const mc = merged.get(a.role) as MergedCharacter;
      rig = pool.acquire(a.role, () => new CharacterRig(mc, mat));
      rig.mesh.material = mat;
      initActorUserData(rig.mesh, a.seed);
      rig.mesh.castShadow = false;
      rig.mesh.receiveShadow = false;
      rig.root.scale.setScalar(scaleOf(a));
      a.drawYaw = a.yaw;
      a.leanX = 0;
      a.leanZ = 0;
      group.add(rig.root);
      a.rig = rig;
    }
    const mc = merged.get(a.role) as MergedCharacter;
    const geo = lod ? mc.lod : mc.geometry;
    if (rig.mesh.geometry !== geo) rig.mesh.geometry = geo;
    return rig;
  }

  function dropRig(a: Actor): void {
    if (a.weapon) {
      a.weapon.removeFromParent();
      a.weapon = null;
    }
    a.weaponKey = '';
    if (a.rig) {
      const mc = merged.get(a.role);
      if (mc) a.rig.mesh.geometry = mc.geometry;
      pool.release(a.role, a.rig);
      a.rig = null;
    }
  }

  function release(a: Actor): void {
    dropRig(a);
    if (a === playerActor) playerActor = null;
  }

  function newActor(
    ent: number,
    type: ActorType,
    role: Role,
    kind: EnemyKind | null,
    sizeMul: number,
  ): Actor {
    const seed = hash01(ent);
    return {
      ent,
      type,
      role,
      rig: null,
      kind,
      elite: false,
      standIn: false,
      height: PLAYER_HEIGHT * sizeMul,
      sizeMul,
      seed,
      weaponKey: '',
      weapon: null,
      flashT0: -1e9,
      flinchT0: -1e9,
      mem: {
        asleepClip: kind && kind !== 'drone' ? asleepClipFor(kind as SkinnedEnemy, seed) : 'Idle',
        wasAsleep: false,
        wakeT0: -1,
      },
      windup: 0,
      dodgeAngle: Number.NaN,
      corpse: false,
      seen: 0,
      dist2: 0,
      x: 0,
      z: 0,
      yaw: 0,
      drawYaw: 0,
      speed: 0,
      leanX: 0,
      leanZ: 0,
      shown: false,
      detail: D.hidden,
      cast: null,
      frameSkip: Math.floor(seed * CROWD.farEvery),
      drive: type === 'player' ? 'player' : type === 'cast' ? 'cast' : 'enemy',
      pin: newPlayerInput(),
      ein: newEnemyInput(),
      corpseElapsed: 0,
      dissolve: 0,
    };
  }

  function setWeapon(a: Actor, key: string): void {
    if (a.weaponKey === key && a.weapon) return;
    if (a.weapon) a.weapon.removeFromParent();
    a.weapon = null;
    a.weaponKey = key;
    if (!key || !a.rig?.handR) return;
    a.weapon = weapons.attach(key, a.rig.handR, 1);
  }

  function clearAll(): void {
    for (const a of actors.values()) release(a);
    actors.clear();
    castKeys = [];
    fx.clear();
    labels.clear();
  }

  function buildCast(): void {
    const cast = castFor(sim.level);
    castKeys = [];
    cast.forEach((c, i) => {
      const key = -1 - i;
      const a = newActor(key, 'cast', c.role, null, 1);
      a.cast = c;
      a.x = c.x;
      a.z = c.z;
      a.yaw = c.angle;
      a.drawYaw = c.angle;
      actors.set(key, a);
      castKeys.push(key);
    });
  }

  const lookup: ActorLookup = {
    position(entity, out) {
      const a = actors.get(entity);
      if (!a) return false;
      out.x = a.x;
      out.z = a.z;
      return true;
    },
    kind(entity) {
      const a = actors.get(entity);
      if (a) return a.kind;
      const en = storeOf(sim.world, Enemy);
      const k = en.kind[eid(entity)];
      return (k as EnemyKind | undefined) ?? null;
    },
    canStrike(entity) {
      const e = entity as unknown as Entity;
      if (!sim.world.has(e) || !e.has(Enemy)) return false;
      const st = storeOf(sim.world, Enemy).state[eid(entity)];
      return st === 'windup' || st === 'strike';
    },
    player: { x: 0, z: 0, ok: false },
  };

  const feedbackOptions: FeedbackOptions = {
    isElite(entity) {
      return actors.get(entity)?.elite ?? false;
    },
  };

  /** Reads the world into actor records (no rigs touched). */
  function syncEntities(s: Sim, frame: FrameInfo): void {
    const w = s.world;
    frameNo++;
    const pos = storeOf(w, Position);
    const prev = storeOf(w, PrevPosition);
    const fac = storeOf(w, Facing);
    const en = storeOf(w, Enemy);
    const co = storeOf(w, Corpse);
    const pl = storeOf(w, Player);
    const vel = storeOf(w, Velocity);
    const alpha = frame.alpha;
    // Screenshot close-ups (test mode only) move the focus with the camera.
    const fx0 = testHook.closeup ? testHook.closeup.x : frame.focus.x;
    const fz0 = testHook.closeup ? testHook.closeup.z : frame.focus.z;

    // Player.
    const players = w.query(IsPlayer, Position);
    lookup.player.ok = false;
    for (let k = 0; k < players.length; k++) {
      const ent = players[k] as unknown as number;
      const id = eid(ent);
      let a = actors.get(ent);
      if (!a) {
        a = newActor(ent, 'player', 'player', null, 1);
        actors.set(ent, a);
      }
      playerActor = a;
      a.seen = frameNo;
      const x1 = pos.x[id] ?? 0;
      const z1 = pos.z[id] ?? 0;
      a.x = (prev.x[id] ?? x1) + (x1 - (prev.x[id] ?? x1)) * alpha;
      a.z = (prev.z[id] ?? z1) + (z1 - (prev.z[id] ?? z1)) * alpha;
      a.yaw = lerpAngle(fac.prev[id] ?? 0, fac.angle[id] ?? 0, alpha);
      a.dist2 = 0;
      lookup.player.x = a.x;
      lookup.player.z = a.z;
      lookup.player.ok = true;
      const wc = (pl.weaponClass[id] ?? 'halberd') as WeaponClass;
      const vx = vel.x[id] ?? (x1 - (prev.x[id] ?? x1)) * 60;
      const vz = vel.z[id] ?? (z1 - (prev.z[id] ?? z1)) * 60;
      const state = (pl.state[id] ?? 'idle') as PlayerAnim;
      if (state === 'dodge' && Number.isNaN(a.dodgeAngle)) a.dodgeAngle = lastDodge.angle;
      if (state !== 'dodge') a.dodgeAngle = Number.NaN;
      const p = a.pin;
      p.state = state;
      p.steps = (pl.stateSteps[id] ?? 0) + alpha;
      p.weapon = wc;
      p.combo = pl.combo[id] ?? 0;
      p.attackSteps = pl.attackSteps[id] ?? 0;
      p.speed = pl.speed[id] ?? Math.hypot(vx, vz);
      p.facing = a.yaw;
      p.moveAngle = Math.atan2(vx, vz);
      p.dodgeAngle = Number.isNaN(a.dodgeAngle) ? Math.atan2(vx, vz) : a.dodgeAngle;
      p.seed = a.seed;
      p.figureHeight = a.height;
      a.speed = state === 'move' ? p.speed : 0;
      a.weaponKey = a.weapon ? a.weaponKey : '';
      a.pin.weapon = wc;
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
      const elite = !!en.elite[id];
      if (!a) {
        a = newActor(ent, 'enemy', sk, kind, ENEMY_SIZE[sk] * (elite ? ELITE_SCALE : 1));
        a.elite = elite;
        actors.set(ent, a);
      }
      a.standIn = !!en.standIn[id];
      if (a.elite !== elite) {
        // Promoted on wake (Friction): grow and take the rim.
        a.elite = elite;
        a.sizeMul = ENEMY_SIZE[sk] * (elite ? ELITE_SCALE : 1);
        a.height = PLAYER_HEIGHT * a.sizeMul;
        if (a.rig) a.rig.root.scale.setScalar(scaleOf(a));
      }
      a.seen = frameNo;
      a.corpse = false;
      a.drive = 'enemy';
      const x1 = pos.x[id] ?? 0;
      const z1 = pos.z[id] ?? 0;
      a.x = (prev.x[id] ?? x1) + (x1 - (prev.x[id] ?? x1)) * alpha;
      a.z = (prev.z[id] ?? z1) + (z1 - (prev.z[id] ?? z1)) * alpha;
      a.yaw = lerpAngle(fac.prev[id] ?? 0, fac.angle[id] ?? 0, alpha);
      a.dist2 = (a.x - fx0) ** 2 + (a.z - fz0) ** 2;
      const state = (en.state[id] ?? 'idle') as EnemyAnim;
      if (state === 'windup' && (en.stateSteps[id] ?? 0) === 0) a.windup = 0;
      const e = a.ein;
      e.kind = sk;
      e.state = state;
      e.steps = (en.stateSteps[id] ?? 0) + alpha;
      e.awake = !!en.awake[id];
      e.speed = en.speed[id] ?? 0;
      e.attack = en.attack[id] ?? 0;
      e.windup = a.windup;
      e.seed = a.seed;
      e.figureHeight = a.height;
      e.time = frame.time;
      a.speed = state === 'chase' ? e.speed : 0;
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
      if (!a) {
        a = newActor(ent, 'enemy', sk, kind, ENEMY_SIZE[sk]);
        actors.set(ent, a);
      }
      a.seen = frameNo;
      a.corpse = true;
      a.drive = 'corpse';
      const steps = co.steps[id] ?? 0;
      a.corpseElapsed = ENEMY.corpseSteps - steps + alpha;
      a.x = pos.x[id] ?? a.x;
      a.z = pos.z[id] ?? a.z;
      a.yaw = fac.angle[id] ?? a.yaw;
      a.dist2 = (a.x - fx0) ** 2 + (a.z - fz0) ** 2;
      // Flat corpses (the hangar's actors) lie where they fell and never dissolve.
      a.dissolve =
        !co.flat[id] && steps < DISSOLVE_STEPS ? Math.min(1, 1 - (steps - alpha) / DISSOLVE_STEPS) : 0;
      a.speed = 0;
    }

    // Cast stays as long as the level does.
    for (const key of castKeys) {
      const a = actors.get(key);
      if (!a?.cast) continue;
      a.seen = frameNo;
      const c = a.cast;
      // Vendors look at the player when near.
      if (c.station && lookup.player.ok) {
        const dx = lookup.player.x - a.x;
        const dz = lookup.player.z - a.z;
        const near = dx * dx + dz * dz < VENDOR_NOTICE * VENDOR_NOTICE;
        a.yaw = near ? Math.atan2(dx, dz) : c.angle;
      }
      a.dist2 = (a.x - fx0) ** 2 + (a.z - fz0) ** 2;
    }

    // Remove visuals whose entities are gone.
    for (const [key, a] of actors) {
      if (a.seen !== frameNo) {
        release(a);
        actors.delete(key);
      }
    }
  }

  /** Frustum and distance test with hysteresis: true while the actor should be drawn. */
  function inView(a: Actor): boolean {
    if (a.type === 'player') return true;
    const lim = a.shown ? VIEW_CULL.leave : VIEW_CULL.enter;
    if (a.dist2 > lim * lim) return false;
    sphere.center.set(a.x, a.height * 0.5, a.z);
    sphere.radius = VIEW_CULL.radius + (a.shown ? VIEW_CULL.margin : 0);
    return frustum.intersectsSphere(sphere);
  }

  /** Visibility, detail per figure, then rigs, animation and motion. */
  function drawActors(frame: FrameInfo): void {
    ctx.camera.updateMatrixWorld();
    projScreen.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreen, ctx.camera.coordinateSystem);
    sorted.length = 0;
    for (const a of actors.values()) {
      a.shown = inView(a);
      if (a.shown) sorted.push(a);
      else {
        a.detail = D.hidden;
        dropRig(a);
        // Waking out of view: skip the get-up clip when it comes into view.
        if (a.drive === 'enemy' && a.ein.awake) a.mem.wasAsleep = false;
      }
    }
    sorted.sort(byDistance);
    const shadowCap = Math.min(ctx.quality.shadowCasters, tier.shadows);
    counts.full = 0;
    counts.lod = 0;
    counts.impostors = 0;
    counts.shadows = 0;
    impostors.begin();
    ground.begin();
    const far2 = CROWD.farDistance * CROWD.farDistance;
    const k = 1 - Math.exp(-frame.dt * MOTION.leanRate);
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i] as Actor;
      const rank = i;
      const detail =
        rank < tier.full || a.type === 'player' ? D.full : rank < tier.full + tier.lod ? D.lod : D.impostor;
      a.detail = detail;
      if (detail === D.impostor) {
        dropRig(a);
        const turn = 1 - Math.exp(-frame.dt * MOTION.turnEnemy);
        a.drawYaw = lerpAngle(a.drawYaw, a.yaw, turn);
        if (impostors.push(a.role, a.x, a.z, a.drawYaw, scaleOf(a), frame.time, a.seed)) counts.impostors++;
        ground.push(a.x, a.z, GROUND.blobRadius * a.sizeMul, 0, GROUND.blobAlpha);
        continue;
      }
      const rig = ensureRig(a, detail === D.lod);
      if (detail === D.full) counts.full++;
      else counts.lod++;
      // Facing: smoothed turn; roll into the turn, lean into the run.
      const prevYaw = a.drawYaw;
      const rate = a.type === 'player' ? MOTION.turnPlayer : MOTION.turnEnemy;
      a.drawYaw = a.drive === 'corpse' ? a.yaw : lerpAngle(a.drawYaw, a.yaw, 1 - Math.exp(-frame.dt * rate));
      const yawRate = frame.dt > 0 ? wrapAngle(a.drawYaw - prevYaw) / frame.dt : 0;
      rig.root.position.set(a.x, 0, a.z);
      rig.root.rotation.y = a.drawYaw;
      const leanX = Math.min(MOTION.leanMax, a.speed * MOTION.leanPerSpeed);
      const leanZ = Math.max(-MOTION.rollMax, Math.min(MOTION.rollMax, -yawRate * MOTION.rollPerTurn));
      a.leanX += (leanX - a.leanX) * k;
      a.leanZ += (leanZ - a.leanZ) * k;

      // State machine for this figure.
      if (a.drive === 'player') {
        animatePlayer(rig, a.pin);
        setWeapon(a, a.pin.weapon);
        rig.speedNow = 1;
      } else if (a.drive === 'enemy') {
        a.ein.windup = a.windup;
        rig.speedNow = animateEnemy(rig, a.ein, a.mem);
      } else if (a.drive === 'corpse') {
        animateDeath(rig, a.corpseElapsed, a.seed);
        rig.speedNow = 1;
      } else if (a.cast) {
        const c = a.cast;
        const t = frame.time + c.phase;
        const asideDur = c.aside ? rig.duration(c.aside) : 0;
        if (c.aside && t % c.period < asideDur) rig.play(c.aside, 0.25);
        else rig.play(c.loop, 0.25);
        rig.speedNow = 1;
      }

      // Shadows for the nearest few full-detail figures.
      const castShadow = detail === D.full && counts.shadows < shadowCap && !a.corpse;
      if (castShadow) counts.shadows++;
      rig.mesh.castShadow = castShadow;
      if (a.weapon) a.weapon.castShadow = castShadow;

      // Mixer: every frame near the focus, every few frames for far decimated figures.
      const acc = rig.acc + frame.dt;
      const skip = detail === D.lod && a.dist2 > far2 && (frameNo + a.frameSkip) % CROWD.farEvery !== 0;
      if (skip) rig.acc = Math.min(0.5, acc);
      else {
        rig.acc = 0;
        rig.update(acc, rig.speedNow);
      }

      // Hit flash, flinch with squash, corpse slump into a foam heap.
      const ud = rig.mesh.userData;
      ud.flash = Math.max(0, 1 - (frame.time - a.flashT0) / FLASH_TIME);
      ud.elite = a.elite && !a.corpse && !a.standIn ? 1 : 0;
      ud.dissolve = a.corpse ? a.dissolve : a.standIn ? STAND_IN_DISSOLVE : 0;
      const fl = Math.max(0, 1 - (frame.time - a.flinchT0) / FLINCH.time);
      const fl2 = fl * fl;
      rig.lean.rotation.x = a.leanX - FLINCH.lean * fl2;
      rig.lean.rotation.z = a.leanZ;
      const slump = a.corpse ? a.dissolve * a.dissolve : 0;
      const sy = 1 - MOTION.squash * fl2 - (1 - MOTION.slumpHeight) * slump;
      const sxz = 1 + MOTION.bulge * fl2 + MOTION.slumpSpread * slump;
      rig.lean.scale.set(sxz, sy, sxz);
      if (a.weapon && a.corpse && a.corpseElapsed > 30) {
        a.weapon.removeFromParent();
        a.weapon = null;
      }
      ground.push(a.x, a.z, GROUND.blobRadius * a.sizeMul, 0, GROUND.blobAlpha * (1 - slump * 0.5));
    }
    if (playerActor) ground.push(playerActor.x, playerActor.z, GROUND.ringRadius, 1, 1);
    impostors.end();
    ground.end();
  }

  function onEvents(events: readonly SimEvent[], frame: FrameInfo): void {
    for (const e of events) {
      if (e.type === 'hit') {
        const a = actors.get(e.target);
        if (a) {
          a.flashT0 = frame.time;
          if (!e.killed) a.flinchT0 = frame.time;
        }
      } else if (e.type === 'telegraph') {
        const a = actors.get(e.entity);
        if (a) a.windup = e.steps;
      } else if (e.type === 'dodge') {
        lastDodge.angle = e.angle;
        lastDodge.tick = frame.tick;
        if (playerActor) playerActor.dodgeAngle = e.angle;
      }
    }
  }

  function itemName(ent: number): string {
    const dr = storeOf(sim.world, Drop);
    const it = dr.item[eid(ent)] as { name?: string } | null | undefined;
    return it?.name ?? UNNAMED_ITEM;
  }

  const testHook = {
    group,
    debug: () => api.debug(),
    closeup: null as null | { x: number; z: number; y: number; dist: number; az: number; h: number },
    /** Position of the first live figure of a role, for screenshot tooling. */
    find: (role: string): { x: number; z: number } | null => {
      for (const a of actors.values()) if (a.role === role && !a.corpse) return { x: a.x, z: a.z };
      return null;
    },
  };
  const applyCloseup = (): void => {
    const c = testHook.closeup;
    if (!c) return;
    ctx.camera.position.set(c.x + Math.sin(c.az) * c.dist, c.h, c.z + Math.cos(c.az) * c.dist);
    ctx.camera.lookAt(c.x, c.y, c.z);
    ctx.camera.updateMatrixWorld();
  };

  const api: ActorsView = {
    group,
    ready,
    feedbackOptions,
    update(s: Sim, events: readonly SimEvent[], frame: FrameInfo): void {
      if (disposed) return;
      sim = s;
      viewTime.value = frame.time;
      if (ctx.testMode) applyCloseup();
      cam.update(ctx.camera);
      let levelChanged = s.level !== level;
      for (const e of events) if (e.type === 'level') levelChanged = true;
      if (loaded && levelChanged) {
        clearAll();
        level = s.level;
        buildCast();
      } else if (levelChanged) {
        fx.clear();
        labels.clear();
      }
      if (loaded) {
        onEvents(events, frame);
        syncEntities(s, frame);
        drawActors(frame);
        afterimages?.update(
          playerActor?.rig ?? null,
          playerActor ? storeOf(s.world, Player).state[eid(playerActor.ent)] === 'dodge' : false,
          frame.tick,
          frame.time,
        );
      }
      fx.onEvents(events, frame.time, lookup);
      fx.update(s, frame.alpha, frame.time, frame.dt, cam);
      drones.update(s, frame.alpha, frame.time, frame.focus.x, frame.focus.z, CROWD.hideDistance);
      labels.onEvents(events, frame.time, lookup.player);
      const el = ctx.renderer.domElement;
      const wpx = el.clientWidth || el.width / Math.max(1, ctx.renderer.getPixelRatio());
      const hpx = el.clientHeight || el.height / Math.max(1, ctx.renderer.getPixelRatio());
      labels.update(frame.time, ctx.camera, wpx, hpx, fx.drops.items, frame.focus.x, frame.focus.z, itemName);
    },
    floats: () => labels.floats(),
    loot: () => labels.loot(),
    debug(): ActorsDebug {
      let enemies = 0;
      let corpses = 0;
      let vendors = 0;
      for (const a of actors.values()) {
        if (a.type === 'enemy') {
          if (a.corpse) corpses++;
          else enemies++;
        }
        if (a.type === 'cast') vendors++;
      }
      const m: ActorsDebug['merged'] = {};
      for (const [id, mc] of merged)
        m[id] = { sourceMeshes: mc.sourceMeshes, triangles: mc.triangles, lodTriangles: mc.lodTriangles };
      return {
        actors: actors.size,
        enemies,
        corpses,
        vendors,
        drones: drones.count,
        drops: fx.drops.count,
        beams: fx.drops.beamCount,
        telegraphs: fx.telegraphs.count,
        trails: fx.trails.count,
        particles: fx.particles.alive,
        projectiles: fx.projectiles.count,
        rigsCreated: pool.created,
        afterimages: afterimages?.visibleCount ?? 0,
        full: counts.full,
        lod: counts.lod,
        impostors: counts.impostors,
        shadowCasters: counts.shadows,
        playerClip: playerActor?.rig?.current ?? '',
        playerWeapon: playerActor?.weaponKey ?? '',
        merged: m,
      };
    },
    dispose(): void {
      disposed = true;
      for (const a of actors.values()) {
        if (a.weapon) a.weapon.removeFromParent();
        a.rig?.dispose();
      }
      actors.clear();
      pool.dispose();
      fx.dispose();
      drones.dispose();
      ground.dispose();
      impostors.dispose();
      afterimages?.dispose();
      weapons.dispose();
      for (const mc of merged.values()) {
        mc.geometry.dispose();
        mc.lod.dispose();
        mc.impostor.dispose();
        mc.map?.dispose();
      }
      merged.clear();
      for (const m of materials.values()) m.dispose();
      materials.clear();
      propMaterial.dispose();
      for (const m of tinted) m.dispose();
      ghostMaterial.dispose();
      group.removeFromParent();
    },
  };
  // Test hook for budget and gallery scripts: toggle the group to measure this view's share of
  // the frame; set `closeup` to frame a close camera on a point (screenshots of the cast only).
  if (ctx.testMode) (globalThis as { __actors?: unknown }).__actors = testHook;
  return api;
}

function wrapAngle(a: number): number {
  let d = a % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function byDistance(a: { dist2: number; type: string }, b: { dist2: number; type: string }): number {
  if (a.type === 'player') return -1;
  if (b.type === 'player') return 1;
  return a.dist2 - b.dist2;
}
