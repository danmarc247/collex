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
  enforceAssetMemoryBudget,
  evictInactiveInstallmentAssets,
  loadPropModel,
  loadSurface,
  type SurfaceMaps,
  setActiveAssetScope,
} from '../../../engine/assets/loader';
import type { SurfaceId } from '../../../engine/assets/manifest';
import type { AssetScope } from '../../../engine/assets/memoryBudget';
import { gameBus } from '../../../engine/bus';
import { createNavPathfinder, type NavPathfinder } from '../../../engine/navigation/pathfinder';
import { buildMeshBvh, disposeMeshBvh } from '../../../engine/physics/bvh';
import { findInstallmentForTileset } from '../../../engine/sectors/manifests';
import type { SimEvent } from '../../../sim/events';
import { hexWorldBounds } from '../../../sim/hex';
import type { Level, PropKind } from '../../../sim/level/schema';
import type { Sim } from '../../../sim/sim';
import { Run } from '../../../sim/traits';
import type { FrameInfo, View, ViewContext } from '../types';
import { createLitter } from './air/litter';
import { createMotes } from './air/motes';
import type { AirPart } from './air/shafts';
import { createSteam } from './air/steam';
import { createNeonEnvironment } from './atmosphere/environment';
import { applyAtmosphere } from './atmosphere/sky';
import { createTakramAtmosphere } from './atmosphere/takramAtmosphere';
import { createFloorMask } from './floor/floorMask';
import { floorSurfaceFor } from './floor/floorSurfaces';
import { createFloor, type FloorPart } from './floor/floorView';
import { createKitMaterial } from './kit/kitMaterial';
import { createFixtureMaterial } from './lights/fixtureMaterial';
import { createFixtures } from './lights/fixturesView';
import { computeFlickerLevels } from './lights/flickerLevels';
import { createGlowDecals } from './lights/glowDecals';
import { KeyLight, keyShadowReach } from './lights/keyLight';
import { LightPool } from './lights/lightPool';
import { PaintLayer } from './paint/paintLayer';
import { createProps, type PropOverride, type PropsPart } from './props/propsView';
import { propSpecsFor } from './props/tilesetProps';
import { createLandmarkAnchor, type LandmarkAnchorPart } from './stations/landmarkAnchor';
import { createPortalVortex } from './stations/portalVortex';
import { createStations, type StationsPart } from './stations/stationsView';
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
function neededSets(_level: Level, tileset: TilesetSpec): SurfaceId[] {
  const sets = new Set<SurfaceId>([
    wallSurfaceFor(tileset),
    floorSurfaceFor(tileset),
    'concrete_wall',
    'rust',
    'plywood',
    'plastic_dark',
  ]);
  return [...sets].sort();
}

let activeInstallmentScope: AssetScope | null = null;

export function createLevelView(ctx: ViewContext, sim: Sim): LevelView {
  const level = sim.level;
  const tileset = resolveTileset(level);
  const inst = findInstallmentForTileset(tileset.id);
  const scope: AssetScope = inst ? (`installment-${inst.id}` as AssetScope) : 'core';
  const switchedScope = activeInstallmentScope !== null && activeInstallmentScope !== scope;
  activeInstallmentScope = scope;
  setActiveAssetScope(scope);
  if (switchedScope) {
    evictInactiveInstallmentAssets(scope);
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

  // Textured parts arrive asynchronously.
  let floor: FloorPart | null = null;
  let walls: WallPart | null = null;
  let props: PropsPart | null = null;
  let stations: StationsPart | null = null;
  let landmarkAnchor: LandmarkAnchorPart | null = null;
  let navPathfinder: NavPathfinder | null = null;
  let kitMat: THREE.Material | null = null;
  const extraMats: THREE.Material[] = [];
  let disposed = false;
  const pendingBreaks: string[] = [];

  const build = async () => {
    const ids = neededSets(level, tileset);
    const landmarkPromise = tier.detail ? createLandmarkAnchor(level, tileset) : Promise.resolve(null);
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
    // Photorealistic CC0 Poly Haven PBR props (WebP + meshopt optimized, instanced in 1 draw call per kind).
    const propSpecs = tier.detail ? propSpecsFor(tileset) : [];
    const [loadedProps, resolvedLandmark] = await Promise.all([
      Promise.all(propSpecs.map(([, name, h]) => loadPropModel(name, h))),
      landmarkPromise,
    ]);
    if (disposed) {
      resolvedLandmark?.dispose();
      return;
    }
    landmarkAnchor = resolvedLandmark;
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
    navPathfinder = createNavPathfinder(floor.meshes);
    gameBus.emit('level:built', level);
    for (const tag of pendingBreaks) props.breakByTag(tag);
    pendingBreaks.length = 0;
    group.visible = true;
    await ctx.renderer.compileAsync(ctx.scene, ctx.camera);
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
      computeFlickerLevels(level, frame.tick, ctx.reducedMotion, levels);
      pool.update(levels, frame.focus.x, frame.focus.z, frame.dt);
      fixtures.setLevels(levels);
      glow.update(levels, pool.weights);
      for (let i = 0; i < air.length; i++) air[i]?.update(levels);
      key.follow(frame.focus.x, frame.focus.z);
      props?.cull(ctx.camera, frame.focus.x, frame.focus.z, shadowReach);
      stations?.update(frame.time);
    },
    dispose() {
      disposed = true;
      group.removeFromParent();
      restoreAtmosphere();
      takramAtmo.dispose();
      navPathfinder?.dispose();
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
      mask.dispose();
      paint.dispose();
    },
  };
}
