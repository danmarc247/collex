/**
 * Level view built from `sim.level` on each `level` event:
 *  - floor (one mesh per surface kind, wet layer, paint layer)       floor/
 *  - walls (merged, solid; nothing fades them)                       walls/
 *  - props (one InstancedMesh per kind) and station landmarks         props/, stations/, kit/
 *  - light fixtures, real light pool, glow pools, reflection streaks  lights/
 *  - key light, hemisphere fill, fog, neon environment                lights/keyLight, atmosphere/
 *  - rain, splashes                                                   weather/
 *  - motes, steam, litter                                            air/
 */
import * as THREE from 'three/webgpu';
import { stepDitherReveal } from '../../../engine/assets';
import {
  activateLevelAssets,
  loadKitDetails,
  loadPropModel,
  loadSurface,
  type SurfaceMaps,
} from '../../../engine/assets/loader';
import type { SurfaceId } from '../../../engine/assets/manifest';
import type { AssetScope } from '../../../engine/assets/memoryBudget';
import { gameBus } from '../../../engine/bus';
import { findSectorForTileset } from '../../../engine/sectors/manifests';
import { hexWorldBounds } from '../../../sim/core';
import type { PropKind } from '../../../sim/level';
import { observeWorld } from '../../../sim/observations';
import type { SimEvent } from '../../../sim/world/events';
import type { Sim } from '../../../sim/world/sim';
import { createSectorLoader, type SectorLoader } from '../../sectors/registry';
import type { FrameInfo, View, ViewContext } from '../types';
import { createGalleryLevelView } from '../zones/galleryLevelView';
import { createLitter } from './air/litter';
import { createMotes } from './air/motes';
import type { AirPart } from './air/shafts';
import { createSteam } from './air/steam';
import { neonEnvironment } from './atmosphere/environment';
import { applyAtmosphere } from './atmosphere/sky';
import { createTakramAtmosphere } from './atmosphere/takramAtmosphere';
import { createContactLight } from './contactLight';
import { applyDitherReveal, type DitherRevealController } from './ditherReveal';
import { createFinaleHall } from './finaleHall';
import { createFinaleSilenceVisuals } from './finaleHall/silenceVisuals';
import { createFloorMask } from './floor/floorMask';
import { createFloor, type FloorPart } from './floor/floorView';
import { createGroundHazards } from './groundHazards';
import { createFoundryHubLandmarksRig, type FoundryHubLandmarksRig } from './hubLandmarks';
import { createKitMaterial } from './kit/kitMaterial';
import { createFixtureMaterial } from './lights/fixtureMaterial';
import { createFixtures } from './lights/fixturesView';
import { computeFlickerLevels } from './lights/flickerLevels';
import { createGlowDecals } from './lights/glowDecals';
import { KeyLight, keyShadowReach } from './lights/keyLight';
import { LightPool } from './lights/lightPool';
import { neededSets } from './neededSets';
import { createOutpostHubMount } from './outpostHubMount';
import { PaintLayer } from './paint/paintLayer';
import { createPointOfInterestView } from './pointOfInterestView';
import { createPrologueMarkers, isPrologueCorridorLevel } from './prologueMarkers';
import { createProps, type PropOverride, type PropsPart } from './props/propsView';
import { createLandmarkAnchor, type LandmarkAnchorPart } from './stations/landmarkAnchor';
import { calmLight } from './stations/lightWallLight';
import { landmarkLines } from './stations/lightWallReport';
import { createLightWalls, type LightWallsPart } from './stations/lightWallView';
import { createPortalVortex } from './stations/portalVortex';
import { createStations, prefetchStationAssets, type StationsPart } from './stations/stationsView';
import { trackGate } from './stations/trackGate';
import { resolveTileset, type TilesetSpec } from './tilesets';
import { TIER } from './tuning';
import { createLevelUniforms, type LevelUniforms, syncUniforms } from './uniforms';
import { wallSurfaceFor } from './walls/wallSurface';
import { createWalls, type WallPart } from './walls/wallView';
import { createRain, type WeatherPart } from './weather/rain';
import { createSplashes } from './weather/splashes';

