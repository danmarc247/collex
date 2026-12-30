/**
 * Level view built from `sim.level` on each `level` event:
 *  - floor (one mesh per surface kind, wet layer, paint layer)       floor/
 *  - walls (merged, solid; nothing fades them)                       walls/
 *  - props (one InstancedMesh per kind) and station landmarks         props/, stations/, kit/
 *  - light fixtures, real light pool, glow pools, reflection streaks  lights/
 *  - key light, hemisphere fill, fog, neon environment                lights/keyLight, atmosphere/
 */
import * as THREE from 'three/webgpu';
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
import { setInkTier } from '../ink/look';
import { setLampBars } from '../lampBars';
import { createRecording } from '../recording';
import type { FrameInfo, View, ViewContext } from '../types';
import { createGalleryLevelView } from '../zones/galleryLevelView';
import { createMotes } from './air/motes';
import type { AirPart } from './air/shafts';
import { neonEnvironment } from './atmosphere/environment';
import { applyAtmosphere } from './atmosphere/sky';
import { createTakramAtmosphere } from './atmosphere/takramAtmosphere';
import { createContactLight } from './contactLight';
import { createFinaleHall } from './finaleHall';
import { createFinaleSilenceVisuals } from './finaleHall/silenceVisuals';
import { createFloorMask } from './floor/floorMask';
import { createFloor, type FloorPart } from './floor/floorView';
import { createGroundHazards } from './groundHazards';
import { recolour } from './harmony/finishes';
import { loadGrain } from './harmony/objectGrain';
import { zoneLights } from './harmony/zoneLights';
import { ZONE_PALETTES } from './harmony/zonePalettes';
import { createFoundryHubLandmarksRig, type FoundryHubLandmarksRig } from './hubLandmarks';
import { syncFoundryHub } from './hubLandmarks/outpost2/progress';
import { createRepairSiteRig, type RepairSiteRig } from './hubLandmarks/repairs/rig';
import { createKitMaterial } from './kit/kitMaterial';
import { createFixtureMaterial } from './lights/fixtureMaterial';
import { createFixtures, createPoleMaterial } from './lights/fixturesView';
import { computeFlickerLevels } from './lights/flickerLevels';
import { createGlowDecals } from './lights/glowDecals';
import { KeyLight, keyShadowReach } from './lights/keyLight';
import { LightPool } from './lights/lightPool';
import { createLocalLight, keepOwnLight } from './lights/localLight';
import { createStrewn } from './litter/strewn';
import { createLiveScreens } from './liveScreens';
import { neededSets } from './neededSets';
import { createOutpostHubMount } from './outpostHubMount';
import { PaintLayer } from './paint/paintLayer';
import { createNeonPictures } from './pictures';
import { createPointOfInterestView } from './pointOfInterestView';
import { createPrologueMarkers, isPrologueCorridorLevel } from './prologueMarkers';
import { fieldFurniture } from './props/fieldFurniture';
import { createFurniture, type Furniture } from './props/furniture';
import { dressProp, prepareSubpixel } from './props/propSurface';
import type { PropOverride } from './props/propsView';
import { withVariety } from './props/propVariety';
import { makeExhibit } from './reliquary';
import { growAtWalls } from './roots/dress';
import { mountFittings, serviceSites } from './serviceDrops';
import { createLandmark, type FadingLandmark } from './stations/landmarkFade';
import { calmLight } from './stations/lightWallLight';
import { landmarkLines } from './stations/lightWallReport';
import { createLightWalls, type LightWallsPart } from './stations/lightWallView';
import { createPortalVortex } from './stations/portalVortex';
import { createStations, prefetchStationAssets, type StationsPart } from './stations/stationsView';
import { trackGate } from './stations/trackGate';
import { resolveTileset, type TilesetSpec } from './tilesets';
import { createMonoliths } from './towers';
import { TIER } from './tuning';
import { createLevelUniforms, type LevelUniforms, syncUniforms } from './uniforms';
import { wallSurfaceFor } from './walls/wallSurface';
import { createWalls, type WallPart } from './walls/wallView';
import { createLevelWeather } from './weather/zoneWeather';

