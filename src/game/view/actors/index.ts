/**
 * Actors view: draws everything that moves. The player, skinned enemies, drones, hub vendors and
 * extras, weapon props, dodge afterimages, and (through ../fx) projectiles, loot with beams,
 * telegraphs, swing trails, particles, shock rings and light flashes. It also produces the
 * screen-space float and loot labels for the HUD.
 *
 * Reads the ECS (koota stores of src/sim/traits.ts) and events; never writes to the world.
 * Survives level changes: on a `level` event (or a new sim.level) it drops all entity visuals into
 * the rig pools and rebuilds from the world.
 *
 * Update order inside update(): events -> entity sync (spawn/remove) -> animation state machines
 * -> mixers (crowd LOD) -> materials (flash, dissolve) -> shadows -> fx -> labels.
 */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { loadCharacter } from '../../../engine/assets/loader';
import { CHARACTERS, type CharacterId } from '../../../engine/assets/manifest';
import { pulseHitSquash } from '../../../engine/gsapThree';
import { ACT2_AFFIX_DEFS, isAct2PhaseWindowActive } from '../../../sim/enemies/act2FoundryRoster';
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
import { getBossInvulnTicks } from '../../../sim/systems/bossChoreography';
import { getActiveChassisProfile } from '../../../sim/systems/chassisProfiles';
import { getEnemyLiveState } from '../../../sim/systems/combat';
import {
  createProvingBay,
  type ProvingBaySnapshot,
  resolveProvingBayCenter,
  snapshotProvingBay,
} from '../../../sim/systems/provingBay';
import {
  Body,
  Corpse,
  Drop,
  Enemy,
  type EnemyAnim,
  Facing,
  Health,
  IsPlayer,
  Player,
  type PlayerAnim,
  Position,
  PrevPosition,
  Velocity,
} from '../../../sim/traits';
import { ENEMY } from '../../../sim/tuning';
import type { FeedbackOptions, FloatTextEntry, LootLabelEntry } from '../../contracts';
import { type ActorLookup, Fx } from '../fx';
import type { BossDeathArchetype, DeathChoreographyFrame } from '../fx/deathChoreography';
import { CameraBasis, eid, hash01, lerpAngle, storeOf, viewTime } from '../fx/shared';
import { resolveTileset } from '../level/tilesets';
import type { FrameInfo, View, ViewContext } from '../types';
import type { ActorsDebug } from './actorsDebug';
import { Afterimages } from './afterimage';
import { enemyClips, type SkinnedEnemy } from './anim-table';
import { animateDeath, animateEnemy, animatePlayer, asleepClipFor, type EnemyAnimMemory } from './animate';
import {
  type BossArchetypeId,
  type BossModelSpec,
  type BossModelTemplate,
  bossSpecForTileset,
  cloneBossModel,
  disposeBossModelCache,
  loadBossModel,
} from './bossModels';
import { createBossWarmup } from './bossWarmup';
import { type CastMember, castFor } from './cast';
import { CharacterRig, RigPool } from './character';
import { CLOAK, CloakView } from './cloak';
import { Drones } from './drones';
import { addChassisBatches, attachSciFiChassis, type SciFiChassis } from './enemyMesh';
import { ACT2_AFFIX_RIM_COLORS } from './enemyView';
import { FigureBatches, type FigurePart } from './figureBatches';
import { attachHeroMesh, type HeroVisual, syncHeroAilmentGlow, syncHeroChassisProfile } from './heroMesh';
import { disposeSharedHubNpcCache } from './hubNpcView';
import { EnemyKits, type KitBody } from './kits';
import { Labels } from './labels';
import { BOSS_CROWN, createOrnamentLibrary, ELITE_FILIGREE } from './ornaments';
import {
  computePlayerGlowState,
  createPlayerGlowRig,
  type PlayerGlowInput,
  type PlayerGlowPos,
} from './playerGlow';
import { createPropMaterial } from './prop-geo';
import {
  createProvingDummiesRig,
  disposeSharedProvingDummyCache,
  type ProvingDummiesRig,
} from './provingDummies';
import { createActorMaterial, createGhostMaterial, initActorUserData } from './rematerial';
import { type MergedCharacter, mergeCharacter } from './rig';
import type { Role } from './roles';
import { UNNAMED_ITEM } from './strings';
import {
  AFTERIMAGE,
  CROWD,
  DISSOLVE_STEPS,
  ELITE_SCALE,
  ENEMY_MESH,
  ENEMY_SIZE,
  FLASH_TIME,
  FLINCH,
  PLAYER_HEIGHT,
  VENDOR_NOTICE,
} from './tuning';
import { disposeSharedWeaponCache } from './weaponMounts';
import { WeaponLibrary } from './weapons';

/** The boss kind shares the enforcer's figure and comes alone. */
const PREWARM_KINDS = ['standin', 'runner', 'enforcer', 'heretic'] as const;

export type { ActorsDebug };

export interface ActorsView extends View {
  readonly group: THREE.Group;
  ready: Promise<void>;
  /** Loads and parks the boss of the level's Zone, so it neither pops in nor compiles in the fight. */
  prepareBoss(s: Sim): Promise<void>;
  /** Loads what only this level shows. Await it before the level's first update. */
  prepare(sim: Sim): Promise<void>;
  /** Screen-space labels for the HUD, recomputed in update(): floating numbers and loot labels. */
  floats(): FloatTextEntry[];
  loot(): LootLabelEntry[];
  /** Options for feedbackFor() (elite lookup). */
  readonly feedbackOptions: FeedbackOptions;
  /** Counters for tests and the debug overlay. */
  debug(): ActorsDebug;
}

type ActorType = 'player' | 'enemy' | 'cast';

interface BossVisual {
  spec: BossModelSpec;
  group: THREE.Group;
  meshes: THREE.Mesh[];
}

