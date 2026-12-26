import * as THREE from 'three/webgpu';
import { loadCharacter } from '../../../engine/assets/loader';
import { CHARACTERS, type CharacterId } from '../../../engine/assets/manifest';
import { observedEnemy, observeWorld } from '../../../sim/observations';
import type { SimEvent } from '../../../sim/world/events';
import type { Sim } from '../../../sim/world/sim';
import type { FeedbackOptions, FloatTextEntry, LootLabelEntry } from '../../contracts';
import { type ActorLookup, Fx } from '../fx';
import type { BossDeathArchetype } from '../fx/deathChoreography';
import { CameraBasis, viewTime } from '../fx/shared';
import { resolveTileset } from '../level/tilesets';
import type { FrameInfo, View, ViewContext } from '../types';
import { WallOutlines } from '../wallVisibility/outlines';
import { createActorLifecycle } from './actorLifecycle';
import { type Actor, type ActorRoster, ENEMY_WEAPON_KEY } from './actorState';
import { createActorSync } from './actorSync';
import type { ActorsDebug } from './actorsDebug';
import { createAffixOverlays } from './affixOverlays';
import { Afterimages, isAfterimageTier } from './afterimage';
import { ailmentTime } from './ailmentSurface';
import { enemyClips } from './anim-table';
import { type BossArchetypeId, bossSpecForTileset, loadBossModel } from './bossModels';
import { releaseBossWarmup } from './bossWarmup';
import { CharacterRig, RigPool } from './character';
import { CloakView } from './cloak';
import { createCrowdDraw } from './crowdDraw';
import { Drones } from './drones';
import { addChassisBatches } from './enemyMesh';
import { FigureBatches } from './figureBatches';
import { setWhiteFloor } from './hitTone';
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
import { createSupportGear } from './supportGear';
import { AFTERIMAGE, CROWD, ENEMY_MESH } from './tuning';
import { acquireSharedWeaponCache, releaseSharedWeaponCache } from './weaponMounts';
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

function hasUnderstudyEntity(sim: Sim): boolean {
  const frame = observeWorld(sim);
  return (
    frame.enemies.some((e) => e.enemy.kind === 'understudy') ||
    frame.corpses.some((c) => c.corpse.kind === 'understudy')
  );
}

