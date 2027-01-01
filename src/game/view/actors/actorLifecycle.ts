import type * as THREE from 'three/webgpu';
import type { CharacterId } from '../../../engine/assets/manifest';
import { dropDrawn } from '../../../engine/forgetDrawn';
import type { EnemyKind } from '../../../sim/level';
import type { Sim } from '../../../sim/world/sim';
import { trackEntryAsset } from '../entryAssets';
import { hash01 } from '../fx/shared';
import { resolveTileset } from '../level/tilesets';
import { type Actor, type ActorRoster, type ActorType, figureScale, rigKey } from './actorState';
import type { SkinnedEnemy } from './anim-table';
import { asleepClipFor } from './animate';
import { createBossFigure } from './bossFigure';
import {
  type BossArchetypeId,
  type BossModelSpec,
  type BossModelTemplate,
  disposeBossModelCache,
  drawnBossHeight,
  loadBossModel,
} from './bossModels';
import { createBossWarmup } from './bossWarmup';
import { smallerOf } from './bossWeight/smaller';
import { castFor } from './cast';
import { CharacterRig, type RigPool } from './character';
import { attachSciFiChassis } from './enemyMesh';
import type { EnemyKits } from './kits';
import { lookOf } from './kits/look';
import { isLean } from './kits/table';
import type { OrnamentLibrary } from './ornaments';
import { layered, reactionsFor } from './reactions/wiring';
import { type RigTemplate, resetFigureValues } from './rig';
import type { Role } from './roles';
import { lagOf } from './secondary/figures';
import { isStanceRole, Stance } from './stance';
import { tempoOf } from './stance/tempo';
import { CROWD, ENEMY_SIZE, figureSize, PLAYER_HEIGHT } from './tuning';
import type { WeaponLibrary } from './weapons';

interface ActorResources {
  group: THREE.Group;
  actors: Map<number, Actor>;
  roster: ActorRoster;
  /** Every prepared character by `rigKey`. */
  merged: ReadonlyMap<string, RigTemplate>;
  pool: RigPool;
  ornaments: OrnamentLibrary;
  weapons: WeaponLibrary;
  kits: EnemyKits;
  /** The low tiers draw bosses without maps. */
  compact: boolean;
  currentSim(): Sim;
  /** Whether reduced motion is on. */
  calm(): boolean;
}

