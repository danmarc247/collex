/**
 * Level view: draws the static world of a level and everything that hangs in its air.
 *
 * Built from `sim.level` once per level (the game rebuilds it on the `level` event):
 *  - floor (one mesh per surface kind, wet layer, paint layer)       floor/
 *  - walls (merged, line-of-sight dither fade)                        walls/
 *  - props (one InstancedMesh per kind) and station landmarks         props/, stations/, kit/
 *  - light fixtures, real light pool, glow pools, reflection streaks  lights/
 *  - key light, hemisphere fill, fog, neon environment                lights/keyLight, atmosphere/
 *  - rain, splashes                                                   weather/
 *  - shafts, motes, halos, steam, litter, ground haze, gobos          air/
 * Every number lives in tuning.ts; per-tier switches in TIER. All animation runs on
 * FrameInfo.time/tick through shared uniforms (uniforms.ts): screenshots are deterministic.
 * Reads the simulation only; never writes to it.
 */
import * as THREE from 'three/webgpu';
import {
  COMMON_SURFACES,
  enforceAssetMemoryBudget,
  evictInactiveSectorAssets,
  loadPropModel,
  loadSurface,
  type SurfaceMaps,
  setActiveAssetScope,
} from '../../../engine/assets/loader';
import type { SurfaceId } from '../../../engine/assets/manifest';
import type { AssetScope } from '../../../engine/assets/memoryBudget';
import { stepDitherReveal } from '../../../engine/assets/streamQueue';
import { gameBus } from '../../../engine/bus';
import { buildMeshBvh, disposeMeshBvh } from '../../../engine/physics/bvh';
import { findSectorForTileset } from '../../../engine/sectors/manifests';
import type { SimEvent } from '../../../sim/events';
import { hexWorldBounds } from '../../../sim/hex';
import type { WeaponClass } from '../../../sim/items';
import type { WeaponRackState } from '../../../sim/items/weaponRack';
import type { PropKind } from '../../../sim/level';
import {
  createDebriefTracker,
  type DebriefBeaconsSnapshot,
  snapshotDebriefBeacons,
  syncDebriefsFromProgress,
} from '../../../sim/npc/hubProgression';
import {
  createHubRoutinesSim,
  type HubRoutineBarkEvent,
  type HubRoutinesSnapshot,
  stepHubRoutines,
} from '../../../sim/npc/hubRoutines';
import { type Sim, STEP } from '../../../sim/sim';
import { Inventory, IsPlayer, Position, Run } from '../../../sim/traits';
import { isGalleryZoneId } from '../../../sim/zones/galleryArena';
import { createHubNpcView, type HubNpcView } from '../actors/hubNpcView';
import type { FrameInfo, View, ViewContext } from '../types';
import { createGalleryLevelView } from '../zones/galleryLevelView';
import { createLitter } from './air/litter';
import { createMotes } from './air/motes';
import type { AirPart } from './air/shafts';
import { createSteam } from './air/steam';
import { createNeonEnvironment } from './atmosphere/environment';
import { applyAtmosphere } from './atmosphere/sky';
import { createTakramAtmosphere } from './atmosphere/takramAtmosphere';
import { createUndercity } from './atmosphere/undercity';
import { applyDitherReveal, type DitherRevealController } from './ditherReveal';
import { createFloorMask } from './floor/floorMask';
import { floorSurfaceFor } from './floor/floorSurfaces';
import { createFloor, type FloorPart } from './floor/floorView';
import { createFoundryHazardView, type FoundryHazardViewPart } from './foundryHazardView';
import {
  createFoundryHubLandmarksRig,
  createHubLandmarksRig,
  type FoundryHubLandmarksRig,
  type HubLandmarksRig,
  SECTOR_01_WING_COUNT,
} from './hubLandmarks';
import { createHubWeaponRackRig, type HubWeaponRackRig } from './hubWeaponRack';
import { createKitMaterial } from './kit/kitMaterial';
import { createFixtureMaterial } from './lights/fixtureMaterial';
import { createFixtures } from './lights/fixturesView';
import { computeFlickerLevels } from './lights/flickerLevels';
import { createGlowDecals } from './lights/glowDecals';
import { KeyLight, keyShadowReach } from './lights/keyLight';
import { LightPool } from './lights/lightPool';
import { PaintLayer } from './paint/paintLayer';
import { createPrologueMarkers, isPrologueCorridorLevel } from './prologueMarkers';
import { createProps, type PropOverride, type PropsPart } from './props/propsView';
import { propSpecsFor } from './props/tilesetProps';
import { createLandmarkAnchor, type LandmarkAnchorPart } from './stations/landmarkAnchor';
import { createPortalVortex } from './stations/portalVortex';
import { createStations, prefetchStationAssets, type StationsPart } from './stations/stationsView';
import { resolveTileset, type TilesetSpec } from './tilesets';
import { TIER } from './tuning';
import { createLevelUniforms, type LevelUniforms, syncUniforms } from './uniforms';
import { createWalls, type WallPart } from './walls/wallView';
import { createRain, type WeatherPart } from './weather/rain';
import { createSplashes } from './weather/splashes';