export interface LevelView extends View {
  readonly group: THREE.Group;
  /** Resolves when the complete group is ready for the pipeline warm-up behind the loading screen. */
  ready: Promise<void>;
  /**
   * lights: real three.js lights this view added (pool + key + fill); props: prop instances of
   * the level; propsDrawn: prop instances drawn this frame (in view or in shadow reach).
   */
  stats(): { lights: number; props: number; propsDrawn: number };
  /** The paint layer (all splats of the level); other views read it through `paint.shade`. */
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
  setInkTier(ctx.quality.tier);
  const tier = TIER[ctx.quality.tier];
  const freezeStatic = (obj: THREE.Object3D) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  };
  const place = (obj: THREE.Object3D) => {
    freezeStatic(obj);
    group.add(obj);
  };
  const group = new THREE.Group();
  group.name = 'level';
  group.visible = false;
  freezeStatic(group);
  ctx.scene.add(group);

  const uniforms = createLevelUniforms();
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const paint = new PaintLayer(worldW, worldH, ctx.quality.tier);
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
  const palette = ZONE_PALETTES[tileset.id];
  const lamps = zoneLights(level, palette);
  const pool = new LightPool(lamps, ctx.quality.pointLights, group, tileset.whiteMode ? 0.34 : 1.0);
  const levels = new Float32Array(level.lights.length).fill(1);
  const shadowReach = keyShadowReach();

  // Fixtures and fake light (no textures needed).
  const fixtureMat = createFixtureMaterial(uniforms, palette);
  const poleMat = createPoleMaterial(palette);
  const fixtures = createFixtures(lamps, fixtureMat, poleMat, undefined, palette);
  const monoliths = createMonoliths(group, sim, tileset.id, uniforms, tier.detail);
  const shining = { ...lamps, lights: [...lamps.lights, ...monoliths.lamps] };
  const glow = createGlowDecals(shining, mask, uniforms, tier.reflectionStreaks, undefined, palette.pale);
  const portalVortex = tier.detail
    ? createPortalVortex(level, uniforms, tileset)
    : { mesh: null, dispose() {} };
  if (portalVortex.mesh) {
    freezeStatic(portalVortex.mesh);
    group.add(portalVortex.mesh);
  }

  const sites = serviceSites(level);
  const zoneAir = createLevelWeather(tileset.id, level, mask, uniforms, ctx.quality, sites);
  const air: AirPart[] = [];
  air.push(createMotes(lamps, tier.motes, uniforms));
  if (tier.detail) air.push(createLocalLight(lamps, palette.pale ? 0.34 : 1));
  let fittings: THREE.InstancedMesh[] = [];
  air.push(zoneAir.steam);
  air.push(...createStrewn(ctx, sim, uniforms, tileset.id, palette));
  air.push(...createNeonPictures(ctx, sim, uniforms, tileset.id, mask));
  const liveScreens = createLiveScreens(ctx, sim, uniforms, palette);
  if (liveScreens) air.push(liveScreens);
  const recording = createRecording(ctx, sim, palette);
  if (recording) group.add(recording.object);

  fixtures.meshes.forEach(place);
  for (const m of glow.meshes) group.add(m);
  for (const w of zoneAir.weather) group.add(w.mesh);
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
  const groundHazards = createGroundHazards(group, level, tileset.id, tileset.whiteMode, frustum, palette);
  const pointOfInterest = createPointOfInterestView(group, level);

  // Sector III hub landmarks and gallery zone mechanics (nothing outside Sector III).
  const gallery = createGalleryLevelView(group, level);

  // Dedicated Zone 0 Prologue Corridor diegetic floor chevrons & beat threshold bands.
  const prologueMarkers = isPrologueCorridorLevel(level) ? createPrologueMarkers(group, level) : null;
  const contactLight = createContactLight(ctx, group, level, sim);

  // Textured parts arrive asynchronously.
  let floor: FloorPart | null = null;
  let walls: WallPart | null = null;
  let props: Furniture | null = null;
  let stations: StationsPart | null = null;
  let landmarkAnchor: FadingLandmark | null = null;
  let lightWalls: LightWallsPart | null = null;
  let exhibit: Awaited<ReturnType<typeof makeExhibit>> = null;
  let repairSite: RepairSiteRig | null = null;
  let kitMat: THREE.Material | null = null;
  const dressed: PropOverride[] = [];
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
    const part = await createLandmark(level, tileset, sim);
    // Take ownership as soon as the model resolves, even if a sibling loader failed.
    if (disposed) part.dispose();
    else landmarkAnchor = part;
  };

  const prepareLightWalls = async () => {
    const lively = ctx.quality.tier !== 'minimal';
    const part = await createLightWalls(level, tileset, uniforms, mask, { lively, playback: !ctx.testMode });
    if (disposed) part?.dispose();
    else {
      lightWalls = part;
      if (isHub && tier.detail) {
        const art = await makeExhibit(tileset.id, part?.walls[0], ctx.quality.tier === 'mid');
        if (disposed) art?.dispose();
        else if (art) {
          exhibit = art;
          group.add(art.root);
        }
      }
    }
  };

  const prepareSurfaces = async () => {
    const ids = neededSets(tileset);
    const [loaded, details] = await Promise.all([
      Promise.all(ids.map((id) => loadSurface(id))),
      loadKitDetails(),
      tier.detail ? loadGrain() : null,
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
    await monoliths.prepare(get(wallSurfaceFor(tileset)));
    if (disposed) return;
    floor = createFloor(level, maps, paint, uniforms, tier.detail, tileset, tier.chunkTiles);
    walls = createWalls(level, get(wallSurfaceFor(tileset)), tier.detail, tileset, tier.chunkTiles, mask);
    for (const mat of walls.materials) finaleHall?.lowerWalls(mat as THREE.MeshStandardNodeMaterial);
    kitMat = createKitMaterial('props', details, uniforms, palette);
  };

  const prepareProps = async () => {
    if (!sector) throw new Error(`No sector for ${tileset.id}`);
    sectors.unloadExcept(sector.id);
    const [bundle] = await Promise.all([sectors.load(sector.id), prepareSubpixel()]);
    const rows = bundle.props[tileset.id];
    if (!rows) throw new Error(`No prop mapping for ${tileset.id}`);
    const specs = withVariety(tileset.id, rows);
    if (disposed || !tier.detail) return [];
    const present = new Set<PropKind>(level.props.map((p) => p.kind));
    const needed = specs.filter(([kind]) => present.has(kind) && !fieldFurniture.has(kind));
    return Promise.all(
      needed.map(async ([kind, name, height]) => ({
        kind,
        template: await loadPropModel(name, height, scope),
      })),
    );
  };

  const build = async () => {
    prefetchStationAssets(level, tier.detail);
    const [loadedProps] = await Promise.all([
      prepareProps(),
      prepareLandmark(),
      prepareLightWalls(),
      prepareSurfaces(),
    ]);
    if (disposed) return;
    if (!floor || !walls || !kitMat) throw new Error('level view: incomplete surface preparation');
    const propOverrides: Partial<Record<PropKind, PropOverride[]>> = {};
    loadedProps.forEach(({ kind, template }) => {
      if (!template) return;
      const prop = dressProp(kind, template, palette, tileset.id);
      dressed.push(prop);
      propOverrides[kind] = [...(propOverrides[kind] ?? []), prop];
    });
    props = createFurniture(level, kitMat, propOverrides, !tier.detail, palette);
    if (props.contact) group.add(props.contact);
    stations = createStations(level, kitMat, tier.detail);
    fittings = growAtWalls(sim, sites, landmarkAnchor, palette).concat(mountFittings(sites, kitMat, palette));
    repairSite = createRepairSiteRig(group, kitMat, sim);
    if (repairSite) {
      recolour(repairSite.broken.geometry, palette, 'dark');
      recolour(repairSite.repaired.geometry, palette);
    }
    fittings.forEach(place);
    // The light is steeper than 45 degrees. A wall shadow travels less than its height.
    for (const m of [...floor.meshes, ...walls.meshes]) {
      keepOwnLight(m);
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
    for (const m of [...props.meshes, props.pieces]) if (m) place(m);
    if (stations.mesh) place(stations.mesh);
    if (landmarkAnchor?.root) group.add(landmarkAnchor.root);
    for (const m of lightWalls?.meshes ?? []) {
      freezeStatic(m);
      group.add(m);
    }
    // The station models replace their stand-ins before anything is shown.
    await Promise.all([stations.ready, outpostHub?.ready, liveScreens?.ready]);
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
      for (const e of events) handle(e);
      syncGate(stations?.mesh, portalVortex.mesh);
      paint.flush(frame.time);
      const exitOpen = observeWorld(s).run?.exitOpen ?? false;
      const calm = calmLight(ctx.reducedMotion, ctx.reduceFlashing);
      syncUniforms(uniforms, frame, ctx.reducedMotion, exitOpen, calm);
      zoneAir.sounds?.(uniforms, frame.focus, ctx.airSounds);
      silenceVisuals?.update(s, frame.dt, ctx.testMode);
      computeFlickerLevels(level, frame.tick, ctx.reducedMotion, levels, ctx.reduceFlashing);
      pool.update(levels, frame.focus.x, frame.focus.z, frame.dt);
      setLampBars(shining.lights, levels, frame.focus.x, frame.focus.z);
      const camera = ctx.camera;
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth);
      // Keep explicit visibility (isolated previews, hidden scenes) independent of camera culling.
      for (const chunk of chunks)
        chunk.mesh.layers.mask = frustum.intersectsBox(chunk.bounds) ? chunk.mask : 0;
      fixtures.setLevels(levels, frustum);
      glow.update(levels, pool.weights, frustum, camera.position);
      monoliths.update(camera.position, frame.focus);
      walls?.update(camera.position, frame.focus, ctx.reducedMotion);
      for (let i = 0; i < air.length; i++) air[i]?.update(levels);
      key.follow(frame.focus.x, frame.focus.z, frame.dt, isHub);
      props?.fly(events, frame, ctx);
      props?.cull(ctx.camera, frame.focus.x, frame.focus.z, shadowReach, frustum);
      ctx.hubOperators = stations?.operatorAnchors;
      if (!outpostHub) ctx.hubCrew = undefined;
      operatorScene.dt = frame.dt;
      operatorScene.player = observeWorld(s).players[0]?.position ?? frame.focus;
      operatorScene.camera = ctx.camera;
      operatorScene.reducedMotion = ctx.reducedMotion;
      operatorScene.calm = calm;
      stations?.update(frame.time, operatorScene, frustum);
      exhibit?.update(ctx.reducedMotion ? 0 : uniforms.airTime.value, frame.focus);
      lightWalls?.update(uniforms.airTime.value, calm, frustum);
      outpostHub?.update(s, frame);
      contactLight?.update(s, frame);
      repairSite?.sync(s);
      syncFoundryHub(foundryHub, s, ctx.reducedMotion ? 0 : frame.dt, calm);
      groundHazards.update(s, events, frame, calm);
      pointOfInterest?.update(s, frame, ctx.reducedMotion);
      gallery?.update(s, calm ? 0 : frame.time);
      prologueMarkers?.update(frame.time, ctx.reducedMotion);
      recording?.update(frame.dt, calm);
    },
    dispose() {
      disposed = true;
      ctx.hubOperators = undefined;
      ctx.hubCrew = undefined;
      offLandmarks();
      prologueMarkers?.dispose();
      recording?.dispose();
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
      monoliths.dispose();
      portalVortex.dispose();
      for (const w of zoneAir.weather) w.dispose();
      for (const a of air) a.dispose();
      floor?.dispose();
      walls?.dispose();
      props?.dispose();
      stations?.dispose();
      landmarkAnchor?.dispose();
      exhibit?.dispose();
      repairSite?.dispose();
      lightWalls?.dispose();
      for (const m of fittings) {
        m.dispose();
        m.geometry.dispose();
      }
      kitMat?.dispose();
      for (const prop of dressed) {
        prop.geometry.dispose();
        prop.material.dispose();
      }
      mask.dispose();
      paint.dispose();
    },
  };
}