export function createActorsView(ctx: ViewContext, sim: Sim): ActorsView {
  const group = new THREE.Group();
  group.name = 'actors';
  ctx.scene.add(group);
  acquireSharedWeaponCache();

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
  // Keep light.visible = true permanently to avoid TSL light-count shader recompiles; dim via intensity.
  playerGlowRig.light.intensity = 0;
  const labels = new Labels();
  const labelSize = new THREE.Vector2();
  let labelsDirty = false;
  let lastLabelTime = 0;
  let lastLabelFocusX = 0;
  let lastLabelFocusZ = 0;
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
  const supportGear = createSupportGear(batches, ornaments.material, FIGURE_CAP);
  const compact = ctx.quality.tier === 'low' || ctx.quality.tier === 'minimal';
  const outlines = new WallOutlines(group, {
    batches,
    compactOutlines: compact,
    droneGeometry: drones.mesh.geometry,
    markers: fx.decalsAlpha,
    bossLines: fx.bossTelegraphs.lines,
  });
  const kits = new EnemyKits(
    batches,
    FIGURE_CAP,
    (clips) => {
      const runner = merged.get(ENEMY_MESH.runner);
      runner?.addClips?.(clips);
      for (const rig of pool.waiting(ENEMY_MESH.runner)) rig.bindClips(clips.map((c) => c.name));
    },
    !compact,
  );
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
  const crowd = createCrowdDraw(ctx, group, actors, batches);
  const { sorted, drawFigures, runMixers, applyDeathToActor, remainingShadows } = crowd;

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
      sim.level.spawns.some((sp) => sp.kind === 'understudy') || hasUnderstudyEntity(sim);
    const [templates, initialBossTemplate] = await Promise.all([
      Promise.all(ALL_CHARACTERS.map((id) => loadCharacter(id, 'core'))),
      shouldPreloadBoss ? loadBossModel(initialBossSpec) : Promise.resolve(null),
    ]);
    if (disposed) return;
    if (shouldPreloadBoss) lifecycle.rememberBoss(initialBossSpec, initialBossTemplate);
    ALL_CHARACTERS.forEach((id, i) => {
      const compactCrowd = id === 'standin' || id === 'runner' || id === 'enforcer' || id === 'heretic';
      merged.set(
        id,
        mergeCharacter(templates[i] as NonNullable<(typeof templates)[number]>, id, compactCrowd),
      );
    });
    const mapOf = (id: CharacterId) => merged.get(id)?.map ?? null;
    const roleMesh: Record<Role, CharacterId> = {
      player: 'auditor',
      standin: 'standin',
      runner: 'runner',
      enforcer: 'enforcer',
      heretic: 'heretic',
      understudy: 'enforcer',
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
    if (isAfterimageTier(ctx.quality.tier)) {
      afterimages = new Afterimages(
        merged.get('auditor') as MergedCharacter,
        ghostMaterial,
        ctx.quality.tier,
      );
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
    labelsDirty = false;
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
      return observedEnemy(observeWorld(sim), entity)?.enemy.kind ?? null;
    },
    canStrike(entity) {
      const st = observedEnemy(observeWorld(sim), entity)?.enemy.state;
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
    supportGear,
    playerGlowRig,
    lifecycle,
  });
  function itemName(ent: number): string {
    const it = observeWorld(sim).drops.find((d) => d.id === ent)?.drop.item;
    return it?.name ?? UNNAMED_ITEM;
  }

  function flushLabels(): void {
    if (!labelsDirty) return;
    labelsDirty = false;
    const { x: wpx, y: hpx } = ctx.renderer.getSize(labelSize);
    labels.update(
      lastLabelTime,
      ctx.camera,
      wpx,
      hpx,
      fx.drops.items,
      lastLabelFocusX,
      lastLabelFocusZ,
      itemName,
    );
  }

  return {
    group,
    ready,
    prepareBoss,
    async prepare(s: Sim) {
      await ready;
      if (disposed) return;
      fx.setWorldTextEnabled(ctx.combatText ?? true);
      await Promise.all([fx.worldText.prepare(ctx.renderer), kits.prepare(resolveTileset(s.level).id)]);
    },
    feedbackOptions,
    update(s: Sim, events: readonly SimEvent[], frame: FrameInfo): void {
      if (disposed) return;
      releaseBossWarmup(group);
      sim = s;
      cloaks.update(s, frame.dt);
      viewTime.value = frame.time;
      ailmentTime.value = ctx.reducedMotion || ctx.reduceFlashing ? 0 : frame.time;
      cam.update(ctx.camera);
      let levelChanged = s.level !== level;
      for (const e of events) if (e.type === 'level') levelChanged = true;
      if (levelChanged) setWhiteFloor(resolveTileset(s.level).whiteMode);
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
        labelsDirty = false;
      }
      if (loaded) {
        onEvents(events, frame);
        syncEntities(s, frame);
        overlays.sync(s, frame);
        runMixers(frame, roster.frameNo);
        const hero = observeWorld(s).players[0]?.player;
        const previewStep = ctx.effectPreview?.dodgeStep(frame.tick) ?? null;
        afterimages?.update(
          roster.playerActor?.rig ?? null,
          hero?.state === 'dodge' ? (hero.stateSteps ?? 0) : previewStep,
          frame.time,
        );
      }
      fx.setReducedMotion(ctx.reducedMotion, ctx.reduceFlashing);
      fx.setBossArchetype(BOSS_DEATH_ARCHETYPE_BY_MODEL[roster.activeBossSpec.id] ?? 'ochre_sovereign');
      fx.setWorldTextEnabled(ctx.combatText ?? true);
      lookup.stations = s.level.stations;
      fx.onEvents(events, frame.time, lookup, frame.damagePrefix);
      ctx.effectPreview?.draw(fx, { tick: frame.tick, time: frame.time, lookup });
      fx.syncLiveBossState(s, frame.time);
      fx.update(s, frame.alpha, frame.time, frame.dt, cam);
      batches.begin();
      outlines.begin(s.level, ctx.camera.position);
      drones.update(
        s,
        frame.alpha,
        frame.time,
        frame.focus.x,
        frame.focus.z,
        CROWD.hideDistance,
        outlines,
        Boolean(ctx.reducedMotion || ctx.reduceFlashing),
        remainingShadows(),
      );
      if (loaded) {
        fx.forEachActiveDeath(applyDeathToActor);
        drawFigures(frame.time);
      }
      outlines.finish(s, sorted);
      proving.sync(s, frame.focus);
      if (events.length > 0) labels.onEvents(events, frame.time, lookup.player);
      lastLabelTime = frame.time;
      lastLabelFocusX = frame.focus.x;
      lastLabelFocusZ = frame.focus.z;
      labelsDirty = true;
    },
    floats: () => {
      flushLabels();
      return labels.floats();
    },
    loot: () => {
      flushLabels();
      return labels.loot();
    },
    debug(): ActorsDebug {
      let enemies = 0;
      let corpses = 0;
      let cast = 0;
      for (const a of actors.values()) {
        if (a.type === 'enemy') {
          if (a.corpse) corpses++;
          else enemies++;
        }
        if (a.type === 'cast') cast++;
      }
      const m: ActorsDebug['merged'] = {};
      for (const [id, mc] of merged) m[id] = { sourceMeshes: mc.sourceMeshes, triangles: mc.triangles };
      return {
        actors: actors.size,
        enemies,
        corpses,
        cast,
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
      releaseSharedWeaponCache();
      disposeSharedHubNpcCache();
      afterimages?.dispose();
      weapons.dispose();
      ornaments.dispose();
      supportGear.dispose();
      kits.dispose();
      crowd.dispose();
      batches.dispose();
      disposeChassis();
      for (const mc of merged.values()) {
        if (mc.dispose) mc.dispose();
        else mc.geometry.dispose();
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