export function createActorLifecycle({
  group,
  actors,
  roster,
  merged,
  pool,
  ornaments,
  weapons,
  kits,
  compact,
  currentSim,
  calm,
}: ActorResources) {
  let disposed = false;
  const resolvedBossTemplates = new Map<BossArchetypeId, BossModelTemplate | null>();
  const pendingBossLoads = new Set<BossArchetypeId>();
  function attachBossVisual(a: Actor, template: BossModelTemplate): void {
    if (a.bossVisual) return;
    if (a.sciFiChassis) {
      a.sciFiChassis.dispose();
      a.sciFiChassis = null;
    }
    // The boss of a Zone is known by its own body. The guard of a floor wears the same body and needs the mark.
    if (a.ornament && !a.elite) {
      dropDrawn(a.ornament);
      a.ornament = null;
    }
    if (a.weapon) {
      dropDrawn(a.weapon);
      a.weapon = null;
    }
    a.weaponKey = '';

    const rigScale = figureScale(a.meshId, ENEMY_SIZE.understudy);
    a.bossVisual = createBossFigure(template, a.rig, rigScale, a.castingShadow, calm);
    a.height = drawnBossHeight(template.spec, a.elite);
    const sim = currentSim();
    const own = smallerOf(sim.sector2EntityMeta?.[a.ent]?.archetypeId, resolveTileset(sim.level).id);
    if (own) a.bossVisual.motion.weight?.becomes(own);
  }

  function detachBossVisual(a: Actor): void {
    if (!a.bossVisual) return;
    a.bossVisual.dispose();
    a.bossVisual = null;
    a.height = PLAYER_HEIGHT * figureSize('understudy', a.elite);
  }

  function requestBossTemplate(spec: BossModelSpec): BossModelTemplate | null {
    if (resolvedBossTemplates.has(spec.id)) {
      return resolvedBossTemplates.get(spec.id) ?? null;
    }
    if (!pendingBossLoads.has(spec.id)) {
      pendingBossLoads.add(spec.id);
      trackEntryAsset(
        loadBossModel(spec, !compact).then((tpl) => {
          pendingBossLoads.delete(spec.id);
          if (disposed) return;
          resolvedBossTemplates.set(spec.id, tpl);
          if (!tpl) return;
          for (const a of actors.values()) {
            if (a.kind === 'understudy' && !a.bossVisual && a.bossSpec?.id === spec.id) {
              attachBossVisual(a, tpl);
            }
          }
        }),
      );
    }
    return null;
  }

  const warmup = createBossWarmup(
    group,
    (spec, tpl) => {
      if (!disposed) resolvedBossTemplates.set(spec.id, tpl);
      return !disposed;
    },
    !compact,
  );

  const zoneLook = () => lookOf(resolveTileset(currentSim().level).id);

  function syncBossVisual(a: Actor, spec: BossModelSpec): void {
    if (a.bossVisual) {
      if (a.bossVisual.spec.id === spec.id) return;
      detachBossVisual(a);
      if (!a.sciFiChassis) {
        a.sciFiChassis = attachSciFiChassis(a.rig, 'understudy', zoneLook());
      }
      if (!a.ornament && !a.corpse) {
        a.ornament = ornaments.leader();
        a.rig.root.add(a.ornament);
      }
    }
    a.bossSpec = spec;
    const tpl = requestBossTemplate(spec);
    if (tpl) attachBossVisual(a, tpl);
  }

  function acquire(key: string): CharacterRig {
    const rig = pool.acquire(key, () => new CharacterRig(merged.get(key) as RigTemplate));
    resetFigureValues(rig.mesh);
    rig.mesh.castShadow = false;
    group.add(rig.root);
    return rig;
  }

  function release(a: Actor): void {
    if (a.weapon) {
      dropDrawn(a.weapon);
      a.weapon = null;
    }
    if (a.ornament) {
      dropDrawn(a.ornament);
      a.ornament = null;
    }
    detachBossVisual(a);
    a.bossSpec = null;
    a.rig.afterUpdate = null;
    a.reactions?.release();
    a.reactions = a.floating = a.lag = null;
    if (a.stance) {
      a.stance.release();
      a.stance = null;
    }
    if (a.heroVisual) {
      a.heroVisual.dispose();
      a.heroVisual = null;
    }
    if (a.sciFiChassis) {
      a.sciFiChassis.dispose();
      a.sciFiChassis = null;
      a.kit = null;
    }
    a.deathTilt = 0;
    a.deathFlash = -1;
    a.deathFinished = false;
    pool.release(a.rigKey, a.rig);
    if (a === roster.playerActor) roster.playerActor = null;
  }

  function newActor(
    ent: number,
    type: ActorType,
    role: Role,
    meshId: CharacterId,
    kind: EnemyKind | null,
    sizeMul: number,
    crew?: number,
    costume?: string,
  ): Actor {
    const kitId = kind ? kits.kitOf(currentSim(), ent, kind) : (costume ?? null);
    const key = rigKey(meshId, isLean(kitId));
    const rig = acquire(key);
    const s = figureScale(meshId, sizeMul);
    rig.root.scale.setScalar(s);
    const seed = hash01(ent);
    rig.loopPhase = type === 'player' ? 0 : seed;
    const kit = kitId ? kits.attach(rig, kitId, seed) : null;
    const sciFiChassis =
      kit ?? (type !== 'player' ? attachSciFiChassis(rig, kind ?? 'cast', zoneLook(), crew) : null);
    const upright = isStanceRole(kind) && isLean(kitId) && !kit?.flies;
    const stance = upright ? new Stance(rig, kind, seed, kit?.heavy, calm, tempoOf(kitId), kitId) : null;
    // Order of what moves the bones, each on top of the last: 1. the clip (mixer), 2. the stance (stance/), 3. reactions
    // to hits, deaths and entrances (reactions/). Layers over the stance belong between its `update` and `seal`; they find
    // the stance of this frame alone. Hanging parts (secondary/) move no bones, they swing in the vertex shader.
    const { reactions, floating } = reactionsFor(rig, kind, seed, upright, kit?.flies ?? false, calm, kitId);
    rig.afterUpdate = layered(rig, stance, reactions);
    return {
      ent,
      type,
      role,
      meshId,
      rigKey: key,
      rig,
      kind,
      elite: false,
      size: 1,
      height: PLAYER_HEIGHT * sizeMul,
      seed,
      weaponKey: '',
      weapon: null,
      ornament: null,
      sciFiChassis,
      kit,
      stance,
      reactions,
      floating,
      lag: lagOf(rig, kit),
      tilt: kit?.flies ? { pitch: 0, roll: 0, lift: 0 } : null,
      ailments: 0,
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
    if (a.weapon) dropDrawn(a.weapon);
    a.weapon = null;
    a.weaponKey = key;
    if (!key || !a.rig.handR) return;
    a.weapon =
      a.type === 'player'
        ? weapons.attach(key, a.rig.handR, sizeMul)
        : weapons.attachNode(key, a.rig.handR, sizeMul);
    if (a.weapon) a.weapon.castShadow = a.castingShadow;
  }

  function buildCast(): void {
    const cast = castFor(currentSim().level);
    roster.castKeys = [];
    cast.forEach((c, i) => {
      const key = -1 - i;
      const meshId: CharacterId = c.role === 'actor' ? 'actor' : (c.role as CharacterId);
      const a = newActor(
        key,
        'cast',
        c.role,
        meshId,
        null,
        c.crew === undefined ? 1 : 0.91 + i * 0.035,
        c.crew,
        c.costume,
      );
      a.cast = c;
      a.x = c.x;
      a.z = c.z;
      a.rig.root.position.set(c.x, 0, c.z);
      a.rig.root.rotation.y = c.angle;
      actors.set(key, a);
      roster.castKeys.push(key);
    });
  }

  return {
    prepareBoss: warmup.prepare,
    syncBossVisual,
    requestBossTemplate,
    release,
    newActor,
    setWeapon,
    buildCast,
    rememberBoss(spec: BossModelSpec, template: BossModelTemplate | null) {
      resolvedBossTemplates.set(spec.id, template);
    },
    dispose() {
      disposed = true;
      warmup.dispose();
      for (const a of actors.values()) {
        if (a.weapon) dropDrawn(a.weapon);
        if (a.ornament) dropDrawn(a.ornament);
        detachBossVisual(a);
        a.bossSpec = null;
        a.heroVisual?.dispose();
        a.sciFiChassis?.dispose();
        a.rig.dispose();
      }
      actors.clear();
      roster.playerActor = null;
      roster.castKeys.length = 0;
      resolvedBossTemplates.clear();
      pendingBossLoads.clear();
      disposeBossModelCache();
    },
  };
}
export type ActorLifecycle = ReturnType<typeof createActorLifecycle>;
