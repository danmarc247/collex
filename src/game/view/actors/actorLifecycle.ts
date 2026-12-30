import type * as THREE from 'three/webgpu';
import type { CharacterId } from '../../../engine/assets/manifest';
import { dropDrawn } from '../../../engine/forgetDrawn';
import { setNeverDrawn } from '../../../engine/warmup';
import type { EnemyKind } from '../../../sim/level';
import type { Sim } from '../../../sim/world/sim';
import { hash01 } from '../fx/shared';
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
import { castFor } from './cast';
import { CharacterRig, type RigPool } from './character';
import { attachSciFiChassis } from './enemyMesh';
import type { EnemyKits } from './kits';
import { isLean } from './kits/table';
import type { OrnamentLibrary } from './ornaments';
import { initActorUserData } from './rematerial';
import type { MergedCharacter } from './rig';
import type { Role } from './roles';
import { CROWD, ENEMY_SIZE, figureSize, PLAYER_HEIGHT } from './tuning';
import type { WeaponLibrary } from './weapons';

interface ActorResources {
  group: THREE.Group;
  actors: Map<number, Actor>;
  roster: ActorRoster;
  /** Every prepared character by `rigKey`. */
  merged: ReadonlyMap<string, MergedCharacter>;
  materials: ReadonlyMap<Role, THREE.MeshStandardNodeMaterial>;
  pool: RigPool;
  ornaments: OrnamentLibrary;
  weapons: WeaponLibrary;
  kits: EnemyKits;
  currentSim(): Sim;
}

export function createActorLifecycle({
  group,
  actors,
  roster,
  merged,
  materials,
  pool,
  ornaments,
  weapons,
  kits,
  currentSim,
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
    if (a.ornament) {
      dropDrawn(a.ornament);
      a.ornament = null;
    }
    if (a.weapon) {
      dropDrawn(a.weapon);
      a.weapon = null;
    }
    a.weaponKey = '';
    setNeverDrawn(a.rig.mesh, true);

    const rigScale = figureScale(a.meshId, ENEMY_SIZE.understudy);
    a.bossVisual = createBossFigure(template, a.rig, rigScale, a.castingShadow);
    a.height = drawnBossHeight(template.spec, a.elite);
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

  const warmup = createBossWarmup(group, (spec, tpl) => {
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

  function acquire(key: string, role: Role): CharacterRig {
    const mat = materials.get(role) as THREE.Material;
    const rig = pool.acquire(key, () => new CharacterRig(merged.get(key) as MergedCharacter, mat));
    rig.mesh.material = mat;
    setNeverDrawn(rig.mesh, false);
    initActorUserData(rig.mesh);
    rig.mesh.castShadow = false;
    rig.mesh.receiveShadow = false;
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
    if (a.heroVisual) {
      a.heroVisual.dispose();
      a.heroVisual = null;
    }
    if (a.sciFiChassis) {
      a.sciFiChassis.dispose();
      a.sciFiChassis = null;
      a.kit = null;
    }
    setNeverDrawn(a.rig.mesh, false);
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
  ): Actor {
    const kitId = kind ? kits.kitOf(currentSim(), ent, kind) : null;
    const key = rigKey(meshId, isLean(kitId));
    const rig = acquire(key, role);
    const s = figureScale(meshId, sizeMul);
    rig.root.scale.setScalar(s);
    const seed = hash01(ent);
    rig.loopPhase = type === 'player' ? 0 : seed;
    const kit = kitId ? kits.attach(rig, kitId, seed) : null;
    const sciFiChassis = kit ?? (type !== 'player' ? attachSciFiChassis(rig, kind ?? 'cast') : null);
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
      const a = newActor(key, 'cast', c.role, meshId, null, 1);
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
