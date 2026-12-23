/**
 * Actors view: draws everything that moves. The player, skinned enemies, drones, hub vendors and
 * extras, weapon props, dodge afterimages, and (through ../fx) projectiles, loot with beams,
 * telegraphs, swing trails, particles, shock rings and light flashes. It also produces HUD labels.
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
import type { SimEvent } from '../../../sim/events';
import type { EnemyKind } from '../../../sim/level';
import type { Sim } from '../../../sim/sim';
import { Corpse, Drop, Enemy, Player } from '../../../sim/traits';
import type { FeedbackOptions, FloatTextEntry, LootLabelEntry } from '../../contracts';
import { type ActorLookup, Fx } from '../fx';
import type { BossDeathArchetype } from '../fx/deathChoreography';
import { CameraBasis, eid, storeOf, viewTime } from '../fx/shared';
import { resolveTileset } from '../level/tilesets';
import type { FrameInfo, View, ViewContext } from '../types';
import { createWallOutlines } from '../wallVisibility/outlines';
import { createActorLifecycle } from './actorLifecycle';
import { type Actor, type ActorRoster, ENEMY_WEAPON_KEY } from './actorState';
import { createActorSync } from './actorSync';
import type { ActorsDebug } from './actorsDebug';
import { createAffixOverlays } from './affixOverlays';
import { Afterimages } from './afterimage';
import { enemyClips } from './anim-table';
import { type BossArchetypeId, bossSpecForTileset, loadBossModel } from './bossModels';
import { CharacterRig, RigPool } from './character';
import { CloakView } from './cloak';
import { createCrowdDraw } from './crowdDraw';
import { Drones } from './drones';
import { addChassisBatches } from './enemyMesh';
import { FigureBatches } from './figureBatches';
import { disposeSharedHubNpcCache } from './hubNpcView';
import { EnemyKits } from './kits';
import { Labels } from './labels';
import { BOSS_CROWN, createOrnamentLibrary, ELITE_FILIGREE } from './ornaments';
import { createPlayerGlowRig } from './playerGlow';
import { createPropMaterial } from './prop-geo';
import { createProvingDisplay } from './provingDisplay';
import { createActorMaterial, createGhostMaterial } from './rematerial';
import { type MergedCharacter, mergeCharacter } from './rig';
import type { Role } from './roles';
import { UNNAMED_ITEM } from './strings';
import { AFTERIMAGE, CROWD, ENEMY_MESH } from './tuning';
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

const ALL_CHARACTERS = Object.keys(CHARACTERS) as CharacterId[];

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
  fx.drops.loot = ctx.loot;
  group.add(fx.group);
  const cloaks = new CloakView();
  const drones = new Drones(96, cloaks);
  group.add(drones.mesh);

  const actors = new Map<number, Actor>();
  const overlays = createAffixOverlays(group, ctx, actors);
  const playerGlowRig = createPlayerGlowRig(group);
  playerGlowRig.light.visible = false;
  const labels = new Labels();
  const labelSize = new THREE.Vector2();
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
  const outlines = createWallOutlines(group, batches, drones.mesh.geometry, fx.decalsAlpha);
  const kits = new EnemyKits(batches, FIGURE_CAP, (clips) => {
    const runner = merged.get(ENEMY_MESH.runner);
    for (const c of clips) runner?.clips.set(c.name, c);
    for (const rig of pool.waiting(ENEMY_MESH.runner)) rig.bindClips(clips.map((c) => c.name));
  });
  drones.kits = kits;
  const cam = new CameraBasis();
  const merged = new Map<CharacterId, MergedCharacter>();
  const materials = new Map<Role, THREE.MeshStandardNodeMaterial>();
  const ghostMaterial = createGhostMaterial(AFTERIMAGE.color);
  let afterimages: Afterimages | null = null;
  let loaded = false;
  let disposed = false;
  let level: Sim['level'] | null = null;

  const roster: ActorRoster = {
    frameNo: 0,
    activeBossSpec: bossSpecForTileset(resolveTileset(sim.level).id),
    castKeys: [],
    playerActor: null,
  };
  const proving = createProvingDisplay(group);
  const { sorted, drawFigures, runMixers, applyDeathToActor } = createCrowdDraw(ctx, group, actors, batches);

  const lifecycle = createActorLifecycle({
    group,
    actors,
    roster,
    merged,
    materials,
    pool,
    ornaments,
    weapons,
    kits,
    currentSim: () => sim,
  });
  const { prepareBoss, requestBossTemplate, release, buildCast } = lifecycle;
  const ready = (async () => {
    const initialBossSpec = roster.activeBossSpec;
    const shouldPreloadBoss =
      sim.level.spawns.some((sp) => sp.kind === 'understudy') || hasUnderstudyEntity(sim.world);
    const [templates, initialBossTemplate] = await Promise.all([
      Promise.all(ALL_CHARACTERS.map((id) => loadCharacter(id, 'core'))),
      shouldPreloadBoss ? loadBossModel(initialBossSpec) : Promise.resolve(null),
    ]);
    if (disposed) return;
    if (shouldPreloadBoss) {
      lifecycle.rememberBoss(initialBossSpec, initialBossTemplate);
    }
    ALL_CHARACTERS.forEach((id, i) => {
      merged.set(id, mergeCharacter(templates[i] as NonNullable<(typeof templates)[number]>, id));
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

  function clearAll(): void {
    for (const a of actors.values()) release(a);
    actors.clear();
    roster.castKeys = [];
    fx.clear();
    labels.clear();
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

  const { syncEntities, onEvents } = createActorSync({
    ctx,
    actors,
    roster,
    lookup,
    fx,
    cloaks,
    ornaments,
    playerGlowRig,
    lifecycle,
  });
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
      if (!disposed) fx.worldText.prepare(ctx.renderer);
      if (!disposed) await kits.prepare(resolveTileset(s.level).id);
    },
    feedbackOptions,
    update(s: Sim, events: readonly SimEvent[], frame: FrameInfo): void {
      if (disposed) return;
      sim = s;
      cloaks.update(s, frame.dt);
      viewTime.value = frame.time;
      cam.update(ctx.camera);
      let levelChanged = s.level !== level;
      for (const e of events) if (e.type === 'level') levelChanged = true;
      if (loaded && levelChanged) {
        clearAll();
        level = s.level;
        roster.activeBossSpec = bossSpecForTileset(resolveTileset(s.level).id);
        if (s.level.spawns.some((sp) => sp.kind === 'understudy'))
          void requestBossTemplate(roster.activeBossSpec);
        buildCast();
      } else if (levelChanged) {
        fx.clear();
        labels.clear();
      }
      if (loaded) {
        onEvents(events, frame);
        syncEntities(s, frame);
        overlays.sync(s, frame);
        runMixers(frame, roster.frameNo);
        afterimages?.update(
          roster.playerActor?.rig ?? null,
          roster.playerActor
            ? storeOf(s.world, Player).state[eid(roster.playerActor.ent)] === 'dodge' ||
                ctx.effectPreview?.dodging(frame.tick) === true
            : false,
          frame.tick,
          frame.time,
        );
      }
      fx.setReducedMotion(ctx.reducedMotion, ctx.reduceFlashing);
      fx.setBossArchetype(BOSS_DEATH_ARCHETYPE_BY_MODEL[roster.activeBossSpec.id] ?? 'ochre_sovereign');
      fx.setWorldTextEnabled(ctx.combatText ?? true);
      fx.onEvents(events, frame.time, lookup, frame.damagePrefix);
      ctx.effectPreview?.draw(fx, { tick: frame.tick, time: frame.time, lookup });
      fx.syncLiveBossState(s, frame.time);
      fx.update(s, frame.alpha, frame.time, frame.dt, cam);
      batches.begin();
      const behind = outlines.begin(s.level, ctx.camera.position);
      drones.update(s, frame.alpha, frame.time, frame.focus.x, frame.focus.z, CROWD.hideDistance, behind);
      if (loaded) {
        fx.forEachActiveDeath(applyDeathToActor);
        drawFigures(frame.time);
      }
      behind?.finish(s, sorted);
      proving.sync(s);
      labels.onEvents(events, frame.time, lookup.player);
      const { x: wpx, y: hpx } = ctx.renderer.getSize(labelSize);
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
        provingDummies: proving.visibleCount(),
        activeDeaths: fx.activeDeathCount,
        playerClip: roster.playerActor?.rig.current ?? '',
        playerWeapon: roster.playerActor?.weaponKey ?? '',
        merged: m,
      };
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      sorted.length = 0;
      lifecycle.dispose();
      pool.dispose();
      playerGlowRig.dispose();
      fx.dispose();
      drones.dispose();

      overlays.dispose();
      outlines.dispose();
      proving.dispose();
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