interface Actor {
  ent: number;
  type: ActorType;
  role: Role;
  meshId: CharacterId;
  rig: CharacterRig;
  kind: EnemyKind | null;
  elite: boolean;
  /** Figure height in metres. */
  height: number;
  seed: number;
  weaponKey: string;
  weapon: THREE.Object3D | null;
  ornament: THREE.Object3D | null;
  heroVisual?: HeroVisual | null;
  sciFiChassis?: SciFiChassis | null;
  /** The same object as `sciFiChassis` when this is a named enemy. */
  kit: KitBody | null;
  bossSpec?: BossModelSpec | null;
  bossVisual?: BossVisual | null;
  flashT0: number;
  flinchT0: number;
  mem: EnemyAnimMemory;
  windup: number;
  dodgeAngle: number;
  corpse: boolean;
  deathStep: number;
  deathTilt: number;
  deathFlash: number;
  deathFinished: boolean;
  seen: number;
  dist2: number;
  x: number;
  z: number;
  cast: CastMember | null;
  frameSkip: number;
  castingShadow: boolean;
  onScreen: boolean;
}

const SHADOW_RANGE2 = 18 * 18;
/** Figures drawn at once; those past it (the farthest) are left out. */
const FIGURE_CAP = 256;

const BOSS_DEATH_ARCHETYPE_BY_MODEL: Readonly<Record<BossArchetypeId, BossDeathArchetype>> = {
  boss_01_ochre_sovereign: 'ochre_sovereign',
  boss_02_cobalt_leviathan: 'cobalt_leviathan',
  boss_03_chrome_dreadnought: 'chrome_dreadnought',
  boss_04_ink_colossus: 'ink_colossus',
  boss_05_masked_wraith: 'masked_wraith',
  boss_06_pale_sovereign: 'pale_sovereign',
};

const ENEMY_WEAPON_KEY: Record<SkinnedEnemy, string> = {
  standin: 'enemy:standin',
  runner: 'enemy:runner',
  enforcer: 'enemy:enforcer',
  heretic: 'enemy:heretic',
  understudy: 'enemy:understudy',
};

const ALL_CHARACTERS = Object.keys(CHARACTERS) as CharacterId[];

function figureScale(meshId: CharacterId, mul: number): number {
  return (PLAYER_HEIGHT / CHARACTERS[meshId].height) * mul;
}

function hasUnderstudyEntity(world: Sim['world']): boolean {
  const en = storeOf(world, Enemy);
  const enemies = world.query(Enemy);
  for (let i = 0; i < enemies.length; i++) {
    const id = eid(enemies[i] as unknown as number);
    if (en.kind[id] === 'understudy') return true;
  }
  const co = storeOf(world, Corpse);
  const corpses = world.query(Corpse);
  for (let i = 0; i < corpses.length; i++) {
    const id = eid(corpses[i] as unknown as number);
    if (co.kind[id] === 'understudy') return true;
  }
  return false;
}