export interface LevelView extends View {
  readonly group: THREE.Group;
  /** Resolves when textures are loaded and materials compiled; the group is visible from then. */
  ready: Promise<void>;
  /**
   * lights: real three.js lights this view added (pool + key + fill); props: prop instances of
   * the level; propsDrawn: prop instances drawn this frame (in view or in shadow reach).
   */
  stats(): { lights: number; props: number; propsDrawn: number };
  /** The paint layer (texture of all splats); `paint.texture` can be sampled by other views. */
  readonly paint: PaintLayer;
  /** Shared uniforms (time, focus, azimuth, exitOpen) for effects that want to match the level. */
  readonly uniforms: LevelUniforms;
  /** This frame's flicker level per level light (index as in level.lights). */
  readonly lightLevels: Float32Array;
  /** Active regional hex tileset driving this level's architecture, atmosphere, and enemy look. */
  readonly tileset: TilesetSpec;
}

/** Selects the matched CC0 PBR wall surface scan for each regional tileset. */
export function wallSurfaceFor(tileset: TilesetSpec): SurfaceId {
  if (tileset.whiteMode) return 'ph_concrete_tiles';
  if (tileset.id === 'projection_sanctuary') return 'ph_extra_ribbed_concrete_wall';
  if (tileset.id === 'corroded_noir') return 'ph_b7_chipped_concrete';
  if (tileset.id === 'subdeck_media') return 'ph_b5_concrete_wall_007';
  if (tileset.id === 'cyanotype_vault') return 'acg_b6_Concrete033';
  if (
    tileset.wallMode === 'ferrofluid_iron' ||
    tileset.wallMode === 'amber_spore' ||
    tileset.wallMode === 'scanline_monolith'
  )
    return 'ph_metal_plate';
  if (tileset.wallMode === 'cad_wireframe' || tileset.wallMode === 'astrolabe_dark') return 'ph_antiskid';
  return 'ph_concrete_damaged';
}

/** Surface sets a level needs: its matched floor & wall scans and the kit detail sets. */
export function neededSets(tileset: TilesetSpec): SurfaceId[] {
  const sets = new Set<SurfaceId>([wallSurfaceFor(tileset), floorSurfaceFor(tileset), ...COMMON_SURFACES]);
  return [...sets].sort();
}

let activeSectorScope: AssetScope | null = null;

interface SimHubBridge {
  readonly hubRoutines?: HubRoutinesSnapshot;
  readonly debriefs?: DebriefBeaconsSnapshot;
  readonly weaponRack?: WeaponRackState;
  readonly telemetryWall?: { readonly wingsCleared: number; readonly bossDefeated: boolean };
}

interface OutpostHubMount {
  update(s: Sim, frame: FrameInfo): void;
  dispose(): void;
}

const EMPTY_ROUTINE_BARKS: readonly HubRoutineBarkEvent[] = Object.freeze([]);
const HUB_SHADOW_RADIUS_SQ = 13 * 13;

function collectShadowCasters(root: THREE.Object3D): THREE.Mesh[] {
  const casters: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.castShadow) {
      casters.push(obj);
    }
  });
  return casters;
}

function setShadowCasters(casters: readonly THREE.Mesh[], enabled: boolean): void {
  for (let i = 0; i < casters.length; i++) {
    const m = casters[i];
    if (m) m.castShadow = enabled;
  }
}