export interface LevelView extends View {
  readonly group: THREE.Group;
  /** Resolves when the complete group is ready for the pipeline warm-up behind the loading screen. */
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

export { neededSets, wallSurfaceFor };

export function createLevelView(
  ctx: ViewContext,
  sim: Sim,
  sectors: SectorLoader = createSectorLoader(),
): LevelView {
  const level = sim.level;
  const syncGate = trackGate(level.exit);
  const tileset = resolveTileset(level);
  const sector = findSectorForTileset(tileset.id);
  const scope: AssetScope = sector ? (`sector-${sector.id}` as AssetScope) : 'core';
  activateLevelAssets(scope, ctx.quality.tier);
  const tier = TIER[ctx.quality.tier];
  const freezeStatic = (obj: THREE.Object3D) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  };
  const group = new THREE.Group();
  group.name = 'level';
  group.visible = false;
  freezeStatic(group);
  ctx.scene.add(group);

  const uniforms = createLevelUniforms();
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const paint = new PaintLayer(worldW, worldH);
  const mask = createFloorMask(level);
  let env: THREE.RenderTarget | null = null;
  try {
    env = neonEnvironment(ctx.renderer);
  } catch {
    env = null;
  }
  const restoreAtmosphere = applyAtmosphere(ctx.scene, env?.texture ?? null, tileset);
  const takramAtmo = createTakramAtmosphere(ctx.scene, ctx.camera, tileset, tier.detail);

  const isHub = level.theme === 'hub';
  const key = new KeyLight(group, ctx.quality.shadowMapSize, tileset, {
    testMode: ctx.testMode,
    inHub: isHub,
  });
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
  if (portalVortex.mesh) {
    freezeStatic(portalVortex.mesh);
    group.add(portalVortex.mesh);
  }

  // Weather and air.
  const weather: WeatherPart[] = [];
  if (ctx.quality.rainStreaks > 0) weather.push(createRain(ctx.quality.rainStreaks, uniforms, level.seed));
  if (tier.splashes > 0) weather.push(createSplashes(tier.splashes, level, mask, uniforms, level.seed));
  const air: AirPart[] = [];
  air.push(createMotes(level, tier.motes, uniforms));
  air.push(createSteam(level, tier.steamVents, uniforms));
  air.push(createLitter(level, tier.litter, uniforms));

  for (const m of fixtures.meshes) {
    freezeStatic(m);
    group.add(m);
  }
  for (const m of glow.meshes) group.add(m);
  for (const w of weather) group.add(w.mesh);
  for (const a of air) if (a.mesh) group.add(a.mesh);

  // Outpost-04 Hub Landmarks, Physical Weapon Rack, and Living NPC View (zero overhead in combat sectors).
  const outpostHub =
    level.theme === 'hub' && tileset.id === 'projection_sanctuary' ? createOutpostHubMount(ctx, group) : null;

  // Outpost II (`hub_foundry`) 3-zone Foundry holographic diorama & conduits.
  const foundryHub: FoundryHubLandmarksRig | null =
    level.theme === 'hub' && tileset.id === 'hub_foundry' ? createFoundryHubLandmarksRig(group) : null;

  // Daylight behind the slabs of the last arena (nothing in any other level).
  const finaleHall = createFinaleHall(group, level, uniforms);
  const silenceVisuals = createFinaleSilenceVisuals(group, level, paint, uniforms);

  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const chunks: { mesh: THREE.Mesh; mask: number; bounds: THREE.Box3 }[] = [];
  const groundHazards = createGroundHazards(group, level, tileset.id, tileset.whiteMode, frustum);

  const pointOfInterest = createPointOfInterestView(group, level);

  // Sector III hub landmarks and gallery zone mechanics (nothing outside Sector III).
  const gallery = createGalleryLevelView(group, level);

  // Dedicated Zone 0 Prologue Corridor diegetic floor chevrons & beat threshold bands.
  const prologueMarkers = isPrologueCorridorLevel(level) ? createPrologueMarkers(group, level) : null;
  const contactLight = createContactLight(ctx, group, level, sim);

