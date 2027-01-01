/**
 * Level view built from `sim.level` on each `level` event:
 *  - floor (one mesh per surface kind, wet layer, paint layer)       floor/
 *  - walls (merged, solid; nothing fades them)                       walls/
 *  - props (one InstancedMesh per kind) and station landmarks         props/, stations/, kit/
 *  - light fixtures, real light pool, glow pools, reflection streaks  lights/
 *  - key light, hemisphere fill, fog, neon environment                lights/keyLight, atmosphere/
 */
import type * as THREE from 'three/webgpu';
import { loadKitDetails, loadPropModel, loadSurface, type SurfaceMaps } from '../../../engine/assets/loader';
import type { SurfaceId } from '../../../engine/assets/manifest';
import { gameBus } from '../../../engine/bus';
import type { PropKind } from '../../../sim/level';
import { observeWorld } from '../../../sim/observations';
import type { SimEvent } from '../../../sim/world/events';
import type { Sim } from '../../../sim/world/sim';
import { mounts } from '../../contracts/shiftMachines';
import { createSectorLoader, type SectorLoader } from '../../sectors/registry';
import { setLampBars } from '../lampBars';
import type { FrameInfo, View, ViewContext } from '../types';
import { createFloor, type FloorPart } from './floor/floorView';
import { recolour } from './harmony/finishes';
import { loadGrain } from './harmony/objectGrain';
import { syncFoundryHub } from './hubLandmarks/outpost2/progress';
import { createRepairSiteRig, type RepairSiteRig } from './hubLandmarks/repairs/rig';
import { createKitMaterial } from './kit/kitMaterial';
import { levelResources } from './levelResources';
import { computeFlickerLevels } from './lights/flickerLevels';
import { keepOwnLight } from './lights/localLight';
import { neededSets } from './neededSets';
import type { PaintLayer } from './paint/paintLayer';
import { fieldFurniture } from './props/fieldFurniture';
import { createFurniture, type Furniture } from './props/furniture';
import { prepareSubpixel } from './props/propSurface';
import { withVariety } from './props/propVariety';
import { makeExhibit } from './reliquary';
import { growAtWalls } from './roots/dress';
import { mountFittings } from './serviceDrops';
import { createShiftMachines } from './shiftMachines';
import { createLandmark, type FadingLandmark } from './stations/landmarkFade';
import { calmLight } from './stations/lightWallLight';
import { landmarkLines } from './stations/lightWallReport';
import { createLightWalls, type LightWallsPart } from './stations/lightWallView';
import { createStations, prefetchStationAssets, type StationsPart } from './stations/stationsView';
import type { TilesetSpec } from './tilesets';
import { type LevelUniforms, syncUniforms } from './uniforms';
import { wallSurfaceFor } from './walls/wallSurface';
import { createWalls, type WallPart } from './walls/wallView';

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
  const {
    level,
    syncGate,
    tileset,
    sector,
    scope,
    tier,
    freezeStatic,
    place,
    group,
    uniforms,
    paint,
    mask,
    restoreAtmosphere,
    takramAtmo,
    isHub,
    key,
    palette,
    pool,
    levels,
    shadowReach,
    fixtureMat,
    poleMat,
    fixtures,
    monoliths,
    shining,
    glow,
    portalVortex,
    sites,
    zoneAir,
    air,
    liveScreens,
    recording,
    outpostHub,
    foundryHub,
    finaleHall,
    silenceVisuals,
    frustum,
    projection,
    chunks,
    groundHazards,
    pointOfInterest,
    gallery,
    prologueMarkers,
    contactLight,
  } = levelResources(ctx, sim);
  let machines: ReturnType<typeof createShiftMachines> | undefined;
  let fittings: THREE.InstancedMesh[] = [];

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
    const calm = ctx.reducedMotion || !!ctx.reduceFlashing;
    const part = await createLightWalls(level, tileset, uniforms, mask, {
      lively,
      playback: !ctx.testMode,
      calm,
    });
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
    const wallMaps = get(wallSurfaceFor(tileset));
    await monoliths.prepare(wallMaps);
    if (disposed) return;
    floor = createFloor(level, maps, paint, uniforms, tier.detail, tileset, tier.chunkTiles);
    walls = createWalls(level, wallMaps, tier.detail, tileset, tier.chunkTiles, mask, uniforms);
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
    props = createFurniture(level, kitMat, loadedProps, !tier.detail, palette, tileset.id, sites);
    if (props.contact) group.add(props.contact);
    stations = createStations(level, kitMat, tier.detail);
    fittings = growAtWalls(sim, sites, landmarkAnchor, palette).concat(mountFittings(sites, kitMat, palette));
    repairSite = createRepairSiteRig(group, kitMat, sim);
    if (repairSite) {
      recolour(repairSite.broken.geometry, palette, 'dark');
      recolour(repairSite.repaired.geometry, palette);
    }
    if (level.theme === 'hub') {
      machines = createShiftMachines(mounts(level.depth), kitMat, palette);
      fittings.push(...machines.meshes);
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
    await Promise.all([
      stations.ready,
      outpostHub?.ready,
      liveScreens?.ready,
      foundryHub?.ready,
      groundHazards.ready,
      gallery?.ready,
    ]);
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
      lightWalls?.update(uniforms.airTime.value, calm, frustum, !!frame.posing);
      outpostHub?.update(s, frame);
      contactLight?.update(s, frame);
      machines?.update(frame.time, calm, walls?.heightAt);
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
      mask.dispose();
      paint.dispose();
    },
  };
}