function createOutpostHubMount(ctx: ViewContext, group: THREE.Group, seed: number): OutpostHubMount {
  const landmarks: HubLandmarksRig = createHubLandmarksRig(group);
  const weaponRack: HubWeaponRackRig = createHubWeaponRackRig(group);
  const npcView: HubNpcView = createHubNpcView(group);

  const rackShadowCasters = collectShadowCasters(weaponRack.rackGroup);
  let rackShadowsEnabled = true;
  const slotShadowCasters = npcView.slots.map((slot) => collectShadowCasters(slot.bodyGroup));
  const slotShadowsEnabled = npcView.slots.map(() => true);

  const routinesSim = createHubRoutinesSim(seed);
  const baseDebriefs = createDebriefTracker();
  let lastDebriefRuns = -1;
  let lastDebriefDeaths = -1;
  let lastDebriefKnow = -1;
  let cachedDebriefs: DebriefBeaconsSnapshot = snapshotDebriefBeacons(baseDebriefs);

  const scratchUnlocked: Record<WeaponClass, boolean> = {
    halberd: false,
    baton: false,
    shotgun: false,
    rifle: false,
    proptool: false,
  };
  const scratchCalibration: Record<WeaponClass, number> = {
    halberd: 0,
    baton: 0,
    shotgun: 0,
    rifle: 0,
    proptool: 0,
  };
  const scratchRackState: WeaponRackState = {
    unlocked: scratchUnlocked,
    calibration: scratchCalibration,
  };
  const scratchPlayerPos = { x: 0, z: 0 };
  const mutableRoutinesSnap = {
    seed: routinesSim.seed,
    tick: routinesSim.tick,
    elapsedS: 0,
    shiftCycle: routinesSim.shiftCycle,
    npcs: routinesSim.npcs as unknown as HubRoutinesSnapshot['npcs'],
    recentBarks: EMPTY_ROUTINE_BARKS,
  };
  let lastRoutineTick = -1;

  return {
    update(s: Sim, frame: FrameInfo) {
      const bridge = s as Sim & SimHubBridge;
      const run = s.world.get(Run);
      const sectorsCleared = run?.sectorsCleared ?? 0;
      const deaths = run?.deaths ?? 0;
      const know = run?.friction ?? 0;

      const wingsCleared =
        bridge.telemetryWall?.wingsCleared ?? Math.min(SECTOR_01_WING_COUNT, sectorsCleared);
      const bossDefeated = bridge.telemetryWall?.bossDefeated ?? sectorsCleared >= SECTOR_01_WING_COUNT;
      landmarks.syncDiorama(wingsCleared, bossDefeated, frame.dt, ctx.reduceFlashing);

      const playerEntity = s.world.queryFirst(IsPlayer, Position);
      const playerPosComp = playerEntity?.get(Position);
      scratchPlayerPos.x = playerPosComp ? playerPosComp.x : frame.focus.x;
      scratchPlayerPos.z = playerPosComp ? playerPosComp.z : frame.focus.z;

      let rackState = bridge.weaponRack;
      if (!rackState) {
        scratchUnlocked.halberd = false;
        scratchUnlocked.baton = false;
        scratchUnlocked.shotgun = false;
        scratchUnlocked.rifle = false;
        scratchUnlocked.proptool = false;
        scratchCalibration.halberd = 0;
        scratchCalibration.baton = 0;
        scratchCalibration.shotgun = 0;
        scratchCalibration.rifle = 0;
        scratchCalibration.proptool = 0;

        const inv = s.world.get(Inventory);
        if (inv) {
          const equipped = inv.equipped.weapon;
          if (equipped?.weaponClass) {
            const wc = equipped.weaponClass;
            scratchUnlocked[wc] = true;
            if (equipped.calibration > scratchCalibration[wc]) {
              scratchCalibration[wc] = equipped.calibration;
            }
          }
          for (let i = 0; i < inv.items.length; i++) {
            const item = inv.items[i];
            if (item?.kind !== 'weapon' || !item.weaponClass) continue;
            const wc = item.weaponClass;
            scratchUnlocked[wc] = true;
            if (item.calibration > scratchCalibration[wc]) {
              scratchCalibration[wc] = item.calibration;
            }
          }
        }
        rackState = scratchRackState;
      }
      weaponRack.sync(rackState, scratchPlayerPos, frame.time * 2.4);
      const rackDx = weaponRack.rackGroup.position.x - frame.focus.x;
      const rackDz = weaponRack.rackGroup.position.z - frame.focus.z;
      const wantRackShadows = rackDx * rackDx + rackDz * rackDz <= HUB_SHADOW_RADIUS_SQ;
      if (wantRackShadows !== rackShadowsEnabled) {
        rackShadowsEnabled = wantRackShadows;
        setShadowCasters(rackShadowCasters, wantRackShadows);
      }

      let routinesSnap = bridge.hubRoutines;
      if (!routinesSnap) {
        if (frame.tick !== lastRoutineTick) {
          lastRoutineTick = frame.tick;
          stepHubRoutines(routinesSim, {
            playerX: scratchPlayerPos.x,
            playerZ: scratchPlayerPos.z,
            dt: STEP,
            know,
          });
          mutableRoutinesSnap.tick = routinesSim.tick;
          mutableRoutinesSnap.elapsedS = routinesSim.tick * STEP;
          mutableRoutinesSnap.shiftCycle = routinesSim.shiftCycle;
        }
        routinesSnap = mutableRoutinesSnap;
      }

      let debriefsSnap = bridge.debriefs;
      if (!debriefsSnap) {
        if (sectorsCleared !== lastDebriefRuns || deaths !== lastDebriefDeaths || know !== lastDebriefKnow) {
          lastDebriefRuns = sectorsCleared;
          lastDebriefDeaths = deaths;
          lastDebriefKnow = know;
          cachedDebriefs = snapshotDebriefBeacons(
            syncDebriefsFromProgress(baseDebriefs, {
              runs: sectorsCleared,
              deaths,
              know,
              wingsCleared,
              bossDefeated,
            }),
          );
        }
        debriefsSnap = cachedDebriefs;
      }

      npcView.sync(routinesSnap, debriefsSnap, frame.dt);
      for (let i = 0; i < npcView.slots.length; i++) {
        const slot = npcView.slots[i];
        const casters = slotShadowCasters[i];
        if (!slot || !casters) continue;
        const dx = slot.root.position.x - frame.focus.x;
        const dz = slot.root.position.z - frame.focus.z;
        const wantShadows = slot.root.visible && dx * dx + dz * dz <= HUB_SHADOW_RADIUS_SQ;
        if (wantShadows !== slotShadowsEnabled[i]) {
          slotShadowsEnabled[i] = wantShadows;
          setShadowCasters(casters, wantShadows);
        }
      }
    },
    dispose() {
      landmarks.dispose();
      weaponRack.dispose();
      npcView.dispose();
    },
  };
}