  // Textured parts arrive asynchronously.
  let floor: FloorPart | null = null;
  let walls: WallPart | null = null;
  let props: PropsPart | null = null;
  let stations: StationsPart | null = null;
  let landmarkAnchor: LandmarkAnchorPart | null = null;
  let lightWalls: LightWallsPart | null = null;
  let kitMat: THREE.Material | null = null;
  const extraMats: THREE.Material[] = [];
  const propRevealControllers: DitherRevealController[] = [];
  // Pre-loaded GLB props finish loading behind zonePreloadOverlay before pipeline.warm(),
  // so start solid (propReveal = 1) to avoid unequal dither pop-in and mid-flyby shader recompiles.
  let propReveal = 1;
  const operatorScene = {
    dt: 0,
    player: { x: 0, z: 0 },
    camera: ctx.camera,
    reducedMotion: ctx.reducedMotion,
    calm: false,
  };
  let disposed = false;
  const pendingBreaks: string[] = [];

  const prepareLandmark = async () => {
    if (!tier.detail) return;
    const part = await createLandmarkAnchor(level, tileset);
    // Take ownership as soon as the model resolves, even if a sibling loader failed.
    if (disposed) part.dispose();
    else landmarkAnchor = part;
  };

  const prepareLightWalls = async () => {
    const lively = ctx.quality.tier !== 'minimal';
    const part = await createLightWalls(level, tileset, uniforms, mask, { lively });
    if (disposed) part?.dispose();
    else lightWalls = part;
  };

  const prepareSurfaces = async () => {
    const ids = neededSets(tileset);
    const [loaded, details] = await Promise.all([
      Promise.all(ids.map((id) => loadSurface(id))),
      loadKitDetails(),
    ]);
    if (disposed) return;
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
    floor = createFloor(level, maps, paint, uniforms, tier.detail, tileset, tier.chunkTiles);
    walls = createWalls(level, get(wallSurfaceFor(tileset)), tier.detail, tileset, tier.chunkTiles);
    if (finaleHall) {
      for (const mat of walls.materials) finaleHall.lowerWalls(mat as THREE.MeshStandardNodeMaterial);
    }
    kitMat = createKitMaterial('props', details, uniforms);
  };

  const prepareProps = async () => {
    if (!sector) throw new Error(`No sector for ${tileset.id}`);
    sectors.unloadExcept(sector.id);
    const bundle = await sectors.load(sector.id);
    const specs = bundle.props[tileset.id];
    if (!specs) throw new Error(`No prop mapping for ${tileset.id}`);
    if (disposed || !tier.detail) return [];
    const present = new Set<PropKind>(level.props.map((p) => p.kind));
    const needed = specs.filter(([kind]) => present.has(kind));
    return Promise.all(
      needed.map(async ([kind, name, height, tint]) => ({
        kind,
        tint,
        template: await loadPropModel(name, height, scope),
      })),
    );
  };