export function createActorsView(ctx: ViewContext, sim: Sim): ActorsView {
  const group = new THREE.Group();
  group.name = 'actors';
  ctx.scene.add(group);

  const propMaterial = createPropMaterial();
  const tinted: THREE.Material[] = [];
  const fx = new Fx(
    ctx.quality,
    propMaterial,
    (t) => {
      const m = createPropMaterial(t);
      tinted.push(m);
      return m;
    },
    undefined,
    {
      reducedMotion: ctx.reducedMotion,
      callbacks: {
        onComplete(entity) {
          const a = actors.get(entity);
          if (a?.corpse) {
            a.deathFinished = true;
            a.deathFlash = 0;
            a.rig.mesh.userData.dissolve = 1;
            a.rig.mesh.userData.flash = 0;
            if (a.ornament) a.ornament.visible = false;
            if (a.bossVisual || a.sciFiChassis) a.rig.root.visible = false;
          }
        },
      },
    },
  );
  group.add(fx.group);
  const cloaks = new CloakView();
  const drones = new Drones(96, cloaks);
  group.add(drones.mesh);

  // Pooled Act 2 Affix Rims, Ferro-Shield Domes, and Phase-Shift Translucency Shells (<= 3 draw calls, 0 per-frame allocs).
  const ACT2_OVERLAY_CAP = 64;
  const act2RimGeo = new THREE.TorusGeometry(0.62, 0.055, 6, 20);
  act2RimGeo.rotateX(Math.PI / 2);
  const act2RimMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  act2RimMat.name = 'act2_affix_rim_mat';
  const act2AffixRimBatch = new THREE.InstancedMesh(act2RimGeo, act2RimMat, ACT2_OVERLAY_CAP);
  act2AffixRimBatch.name = 'act2_affix_rim_batch';
  act2AffixRimBatch.count = 0;
  act2AffixRimBatch.visible = false;
  act2AffixRimBatch.frustumCulled = false;
  act2AffixRimBatch.renderOrder = 3;
  const defaultAct2Color = new THREE.Color(0xffb347);
  for (let i = 0; i < ACT2_OVERLAY_CAP; i++) act2AffixRimBatch.setColorAt(i, defaultAct2Color);
  if (act2AffixRimBatch.instanceColor) act2AffixRimBatch.instanceColor.needsUpdate = true;

  const act2ShieldGeo = new THREE.SphereGeometry(0.86, 12, 8);
  const act2ShieldMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    wireframe: true,
  });
  act2ShieldMat.name = 'act2_shield_dome_mat';
  const act2ShieldBatch = new THREE.InstancedMesh(act2ShieldGeo, act2ShieldMat, ACT2_OVERLAY_CAP);
  act2ShieldBatch.name = 'act2_shield_dome_batch';
  act2ShieldBatch.count = 0;
  act2ShieldBatch.visible = false;
  act2ShieldBatch.frustumCulled = false;
  act2ShieldBatch.renderOrder = 4;
  const defaultShieldColor = new THREE.Color(0x18e0d0);
  for (let i = 0; i < ACT2_OVERLAY_CAP; i++) act2ShieldBatch.setColorAt(i, defaultShieldColor);
  if (act2ShieldBatch.instanceColor) act2ShieldBatch.instanceColor.needsUpdate = true;

  const act2PhaseGeo = new THREE.CylinderGeometry(0.46, 0.54, 1.65, 12, 1, true);
  const act2PhaseMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  act2PhaseMat.name = 'act2_phase_shell_mat';
  const act2PhaseBatch = new THREE.InstancedMesh(act2PhaseGeo, act2PhaseMat, ACT2_OVERLAY_CAP);
  act2PhaseBatch.name = 'act2_phase_shell_batch';
  act2PhaseBatch.count = 0;
  act2PhaseBatch.visible = false;
  act2PhaseBatch.frustumCulled = false;
  act2PhaseBatch.renderOrder = 4;
  const defaultPhaseColor = new THREE.Color(0x7a3cff);
  for (let i = 0; i < ACT2_OVERLAY_CAP; i++) act2PhaseBatch.setColorAt(i, defaultPhaseColor);
  if (act2PhaseBatch.instanceColor) act2PhaseBatch.instanceColor.needsUpdate = true;

  group.add(act2AffixRimBatch, act2ShieldBatch, act2PhaseBatch);

  const act2TmpPos = new THREE.Vector3();
  const act2TmpQuat = new THREE.Quaternion();
  const act2TmpScale = new THREE.Vector3(1, 1, 1);
  const act2TmpMatrix = new THREE.Matrix4();
  const act2TmpColor = new THREE.Color();

  const playerGlowRig = createPlayerGlowRig(group);
  playerGlowRig.light.visible = false;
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
  const labels = new Labels();
  const pool = new RigPool();
  const weapons = new WeaponLibrary(propMaterial);
  const ornaments = createOrnamentLibrary();
  const batches = new FigureBatches();
  group.add(batches.group);
  const disposeChassis = addChassisBatches(batches, FIGURE_CAP);
  for (const key of Object.values(ENEMY_WEAPON_KEY)) {
    const geometry = weapons.geometry(key);
    if (!geometry) continue;
    batches.add({
      key: `weapon_${key}`,
      geometry,
      material: propMaterial,
      capacity: FIGURE_CAP,
      castShadow: true,
    });
  }
  batches.add({
    key: BOSS_CROWN,
    geometry: ornaments.crownGeometry,
    material: ornaments.material,
    capacity: 8,
  });
  batches.add({
    key: ELITE_FILIGREE,
    geometry: ornaments.filigreeGeometry,
    material: ornaments.material,
    capacity: FIGURE_CAP,
  });
  const kits = new EnemyKits(batches, FIGURE_CAP, (clips) => {
    const runner = merged.get(ENEMY_MESH.runner);
    for (const c of clips) runner?.clips.set(c.name, c);
    for (const rig of pool.waiting(ENEMY_MESH.runner)) rig.bindClips(clips.map((c) => c.name));
  });
  drones.kits = kits;
  const nodePart = { key: '', node: group as THREE.Object3D, local: null, color: null };
  const cam = new CameraBasis();
  const merged = new Map<CharacterId, MergedCharacter>();
  const materials = new Map<Role, THREE.MeshStandardNodeMaterial>();
  const ghostMaterial = createGhostMaterial(AFTERIMAGE.color);
  let afterimages: Afterimages | null = null;
  const actors = new Map<number, Actor>();
  const sorted: Actor[] = [];
  const resolvedBossTemplates = new Map<BossArchetypeId, BossModelTemplate | null>();
  const pendingBossLoads = new Set<BossArchetypeId>();
  let loaded = false;
  let disposed = false;
  let frameNo = 0;
  let level: Sim['level'] | null = null;
  let activeBossSpec = bossSpecForTileset(resolveTileset(sim.level).id);
  let castKeys: number[] = [];
  let playerActor: Actor | null = null;
  let provingDummies: ProvingDummiesRig | null = null;
  let provingSnapshot: ProvingBaySnapshot | null = null;
  let provingLevel: Sim['level'] | null = null;
  const lastDodge = { angle: Number.NaN, tick: -1 };
  const _tmp = { x: 0, z: 0 };

  function attachBossVisual(a: Actor, template: BossModelTemplate): void {
    if (a.bossVisual) return;
    if (a.sciFiChassis) {
      a.sciFiChassis.dispose();
      a.sciFiChassis = null;
    }
    if (a.ornament) {
      a.ornament.removeFromParent();
      a.ornament = null;
    }
    if (a.weapon) {
      a.weapon.removeFromParent();
      a.weapon = null;
    }
    a.weaponKey = '';
    a.rig.mesh.visible = false;

    const modelGroup = cloneBossModel(template);
    const meshes: THREE.Mesh[] = [];
    modelGroup.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = a.castingShadow;
      meshes.push(m);
    });

    // Boss GLB templates are already normalized to spec.targetHeight in world metres.
    const baseRigScale = figureScale(a.meshId, ENEMY_SIZE.understudy);
    modelGroup.scale.setScalar(baseRigScale > 0 ? 1 / baseRigScale : 1);
    a.rig.lean.add(modelGroup);
    a.height = template.spec.targetHeight;
    a.bossVisual = { spec: template.spec, group: modelGroup, meshes };
  }

  function detachBossVisual(a: Actor): void {
    if (!a.bossVisual) return;
    a.bossVisual.group.removeFromParent();
    a.bossVisual = null;
    a.height = PLAYER_HEIGHT * ENEMY_SIZE.understudy * (a.elite ? ELITE_SCALE : 1);
  }

  function requestBossTemplate(spec: BossModelSpec): BossModelTemplate | null {
    if (resolvedBossTemplates.has(spec.id)) {
      return resolvedBossTemplates.get(spec.id) ?? null;
    }
    if (!pendingBossLoads.has(spec.id)) {
      pendingBossLoads.add(spec.id);
      void loadBossModel(spec).then((tpl) => {
        pendingBossLoads.delete(spec.id);
        if (disposed) return;
        resolvedBossTemplates.set(spec.id, tpl);
        if (!tpl) return;
        for (const a of actors.values()) {
          if (a.kind === 'understudy' && !a.bossVisual && a.bossSpec?.id === spec.id) {
            attachBossVisual(a, tpl);
          }
        }
      });
    }
    return null;
  }

  const prepareBoss = createBossWarmup(group, (spec, tpl) => {
    if (!disposed) resolvedBossTemplates.set(spec.id, tpl);
    return !disposed;
  });

  function syncBossVisual(a: Actor, spec: BossModelSpec): void {
    if (a.bossVisual) {
      if (a.bossVisual.spec.id === spec.id) return;
      detachBossVisual(a);
      if (!a.sciFiChassis) {
        a.sciFiChassis = attachSciFiChassis(a.rig, 'understudy');
      }
      if (!a.ornament && !a.corpse) {
        a.ornament = ornaments.bossCrown();
        a.rig.root.add(a.ornament);
      }
    }
    a.bossSpec = spec;
    const tpl = requestBossTemplate(spec);
    if (tpl) attachBossVisual(a, tpl);
  }

  const ready = (async () => {
    const initialBossSpec = activeBossSpec;
    const shouldPreloadBoss =
      sim.level.spawns.some((sp) => sp.kind === 'understudy') || hasUnderstudyEntity(sim.world);
    const [templates, initialBossTemplate] = await Promise.all([
      Promise.all(ALL_CHARACTERS.map((id) => loadCharacter(id))),
      shouldPreloadBoss ? loadBossModel(initialBossSpec) : Promise.resolve(null),
    ]);
    if (disposed) return;
    if (shouldPreloadBoss) {
      resolvedBossTemplates.set(initialBossSpec.id, initialBossTemplate);
    }
    ALL_CHARACTERS.forEach((id, i) => {
      merged.set(id, mergeCharacter(templates[i] as NonNullable<(typeof templates)[number]>));
    });
    const mapOf = (id: CharacterId) => merged.get(id)?.map ?? null;
    const roleMesh: Record<Role, CharacterId> = {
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
    for (const role of Object.keys(roleMesh) as Role[])
      materials.set(role, createActorMaterial(role, mapOf(roleMesh[role])));
    for (const kind of PREWARM_KINDS) {
      const meshId = ENEMY_MESH[kind];
      pool.prewarm(meshId, CROWD.prewarm, () => {
        const rig = new CharacterRig(
          merged.get(meshId) as MergedCharacter,
          materials.get(kind) as THREE.Material,
        );
        rig.bindClips(enemyClips(kind));
        return rig;
      });
    }
    if (ctx.quality.tier !== 'low') {
      afterimages = new Afterimages(merged.get('auditor') as MergedCharacter, ghostMaterial);
      group.add(afterimages.group);
    }
    loaded = true;
  })();

  function acquire(meshId: CharacterId, role: Role): CharacterRig {
    const mat = materials.get(role) as THREE.Material;
    const rig = pool.acquire(meshId, () => new CharacterRig(merged.get(meshId) as MergedCharacter, mat));
    rig.mesh.material = mat;
    rig.mesh.visible = true;
    initActorUserData(rig.mesh);
    rig.mesh.castShadow = false;
    rig.mesh.receiveShadow = false;
    group.add(rig.root);
    return rig;
  }

  function release(a: Actor): void {
    if (a.weapon) {
      a.weapon.removeFromParent();
      a.weapon = null;
    }
    if (a.ornament) {
      a.ornament.removeFromParent();
      a.ornament = null;
    }
    detachBossVisual(a);
    a.bossSpec = null;
    if (a.heroVisual) {
      a.heroVisual.dispose();
      a.heroVisual = null;
    }
    if (a.sciFiChassis) {
      a.sciFiChassis.dispose();
      a.sciFiChassis = null;
      a.kit = null;
    }
    a.rig.mesh.visible = true;
    a.deathTilt = 0;
    a.deathFlash = -1;
    a.deathFinished = false;
    pool.release(a.meshId, a.rig);
    if (a === playerActor) playerActor = null;
  }

  function newActor(
    ent: number,
    type: ActorType,
    role: Role,
    meshId: CharacterId,
    kind: EnemyKind | null,
    sizeMul: number,
  ): Actor {
    const rig = acquire(meshId, role);
    const s = figureScale(meshId, sizeMul);
    rig.root.scale.setScalar(s);
    const seed = hash01(ent);
    const kitId = kind ? kits.kitOf(sim, ent, kind) : null;
    const kit = kitId ? kits.attach(rig, kitId, seed) : null;
    const sciFiChassis = kit ?? (type !== 'player' ? attachSciFiChassis(rig, kind ?? 'cast') : null);
    return {
      ent,
      type,
      role,
      meshId,
      rig,
      kind,
      elite: false,
      height: PLAYER_HEIGHT * sizeMul,
      seed,
      weaponKey: '',
      weapon: null,
      ornament: null,
      sciFiChassis,
      kit,
      flashT0: -1e9,
      flinchT0: -1e9,
      mem: {
        asleepClip: kind && kind !== 'drone' ? asleepClipFor(kind as SkinnedEnemy, seed, kit?.style) : 'Idle',
        wasAsleep: false,
        wakeT0: -1,
      },
      windup: 0,
      dodgeAngle: Number.NaN,
      corpse: false,
      deathStep: 0,
      deathTilt: 0,
      deathFlash: -1,
      deathFinished: false,
      seen: 0,
      dist2: 0,
      x: 0,
      z: 0,
      cast: null,
      frameSkip: Math.floor(seed * CROWD.offscreenEvery),
      castingShadow: false,
      onScreen: false,
    };
  }

  function setWeapon(a: Actor, key: string, sizeMul: number): void {
    if (a.weaponKey === key) return;
    if (a.weapon) a.weapon.removeFromParent();
    a.weapon = null;
    a.weaponKey = key;
    if (!key || !a.rig.handR) return;
    a.weapon =
      a.type === 'player'
        ? weapons.attach(key, a.rig.handR, sizeMul)
        : weapons.attachNode(key, a.rig.handR, sizeMul);
    if (a.weapon) a.weapon.castShadow = a.castingShadow;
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
      const meshId: CharacterId = c.role === 'actor' ? 'actor' : (c.role as CharacterId);
      const a = newActor(key, 'cast', c.role, meshId, null, 1);
      a.cast = c;
      a.x = c.x;
      a.z = c.z;
      a.rig.root.position.set(c.x, 0, c.z);
      a.rig.root.rotation.y = c.angle;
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
    frameNo++;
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
      playerActor = a;
      a.seen = frameNo;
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
      setWeapon(a, wc, 1);
      const vx = vel.x[id] ?? (x1 - (prev.x[id] ?? x1)) * 60;
      const vz = vel.z[id] ?? (z1 - (prev.z[id] ?? z1)) * 60;
      const state = (pl.state[id] ?? 'idle') as PlayerAnim;
      if (state === 'dodge' && Number.isNaN(a.dodgeAngle)) a.dodgeAngle = lastDodge.angle;
      if (state !== 'dodge') a.dodgeAngle = Number.NaN;
      playerAnimParams.state = state;
      playerAnimParams.steps = (pl.stateSteps[id] ?? 0) + alpha;
      playerAnimParams.weapon = wc;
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
      playerGlowPos.x = a.x;
      playerGlowPos.z = a.z;
      const glowState = computePlayerGlowState(playerGlowInput);
      playerGlowRig.light.visible = true;
      playerGlowRig.sync(playerGlowPos, glowState, a.heroVisual?.mesh ?? null);
      syncHeroAilmentGlow(a.heroVisual?.mesh, glowState);
      syncHeroChassisProfile(a.heroVisual, getActiveChassisProfile(s));
    }
    if (!lookup.player.ok) {
      playerGlowRig.light.visible = false;
    }

    // Skinned enemies (drones are instanced separately).
    cloaks.update(s, frame.dt);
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
        a = newActor(ent, 'enemy', sk, ENEMY_MESH[sk], kind, ENEMY_SIZE[sk] * (elite ? ELITE_SCALE : 1));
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
        activeBossSpec = bossSpecForTileset(resolveTileset(s.level).id);
        syncBossVisual(a, activeBossSpec);
      }
      if (a.elite !== elite) {
        // Promoted on wake (Friction): grow and take the rim + calligraphic filigree.
        a.elite = elite;
        a.rig.root.scale.setScalar(figureScale(a.meshId, ENEMY_SIZE[sk] * (elite ? ELITE_SCALE : 1)));
        a.weaponKey = '';
        if (elite && !a.ornament && sk !== 'understudy') {
          a.ornament = ornaments.eliteFiligree();
          a.rig.root.add(a.ornament);
        }
      }
      if (a.ornament && sk !== 'understudy') {
        a.ornament.rotation.y = frame.time * 0.9 + a.seed * 6.28;
      }
      a.seen = frameNo;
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
        a = newActor(ent, 'enemy', sk, ENEMY_MESH[sk], kind, ENEMY_SIZE[sk]);
        actors.set(ent, a);
      }
      if (sk === 'understudy') {
        activeBossSpec = bossSpecForTileset(resolveTileset(s.level).id);
        syncBossVisual(a, activeBossSpec);
      }
      a.seen = frameNo;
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
    for (const key of castKeys) {
      const a = actors.get(key);
      if (!a?.cast) continue;
      a.seen = frameNo;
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
      if (a.seen !== frameNo) {
        release(a);
        actors.delete(key);
      }
    }
  }

  const viewProj = new THREE.Matrix4();
  const viewFrustum = new THREE.Frustum();
  const viewSphere = new THREE.Sphere(new THREE.Vector3(), CROWD.viewRadius);
  const playerAnimParams = {
    state: 'idle' as PlayerAnim,
    steps: 0,
    weapon: 'halberd' as WeaponClass,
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

  function runMixers(frame: FrameInfo): void {
    // Crowd detail: on-screen characters animate every frame up to the tier's budget (nearest
    // first), further on-screen ones every `farEvery` frames, off-screen ones rarely.
    sorted.length = 0;
    for (const a of actors.values()) sorted.push(a);
    if (sorted.length > 1) sorted.sort(byDistance);
    const hide2 = CROWD.hideDistance * CROWD.hideDistance;
    viewProj.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
    viewFrustum.setFromProjectionMatrix(viewProj, ctx.camera.coordinateSystem, ctx.camera.reversedDepth);
    let full = 0;
    let shadows = 0;
    for (const a of sorted) {
      const speed = a.rig.speedNow;
      const hidden = a.dist2 > hide2 && a.type !== 'player';
      // A hidden figure leaves the scene graph, so it costs no matrix update and no culling test.
      if (hidden) {
        if (a.rig.root.parent) a.rig.root.removeFromParent();
      } else if (!a.rig.root.parent) group.add(a.rig.root);
      const inShadowRange = a.type === 'player' || a.dist2 <= SHADOW_RANGE2;
      const castShadow = !hidden && inShadowRange && shadows < ctx.quality.shadowCasters;
      if (castShadow) shadows++;
      if (castShadow !== a.castingShadow) {
        a.castingShadow = castShadow;
        a.rig.mesh.castShadow = castShadow;
        if (a.bossVisual) {
          for (const m of a.bossVisual.meshes) m.castShadow = castShadow;
        }
        if (a.weapon) a.weapon.castShadow = castShadow;
      }
      viewSphere.center.set(a.x, 1, a.z);
      const onScreen = a.type === 'player' || (!hidden && viewFrustum.intersectsSphere(viewSphere));
      a.onScreen = onScreen;
      const detailed = a.type === 'player' || (onScreen && full < ctx.quality.crowdFull);
      if (detailed) full++;
      const every = onScreen ? CROWD.farEvery : CROWD.offscreenEvery;
      const acc = a.rig.acc + frame.dt;
      if (hidden || (!detailed && (frameNo + a.frameSkip) % every !== 0)) {
        a.rig.acc = Math.min(0.5, acc);
        continue;
      }
      a.rig.acc = 0;
      a.rig.update(acc, speed);
      // Hit flash and flinch.
      const f = Math.max(0, 1 - (frame.time - a.flashT0) / FLASH_TIME);
      a.rig.mesh.userData.flash = a.deathFlash >= 0 ? Math.max(f, a.deathFlash) : f;
      const fl = Math.max(0, 1 - (frame.time - a.flinchT0) / FLINCH.time);
      a.rig.lean.rotation.x = -FLINCH.lean * fl * fl;
      a.rig.lean.rotation.z = a.deathTilt;
    }
  }

  /** Writes the instanced parts of every figure in view, nearest first. */
  function drawFigures(time: number): void {
    for (const a of sorted) {
      if (a.type === 'player' || !a.onScreen || !a.rig.root.visible || isCloaked(a)) continue;
      a.kit?.animate(time, a.corpse ? 'dead' : a.rig.speedNow === 0 ? 'frozen' : 'live');
      a.rig.root.updateMatrixWorld(true);
      if (a.sciFiChassis) for (const part of a.sciFiChassis.parts) batches.push(part);
      if (a.weapon) pushNode(a.weapon);
      if (a.ornament?.visible) pushNode(a.ornament);
    }
    batches.end();
  }
  /** Plates and weapon of a cloaked enemy are gone; its body is left as a shimmer. */
  const isCloaked = (a: Actor) => !a.corpse && a.rig.mesh.userData.dissolve > CLOAK.partsAbove;
  function pushNode(node: THREE.Object3D): void {
    nodePart.key = node.name;
    nodePart.node = node;
    batches.push(nodePart satisfies FigurePart);
  }

  const applyDeathToActor = (entity: number, df: Readonly<DeathChoreographyFrame>): void => {
    const a = actors.get(entity);
    if (!a) return;
    const sk = (a.kind && a.kind !== 'drone' ? a.kind : 'standin') as SkinnedEnemy;
    const baseScale = figureScale(a.meshId, ENEMY_SIZE[sk] * (a.elite ? ELITE_SCALE : 1));
    const dissolveScale = a.bossVisual || a.sciFiChassis ? Math.max(0.05, df.ditherReveal) : 1;
    a.rig.root.position.set(a.x + df.jitterX, 0, a.z + df.jitterZ);
    a.rig.root.scale.set(
      baseScale * df.scaleX * dissolveScale,
      baseScale * df.scaleY * dissolveScale,
      baseScale * df.scaleZ * dissolveScale,
    );
    a.deathTilt = df.tiltRad;
    a.deathFlash = df.emissiveStrength;
    a.rig.lean.rotation.z = df.tiltRad;
    a.rig.mesh.userData.flash = df.emissiveStrength;
    a.rig.mesh.userData.dissolve = 1 - df.ditherReveal;
    if (a.ornament) {
      a.ornament.scale.setScalar(Math.max(0.05, df.ditherReveal));
      a.ornament.visible = df.ditherReveal > 0.02;
    }
    if (a.bossVisual || a.sciFiChassis) a.rig.root.visible = df.ditherReveal > 0.02;
  };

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
        if (playerActor) playerActor.dodgeAngle = e.angle;
      }
    }
  }

  function syncProvingDummies(s: Sim): void {
    if (s.level.theme !== 'hub') {
      if (provingDummies) {
        provingDummies.dispose();
        provingDummies = null;
      }
      provingSnapshot = null;
      provingLevel = null;
      return;
    }

    if (!provingDummies) {
      provingDummies = createProvingDummiesRig(group);
    } else if (provingDummies.group.parent !== group) {
      group.add(provingDummies.group);
    }
    provingDummies.group.visible = true;

    if (s.provingBay) {
      provingSnapshot = snapshotProvingBay(s.provingBay);
      provingLevel = s.level;
    } else if (provingLevel !== s.level || !provingSnapshot) {
      const center = resolveProvingBayCenter(s.level);
      const bay = createProvingBay({
        seed: s.level.seed,
        initialMode: 'single_standin',
        center,
      });
      provingSnapshot = snapshotProvingBay(bay);
      provingLevel = s.level;
    }

    provingDummies.sync(provingSnapshot);
  }

  function syncAct2AffixOverlays(s: Sim, frame: FrameInfo): void {
    const w = s.world;
    const pos = storeOf(w, Position);
    const prev = storeOf(w, PrevPosition);
    const en = storeOf(w, Enemy);
    const body = storeOf(w, Body);
    const metaMap = s.sector2EntityMeta;
    const alpha = frame.alpha;
    const t = Number.isFinite(frame.time) ? frame.time : 0;

    let rimCount = 0;
    let shieldCount = 0;
    let phaseCount = 0;

    const enemies = w.query(Enemy, Position);
    for (let i = 0; i < enemies.length; i++) {
      const ent = enemies[i] as unknown as number;
      const id = eid(ent);
      const kind = (en.kind[id] ?? 'standin') as EnemyKind;
      if (en.state[id] === 'dead') continue;

      const x1 = pos.x[id] ?? 0;
      const z1 = pos.z[id] ?? 0;
      const x = (prev.x[id] ?? x1) + (x1 - (prev.x[id] ?? x1)) * alpha;
      const z = (prev.z[id] ?? z1) + (z1 - (prev.z[id] ?? z1)) * alpha;
      const radius = body.radius[id] ?? 0.45;
      const elite = !!en.elite[id];

      const meta = metaMap?.[ent];
      const live = getEnemyLiveState(w, enemies[i] as Entity) as
        | Partial<{
            shieldPool: number;
            phasedActive: boolean;
            phaseWindowActive: boolean;
            act2Affixes: readonly string[];
          }>
        | undefined;

      const invulnTicks = kind === 'understudy' ? getBossInvulnTicks(w, enemies[i] as Entity) : 0;
      const isBossInvuln = invulnTicks > 0;

      if (isBossInvuln) {
        const pulse = 1 + 0.12 * Math.sin(t * 24);
        if (shieldCount < ACT2_OVERLAY_CAP) {
          const sScale = Math.max(1.5, radius * 1.45) * pulse;
          act2TmpPos.set(x, 1.25, z);
          act2TmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t * 1.8);
          act2TmpScale.set(sScale, sScale, sScale);
          act2TmpMatrix.compose(act2TmpPos, act2TmpQuat, act2TmpScale);
          act2ShieldBatch.setMatrixAt(shieldCount, act2TmpMatrix);
          act2TmpColor.setHex(0x18e0d0);
          act2ShieldBatch.setColorAt(shieldCount, act2TmpColor);
          shieldCount++;
        }
        if (phaseCount < ACT2_OVERLAY_CAP) {
          const pScale = Math.max(1.4, radius * 1.35);
          act2TmpPos.set(x, 1.15, z);
          act2TmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -t * 2.2);
          act2TmpScale.set(pScale, 1.7, pScale);
          act2TmpMatrix.compose(act2TmpPos, act2TmpQuat, act2TmpScale);
          act2PhaseBatch.setMatrixAt(phaseCount, act2TmpMatrix);
          act2TmpColor.setHex(0x7a3cff);
          act2PhaseBatch.setColorAt(phaseCount, act2TmpColor);
          phaseCount++;
        }
        const actor = actors.get(ent);
        if (actor) {
          actor.rig.mesh.userData.flash = Math.max(
            Number(actor.rig.mesh.userData.flash ?? 0),
            0.45 + 0.35 * Math.sin(t * 28),
          );
          if (actor.bossVisual) {
            const em = 1.15 + 0.65 * Math.sin(t * 24);
            for (let mIdx = 0; mIdx < actor.bossVisual.meshes.length; mIdx++) {
              const m = actor.bossVisual.meshes[mIdx];
              const mat = m?.material as THREE.MeshStandardNodeMaterial | undefined;
              if (mat && typeof mat.emissiveIntensity === 'number') {
                mat.emissiveIntensity = em;
              }
            }
          }
        }
      } else if (kind === 'understudy') {
        const actor = actors.get(ent);
        if (actor?.bossVisual) {
          for (let mIdx = 0; mIdx < actor.bossVisual.meshes.length; mIdx++) {
            const m = actor.bossVisual.meshes[mIdx];
            const mat = m?.material as THREE.MeshStandardNodeMaterial | undefined;
            if (mat && typeof mat.emissiveIntensity === 'number' && mat.emissiveIntensity !== 1) {
              mat.emissiveIntensity = 1;
            }
          }
        }
      }

      const affixes = meta?.act2Affixes ?? live?.act2Affixes;
      if (!affixes || affixes.length === 0) continue;

      const primary = affixes[0];
      const rimHex =
        primary && primary in ACT2_AFFIX_RIM_COLORS
          ? ACT2_AFFIX_RIM_COLORS[primary as keyof typeof ACT2_AFFIX_RIM_COLORS]
          : 0xffb347;

      if (rimCount < ACT2_OVERLAY_CAP) {
        const ringScale = Math.max(0.85, (radius / 0.42) * (elite ? 1.15 : 1.0));
        act2TmpPos.set(x, 0.08, z);
        act2TmpQuat.identity();
        act2TmpScale.set(ringScale, 1, ringScale);
        act2TmpMatrix.compose(act2TmpPos, act2TmpQuat, act2TmpScale);
        act2AffixRimBatch.setMatrixAt(rimCount, act2TmpMatrix);
        act2TmpColor.setHex(rimHex);
        act2AffixRimBatch.setColorAt(rimCount, act2TmpColor);
        rimCount++;
      }

      let hasShielded = false;
      let hasPhased = false;
      for (let j = 0; j < affixes.length; j++) {
        if (affixes[j] === 'shielded') hasShielded = true;
        else if (affixes[j] === 'phased') hasPhased = true;
      }

      if (
        hasShielded &&
        (live?.shieldPool === undefined || live.shieldPool > 0) &&
        shieldCount < ACT2_OVERLAY_CAP
      ) {
        const sScale = Math.max(0.85, radius * 1.65);
        act2TmpPos.set(x, 0.95, z);
        act2TmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t * 1.1 + id);
        act2TmpScale.set(sScale, sScale, sScale);
        act2TmpMatrix.compose(act2TmpPos, act2TmpQuat, act2TmpScale);
        act2ShieldBatch.setMatrixAt(shieldCount, act2TmpMatrix);
        act2TmpColor.setHex(ACT2_AFFIX_RIM_COLORS.shielded);
        act2ShieldBatch.setColorAt(shieldCount, act2TmpColor);
        shieldCount++;
      }

      if (hasPhased) {
        const windowActive =
          live?.phasedActive ??
          live?.phaseWindowActive ??
          isAct2PhaseWindowActive(ACT2_AFFIX_DEFS.phased, frame.tick);
        if (windowActive && phaseCount < ACT2_OVERLAY_CAP) {
          const pScale = Math.max(0.75, radius * 1.35);
          act2TmpPos.set(x, 0.9, z);
          act2TmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -t * 1.9 + id);
          act2TmpScale.set(pScale, 1, pScale);
          act2TmpMatrix.compose(act2TmpPos, act2TmpQuat, act2TmpScale);
          act2PhaseBatch.setMatrixAt(phaseCount, act2TmpMatrix);
          act2TmpColor.setHex(ACT2_AFFIX_RIM_COLORS.phased);
          act2PhaseBatch.setColorAt(phaseCount, act2TmpColor);
          phaseCount++;

          const actor = actors.get(ent);
          if (actor) {
            actor.rig.mesh.userData.flash = Math.max(
              Number(actor.rig.mesh.userData.flash ?? 0),
              0.28 + 0.16 * Math.sin(t * 18),
            );
          }
        }
      }
    }

    act2AffixRimBatch.count = rimCount;
    act2AffixRimBatch.visible = rimCount > 0;
    if (rimCount > 0) {
      act2AffixRimBatch.instanceMatrix.needsUpdate = true;
      if (act2AffixRimBatch.instanceColor) act2AffixRimBatch.instanceColor.needsUpdate = true;
    }

    act2ShieldBatch.count = shieldCount;
    act2ShieldBatch.visible = shieldCount > 0;
    if (shieldCount > 0) {
      act2ShieldBatch.instanceMatrix.needsUpdate = true;
      if (act2ShieldBatch.instanceColor) act2ShieldBatch.instanceColor.needsUpdate = true;
    }

    act2PhaseBatch.count = phaseCount;
    act2PhaseBatch.visible = phaseCount > 0;
    if (phaseCount > 0) {
      act2PhaseBatch.instanceMatrix.needsUpdate = true;
      if (act2PhaseBatch.instanceColor) act2PhaseBatch.instanceColor.needsUpdate = true;
    }
  }

  function itemName(ent: number): string {
    const dr = storeOf(sim.world, Drop);
    const it = dr.item[eid(ent)] as { name?: string } | null | undefined;
    return it?.name ?? UNNAMED_ITEM;
  }

  return {
    group,
    ready,
    prepareBoss,
    async prepare(s: Sim) {
      await ready;
      if (!disposed) await kits.prepare(resolveTileset(s.level).id);
    },
    feedbackOptions,
    update(s: Sim, events: readonly SimEvent[], frame: FrameInfo): void {
      if (disposed) return;
      sim = s;
      viewTime.value = frame.time;
      cam.update(ctx.camera);
      let levelChanged = s.level !== level;
      for (const e of events) if (e.type === 'level') levelChanged = true;
      if (loaded && levelChanged) {
        clearAll();
        level = s.level;
        activeBossSpec = bossSpecForTileset(resolveTileset(s.level).id);
        if (s.level.spawns.some((sp) => sp.kind === 'understudy')) {
          void requestBossTemplate(activeBossSpec);
        }
        buildCast();
      } else if (levelChanged) {
        fx.clear();
        labels.clear();
      }
      if (loaded) {
        onEvents(events, frame);
        syncEntities(s, frame);
        syncAct2AffixOverlays(s, frame);
        runMixers(frame);
        afterimages?.update(
          playerActor?.rig ?? null,
          playerActor ? storeOf(s.world, Player).state[eid(playerActor.ent)] === 'dodge' : false,
          frame.tick,
          frame.time,
        );
      }
      fx.setReducedMotion(ctx.reducedMotion, ctx.reduceFlashing);
      fx.setBossArchetype(BOSS_DEATH_ARCHETYPE_BY_MODEL[activeBossSpec.id] ?? 'ochre_sovereign');
      fx.onEvents(events, frame.time, lookup);
      fx.syncLiveBossState(s, frame.time);
      fx.setWorldTextEnabled(ctx.combatText ?? true);
      fx.update(s, frame.alpha, frame.time, frame.dt, cam);
      batches.begin();
      drones.update(s, frame.alpha, frame.time, frame.focus.x, frame.focus.z, CROWD.hideDistance);
      if (loaded) {
        fx.forEachActiveDeath(applyDeathToActor);
        drawFigures(frame.time);
      }
      syncProvingDummies(s);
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
      for (const [id, mc] of merged) m[id] = { sourceMeshes: mc.sourceMeshes, triangles: mc.triangles };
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
        provingDummies: provingDummies?.visibleCount() ?? 0,
        activeDeaths: fx.activeDeathCount,
        playerClip: playerActor?.rig.current ?? '',
        playerWeapon: playerActor?.weaponKey ?? '',
        merged: m,
      };
    },
    dispose(): void {
      disposed = true;
      for (const a of actors.values()) {
        if (a.weapon) a.weapon.removeFromParent();
        if (a.ornament) a.ornament.removeFromParent();
        detachBossVisual(a);
        a.bossSpec = null;
        a.heroVisual?.dispose();
        a.sciFiChassis?.dispose();
        a.rig.dispose();
      }
      actors.clear();
      resolvedBossTemplates.clear();
      pendingBossLoads.clear();
      disposeBossModelCache();
      pool.dispose();
      playerGlowRig.dispose();
      fx.dispose();
      drones.dispose();
      act2AffixRimBatch.dispose();
      act2ShieldBatch.dispose();
      act2PhaseBatch.dispose();
      act2RimGeo.dispose();
      act2RimMat.dispose();
      act2ShieldGeo.dispose();
      act2ShieldMat.dispose();
      act2PhaseGeo.dispose();
      act2PhaseMat.dispose();
      provingDummies?.dispose();
      provingDummies = null;
      provingSnapshot = null;
      provingLevel = null;
      disposeSharedProvingDummyCache();
      disposeSharedWeaponCache();
      disposeSharedHubNpcCache();
      afterimages?.dispose();
      weapons.dispose();
      ornaments.dispose();
      kits.dispose();
      batches.dispose();
      disposeChassis();
      for (const mc of merged.values()) {
        mc.geometry.dispose();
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
}

function byDistance(a: { dist2: number; type: string }, b: { dist2: number; type: string }): number {
  if (a.type === 'player') return -1;
  if (b.type === 'player') return 1;
  return a.dist2 - b.dist2;
}