export function createLevelView(ctx: ViewContext, sim: Sim): LevelView {
  const level = sim.level;
  const tileset = resolveTileset(level);
  const sector = findSectorForTileset(tileset.id);
  const scope: AssetScope = sector ? (`sector-${sector.id}` as AssetScope) : 'core';
  const switchedScope = activeSectorScope !== null && activeSectorScope !== scope;
  activeSectorScope = scope;
  setActiveAssetScope(scope);
  if (switchedScope) {
    evictInactiveSectorAssets(scope);
    enforceAssetMemoryBudget(scope);
  }
  const tier = TIER[ctx.quality.tier];
  const group = new THREE.Group();
  group.name = 'level';
  group.visible = false;
  ctx.scene.add(group);

  const uniforms = createLevelUniforms();
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const paint = new PaintLayer(worldW, worldH);
  const mask = createFloorMask(level);
  let env: THREE.RenderTarget | null = null;
  try {
    env = createNeonEnvironment(ctx.renderer);
  } catch {
    env = null;
  }
  const restoreAtmosphere = applyAtmosphere(ctx.scene, env?.texture ?? null, tileset);
  const takramAtmo = createTakramAtmosphere(ctx.scene, ctx.camera, tileset, tier.detail);
  // Undercity chasm below combat sectors (1 draw call on low tier, 2 on mid+, 0 in hubs/minimal).
  const undercity =
    level.theme !== 'hub' && level.theme !== 'reference' && ctx.quality.tier !== 'minimal'
      ? createUndercity(level, uniforms, tileset, { includePiers: tier.detail })
      : null;
  if (undercity) for (const m of undercity.meshes) group.add(m);

  const key = new KeyLight(group, ctx.quality.shadowMapSize, tileset);
  const pool = new LightPool(
    level,
    ctx.quality.pointLights,
    group,
    tileset.whiteMode ? 0.34 : 1.0,
    tileset.primaryAccent,
  );
  const levels = new Float32Array(level.lights.length).fill(1);
  const shadowReach = keyShadowReach();

  // Fixtures and fake light (no textures needed).
  const fixtureMat = createFixtureMaterial(uniforms);
  const poleMat = new THREE.MeshStandardNodeMaterial({ color: 0x1c1f23, roughness: 0.55, metalness: 0.6 });
  poleMat.name = 'fixture-poles';
  const fixtures = createFixtures(level, fixtureMat, poleMat);
  const glow = createGlowDecals(level, mask, uniforms, tier.reflectionStreaks);
  const portalVortex = tier.detail
    ? createPortalVortex(level, uniforms, tileset)
    : { mesh: null, dispose() {} };
  if (portalVortex.mesh) group.add(portalVortex.mesh);

  // Weather and air.
  const weather: WeatherPart[] = [];
  if (ctx.quality.rainStreaks > 0) weather.push(createRain(ctx.quality.rainStreaks, uniforms, level.seed));
  if (tier.splashes > 0) weather.push(createSplashes(tier.splashes, level, mask, uniforms, level.seed));
  // Crisp subtle air particles only (removed cloudy translucent haze/halo/shaft/gobo fog sheets).
  const air: AirPart[] = [];
  air.push(createMotes(level, Math.min(tier.motes, 90), uniforms));
  air.push(createSteam(level, tier.steamVents, uniforms));
  air.push(createLitter(level, tier.litter, uniforms));

  for (const m of fixtures.meshes) group.add(m);
  for (const m of glow.meshes) group.add(m);
  for (const w of weather) group.add(w.mesh);
  for (const a of air) if (a.mesh) group.add(a.mesh);

  // Outpost-04 Hub Landmarks, Physical Weapon Rack, and Living NPC View (zero overhead in combat sectors).
  const outpostHub =
    level.theme === 'hub' && tileset.id === 'projection_sanctuary'
      ? createOutpostHubMount(ctx, group, level.seed)
      : null;

  // Outpost II (`hub_foundry`) 3-zone Foundry holographic diorama & conduits.
  const foundryHub: FoundryHubLandmarksRig | null =
    level.theme === 'hub' && tileset.id === 'hub_foundry' ? createFoundryHubLandmarksRig(group) : null;

  // Live Foundry Hazard pools, slag vent telegraphs & landmark pylons (zero overhead outside Foundry zones).
  const isFoundryZone =
    !isGalleryZoneId(level.tilesetId) &&
    (level.theme === 'foundry' ||
      tileset.id === 'sodium_lightbox' ||
      tileset.id === 'ferrofluid_forge' ||
      tileset.id === 'amber_dew');
  const foundryHazards: FoundryHazardViewPart | null = isFoundryZone ? createFoundryHazardView(group) : null;

  // Sector III hub landmarks and gallery zone mechanics (nothing outside Sector III).
  const gallery = createGalleryLevelView(group, level);

  // Dedicated Zone 0 Prologue Corridor diegetic floor chevrons & beat threshold bands.
  const prologueMarkers = isPrologueCorridorLevel(level) ? createPrologueMarkers(group, level) : null;

  // Textured parts arrive asynchronously.
  let floor: FloorPart | null = null;
  let walls: WallPart | null = null;
  let props: PropsPart | null = null;
  let stations: StationsPart | null = null;
  let landmarkAnchor: LandmarkAnchorPart | null = null;
  let kitMat: THREE.Material | null = null;
  const extraMats: THREE.Material[] = [];
  const propRevealControllers: DitherRevealController[] = [];
  let propReveal = ctx.testMode || ctx.reducedMotion ? 1 : 0;
  let disposed = false;
  const pendingBreaks: string[] = [];

  const build = async () => {
    const ids = neededSets(tileset);
    const landmarkPromise = tier.detail ? createLandmarkAnchor(level, tileset) : Promise.resolve(null);
    // Photorealistic CC0 Poly Haven PBR props (WebP + meshopt optimized, instanced in 1 draw call per kind).
    // Prop and station models download beside the surfaces, not after them.
    const propSpecs = tier.detail ? propSpecsFor(tileset) : [];
    const pendingProps = Promise.all(propSpecs.map(([, name, h]) => loadPropModel(name, h)));
    prefetchStationAssets(level);
    const loaded = await Promise.all(ids.map((id) => loadSurface(id)));
    if (disposed) {
      void landmarkPromise.then((part) => part?.dispose());
      return;
    }
    const maps = new Map<SurfaceId, SurfaceMaps>();
    ids.forEach((id, i) => {
      const m = loaded[i];
      if (m) maps.set(id, m);
    });
    const get = (id: SurfaceId) => {
      const m = maps.get(id);
      if (!m) throw new Error(`level view: surface ${id} missing`);
      return m;
    };
    floor = createFloor(level, maps, paint, uniforms, tier.detail, tileset);
    walls = createWalls(level, get(wallSurfaceFor(tileset)), uniforms, tier.detail, tileset);
    kitMat = createKitMaterial(
      'props',
      { rust: get('rust'), plywood: get('plywood'), plastic: get('plastic_dark') },
      uniforms,
    );
    const [loadedProps, resolvedLandmark] = await Promise.all([pendingProps, landmarkPromise]);
    if (disposed) {
      resolvedLandmark?.dispose();
      return;
    }
    landmarkAnchor = resolvedLandmark;
    const instantReveal = ctx.testMode || ctx.reducedMotion;
    if (instantReveal) propReveal = 1;
    const propOverrides: Partial<Record<PropKind, PropOverride>> = {};
    propSpecs.forEach(([kind, , , tint], idx) => {
      const tpl = loadedProps[idx];
      if (!tpl) return;
      const mat = new THREE.MeshStandardNodeMaterial({
        color: tint,
        roughness: tpl.roughnessMap ? tpl.roughness : Math.max(0.58, tpl.roughness),
        metalness: tpl.metalnessMap ? tpl.metalness : Math.min(0.65, tpl.metalness),
      });
      if (tpl.map) mat.map = tpl.map;
      if (tpl.normalMap) {
        mat.normalMap = tpl.normalMap;
        mat.normalScale = new THREE.Vector2(1.0, 1.0);
      }
      if (tpl.roughnessMap) mat.roughnessMap = tpl.roughnessMap;
      if (tpl.metalnessMap && tpl.metalness > 0) mat.metalnessMap = tpl.metalnessMap;
      if (tpl.emissiveMap) {
        mat.emissiveMap = tpl.emissiveMap;
        mat.emissive = new THREE.Color(0xffffff);
        mat.emissiveIntensity = 0.85;
      }
      mat.name = `prop-glb-${kind}`;
      propRevealControllers.push(applyDitherReveal(mat, propReveal));
      extraMats.push(mat);
      propOverrides[kind] = { geometry: tpl.geometry, material: mat };
    });
    props = createProps(level, kitMat, propOverrides);
    stations = createStations(level, kitMat);
    const freezeStatic = (obj: THREE.Object3D) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    };
    for (const m of floor.meshes) {
      buildMeshBvh(m.geometry);
      freezeStatic(m);
      group.add(m);
    }
    for (const m of walls.meshes) {
      buildMeshBvh(m.geometry);
      freezeStatic(m);
      group.add(m);
    }
    for (const m of props.meshes) {
      freezeStatic(m);
      group.add(m);
    }
    if (stations.mesh) {
      freezeStatic(stations.mesh);
      group.add(stations.mesh);
    }
    if (landmarkAnchor?.mesh) {
      freezeStatic(landmarkAnchor.mesh);
      group.add(landmarkAnchor.mesh);
    }
    // The station models replace their stand-ins before anything is shown.
    await stations.ready;
    if (disposed) return;
    gameBus.emit('level:built', level);
    for (const tag of pendingBreaks) props.breakByTag(tag);
    pendingBreaks.length = 0;
    group.visible = true;
  };
  const ready = build();

  const handle = (e: SimEvent) => {
    switch (e.type) {
      case 'splat':
        paint.splat({ x: e.x, z: e.z, radius: e.radius, angle: e.angle, streak: e.streak }, e.paint);
        break;
      case 'foam':
        paint.foam(e.x, e.z);
        break;
      case 'propBreak':
        if (props) props.breakByTag(e.kind);
        else pendingBreaks.push(e.kind);
        break;
      default:
        break;
    }
  };

  return {
    group,
    ready,
    paint,
    uniforms,
    lightLevels: levels,
    tileset,
    stats: () => ({
      lights: pool.lights.length + 2,
      props: props?.count ?? 0,
      propsDrawn: props?.drawn ?? 0,
    }),
    update(s: Sim, events: readonly SimEvent[], frame: FrameInfo) {
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (e) handle(e);
      }
      paint.flush();
      const run = s.world.get(Run);
      syncUniforms(uniforms, frame, ctx.reducedMotion, run?.exitOpen ?? false);
      computeFlickerLevels(level, frame.tick, ctx.reducedMotion, levels, ctx.reduceFlashing);
      pool.update(levels, frame.focus.x, frame.focus.z, frame.dt);
      fixtures.setLevels(levels);
      glow.update(levels, pool.weights);
      for (let i = 0; i < air.length; i++) air[i]?.update(levels);
      key.follow(frame.focus.x, frame.focus.z);
      props?.cull(ctx.camera, frame.focus.x, frame.focus.z, shadowReach);
      if (propRevealControllers.length > 0 && propReveal < 1) {
        const instant = ctx.testMode || ctx.reducedMotion;
        propReveal = stepDitherReveal(propReveal, frame.dt * 1000, instant);
        for (let i = 0; i < propRevealControllers.length; i++) {
          propRevealControllers[i]?.setReveal(propReveal, instant);
        }
      }
      stations?.update(frame.time);
      outpostHub?.update(s, frame);
      if (foundryHub) {
        const s2Zones = s.sector2Progress?.zones;
        let cleared = 0;
        if (s2Zones) {
          if (s2Zones.sodium_lightbox?.status === 'cleared' || s2Zones.sodium_lightbox?.bossDefeated)
            cleared++;
          if (s2Zones.ferrofluid_forge?.status === 'cleared' || s2Zones.ferrofluid_forge?.bossDefeated)
            cleared++;
          if (s2Zones.amber_dew?.status === 'cleared' || s2Zones.amber_dew?.bossDefeated) cleared++;
        }
        const capstoneDefeated = Boolean(s2Zones?.amber_dew?.bossDefeated);
        foundryHub.syncDiorama(cleared, capstoneDefeated, frame.dt);
      }
      foundryHazards?.update(s, events, frame);
      gallery?.update(s, ctx.reducedMotion ? 0 : frame.time);
      prologueMarkers?.update(frame.time, ctx.reducedMotion);
    },
    dispose() {
      disposed = true;
      prologueMarkers?.dispose();
      foundryHazards?.dispose();
      gallery?.dispose();
      foundryHub?.dispose();
      outpostHub?.dispose();
      group.removeFromParent();
      restoreAtmosphere();
      takramAtmo.dispose();
      undercity?.dispose();
      if (floor) for (const m of floor.meshes) disposeMeshBvh(m.geometry);
      if (walls) for (const m of walls.meshes) disposeMeshBvh(m.geometry);
      env?.dispose();
      key.dispose();
      pool.dispose();
      fixtures.dispose();
      fixtureMat.dispose();
      poleMat.dispose();
      glow.dispose();
      portalVortex.dispose();
      for (const w of weather) w.dispose();
      for (const a of air) a.dispose();
      floor?.dispose();
      walls?.dispose();
      props?.dispose();
      stations?.dispose();
      landmarkAnchor?.dispose();
      kitMat?.dispose();
      for (const m of extraMats) m.dispose();
      propRevealControllers.length = 0;
      mask.dispose();
      paint.dispose();
    },
  };
}