  const build = async () => {
    prefetchStationAssets(level);
    const [loadedProps] = await Promise.all([
      prepareProps(),
      prepareLandmark(),
      prepareLightWalls(),
      prepareSurfaces(),
    ]);
    if (disposed) return;
    if (!floor || !walls || !kitMat) throw new Error('level view: incomplete surface preparation');
    const instantReveal = true;
    if (instantReveal) propReveal = 1;
    const propOverrides: Partial<Record<PropKind, PropOverride>> = {};
    loadedProps.forEach(({ kind, tint, template: tpl }) => {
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
      const revealCtrl = applyDitherReveal(mat, propReveal, { solidWhenComplete: true });
      if (!instantReveal) propRevealControllers.push(revealCtrl);
      extraMats.push(mat);
      propOverrides[kind] = { geometry: tpl.geometry, material: mat };
    });
    props = createProps(level, kitMat, propOverrides);
    stations = createStations(level, kitMat);
    // The light is steeper than 45 degrees. A wall shadow travels less than its height.
    for (const m of [...floor.meshes, ...walls.meshes]) {
      m.geometry.computeBoundingBox();
      const bounds = m.geometry.boundingBox?.clone();
      if (bounds)
        chunks.push({
          mesh: m,
          mask: m.layers.mask,
          bounds: bounds.expandByScalar(m.castShadow ? Math.max(1, bounds.max.y + 1) : 1),
        });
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
    for (const m of lightWalls?.meshes ?? []) {
      freezeStatic(m);
      group.add(m);
    }
    // The station models replace their stand-ins before anything is shown.
    await stations.ready;
    if (disposed) return;
    gameBus.emit('level:built', level);
    for (const tag of pendingBreaks) props.breakByTag(tag);
    pendingBreaks.length = 0;
    key.markShadowDirty();
    group.visible = true;
  };
  const ready = build();
  const offLandmarks = gameBus.on('debug:landmarks-query', () =>
    gameBus.emit('debug:landmarks', landmarkLines(level)),
  );

  const handle = (e: SimEvent) => {
    switch (e.type) {
      case 'paintExpire':
        paint.erase(e.col, e.row);
        break;
      case 'splat':
        paint.splat(e, e.paint);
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
      syncGate(stations?.mesh, portalVortex.mesh);
      paint.flush();
      const run = observeWorld(s).run;
      const calm = calmLight(ctx.reducedMotion, ctx.reduceFlashing);
      syncUniforms(uniforms, frame, ctx.reducedMotion, run?.exitOpen ?? false, calm);
      silenceVisuals?.update(s, frame.dt, ctx.testMode);
      computeFlickerLevels(level, frame.tick, ctx.reducedMotion, levels, ctx.reduceFlashing);
      pool.update(levels, frame.focus.x, frame.focus.z, frame.dt);
      const camera = ctx.camera;
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth);
      // Keep explicit visibility (isolated previews, hidden scenes) independent of camera culling.
      for (const chunk of chunks)
        chunk.mesh.layers.mask = frustum.intersectsBox(chunk.bounds) ? chunk.mask : 0;
      fixtures.setLevels(levels, frustum);
      glow.update(levels, pool.weights, frustum, camera.position);
      for (let i = 0; i < air.length; i++) air[i]?.update(levels);
      key.follow(frame.focus.x, frame.focus.z, frame.dt, isHub);
      props?.cull(ctx.camera, frame.focus.x, frame.focus.z, shadowReach, frustum);
      if (propRevealControllers.length > 0 && propReveal < 1) {
        const instant = ctx.testMode || ctx.reducedMotion;
        propReveal = stepDitherReveal(propReveal, frame.dt * 1000, instant);
        for (let i = 0; i < propRevealControllers.length; i++) {
          propRevealControllers[i]?.setReveal(propReveal, instant);
        }
      }
      ctx.hubOperators = stations?.operatorAnchors;
      if (!outpostHub) ctx.hubCrew = undefined;
      operatorScene.dt = frame.dt;
      operatorScene.player = observeWorld(s).players[0]?.position ?? frame.focus;
      operatorScene.camera = ctx.camera;
      operatorScene.reducedMotion = ctx.reducedMotion;
      operatorScene.calm = calm;
      stations?.update(frame.time, operatorScene, frustum);
      lightWalls?.update(uniforms.airTime.value, calm);
      outpostHub?.update(s, frame);
      contactLight?.update(s, frame);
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
        foundryHub.syncDiorama(cleared, capstoneDefeated, ctx.reducedMotion ? 0 : frame.dt, calm);
      }
      groundHazards.update(s, events, frame, calm);
      pointOfInterest?.update(s, frame, ctx.reducedMotion);
      gallery?.update(s, calm ? 0 : frame.time);
      prologueMarkers?.update(frame.time, ctx.reducedMotion);
    },
    dispose() {
      disposed = true;
      ctx.hubOperators = undefined;
      ctx.hubCrew = undefined;
      offLandmarks();
      prologueMarkers?.dispose();
      contactLight?.dispose();
      finaleHall?.dispose();
      silenceVisuals?.dispose();
      groundHazards.dispose();
      pointOfInterest?.dispose();
      gallery?.dispose();
      foundryHub?.dispose();
      outpostHub?.dispose();
      group.removeFromParent();
      restoreAtmosphere();
      takramAtmo.dispose();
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
      lightWalls?.dispose();
      kitMat?.dispose();
      for (const m of extraMats) m.dispose();
      propRevealControllers.length = 0;
      mask.dispose();
      paint.dispose();
    },
  };
}
