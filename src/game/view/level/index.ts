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
  loadEnvironment,
  loadProp,
  loadSurface,
  type PropTemplate,
  type SurfaceMaps,
} from '../../../engine/assets/loader';
import { PROPS as PROP_MODELS, type PropId, type SurfaceId } from '../../../engine/assets/manifest';
import type { SimEvent } from '../../../sim/events';
import type { Level, PropKind } from '../../../sim/level/schema';
import type { Sim } from '../../../sim/sim';
import { Run } from '../../../sim/traits';
import type { FrameInfo, View, ViewContext } from '../types';
import { createGobos } from './air/gobos';
import { createHalos } from './air/halos';
import { createHaze } from './air/haze';
import { createLitter } from './air/litter';
import { createMotes } from './air/motes';
import { type AirPart, createShafts } from './air/shafts';
import { createSparks } from './air/sparks';
import { createSteam } from './air/steam';
import { createAbyss } from './atmosphere/abyss';
import { createNeonEnvironment } from './atmosphere/environment';
import { applyAtmosphere } from './atmosphere/sky';
import { buildDecalMap } from './floor/decalMap';
import { buildFieldMap } from './floor/fieldMap';
import { floorKinds } from './floor/floorGeometry';
import { createFloorMask } from './floor/floorMask';
import { createFloor, type FloorPart } from './floor/floorView';
import { decalAtlas } from './kit/atlas';
import { createKitMaterial } from './kit/kitMaterial';
import { createFixtureMaterial } from './lights/fixtureMaterial';
import { createFixtures } from './lights/fixturesView';
import { computeFlickerLevels } from './lights/flickerLevels';
import { createGlowDecals } from './lights/glowDecals';
import { KeyLight } from './lights/keyLight';
import { LightPool } from './lights/lightPool';
import { gradeLights } from './lights/palette';
import { PaintLayer } from './paint/paintLayer';
import { placeClutter } from './props/clutter';
import { createProps, type PropsPart } from './props/propsView';
import { createStations, type StationsPart } from './stations/stationsView';
import { ATMOSPHERE, FLOOR, LIGHTNING, TIER } from './tuning';
import { createLevelUniforms, type LevelUniforms, syncUniforms } from './uniforms';
import { buildWallDressing } from './walls/wallDressing';
import { createWalls, type WallPart } from './walls/wallView';
import { createRain, type WeatherPart } from './weather/rain';
import { createSplashes } from './weather/splashes';

export interface LevelView extends View {
  readonly group: THREE.Group;
  /** Resolves when textures are loaded and materials compiled; the group is visible from then. */
  ready: Promise<void>;
  /** lights: real three.js lights this view added (pool + key + fill); props: prop instances. */
  stats(): { lights: number; props: number };
  /** The paint layer (texture of all splats); `paint.texture` can be sampled by other views. */
  readonly paint: PaintLayer;
  /** Shared uniforms (time, focus, azimuth, exitOpen) for effects that want to match the level. */
  readonly uniforms: LevelUniforms;
  /** This frame's flicker level per level light (index as in level.lights). */
  readonly lightLevels: Float32Array;
}

/** Surface sets a level needs: its floor kinds, the wall set and the kit detail sets. */
function neededSets(level: Level, detail: boolean): SurfaceId[] {
  const sets = new Set<SurfaceId>(['concrete_wall', 'rust', 'plywood', 'plastic_dark']);
  for (const k of floorKinds(level)) {
    const look = FLOOR[k];
    if (look) sets.add(look.set);
    if (look?.setB && detail) sets.add(look.setB);
  }
  return [...sets].sort();
}

/** Loads a scanned model, or null when it is missing or fails (the code-built prop stays). */
async function tryProp(id: PropId): Promise<PropTemplate | null> {
  try {
    return await loadProp(id);
  } catch {
    return null;
  }
}

/** The single place where scanned models replace code-built props and clutter is scattered. */
async function dressProps(level: Level, props: PropsPart, clutterMax: number): Promise<void> {
  const ids = Object.keys(PROP_MODELS) as PropId[];
  const kinds = new Set<PropKind>(level.props.map((p) => p.kind));
  const swaps = ids.filter((id) => {
    const k = PROP_MODELS[id].kind;
    return k !== null && kinds.has(k) && id === k;
  });
  const clutter = placeClutter(level, clutterMax);
  const clutterIds = [...clutter.keys()].sort();
  const loaded = await Promise.all([...swaps, ...clutterIds].map(tryProp));
  swaps.forEach((id, i) => {
    const model = loaded[i];
    const kind = PROP_MODELS[id].kind;
    if (model && kind) props.useModel(kind, model);
  });
  clutterIds.forEach((id, i) => {
    const model = loaded[swaps.length + i];
    if (model) props.addClutter(`clutter-${id}`, model, clutter.get(id) ?? []);
  });
}

export function createLevelView(ctx: ViewContext, sim: Sim): LevelView {
  // The view draws a re-graded copy of the level's lights (one key colour per room); the
  // simulation's level is never modified.
  const level: Level = { ...sim.level, lights: gradeLights(sim.level).lights };
  const tier = TIER[ctx.quality.tier];
  const group = new THREE.Group();
  group.name = 'level';
  group.visible = false;
  ctx.scene.add(group);

  const uniforms = createLevelUniforms();
  const paint = new PaintLayer(level.w, level.h);
  const mask = createFloorMask(level);
  const decals = buildDecalMap(level);
  const field = buildFieldMap(level, decals.drains);
  const atlas = decalAtlas();
  const abyss = createAbyss(level, uniforms);
  group.add(abyss.mesh);
  let env: THREE.RenderTarget | null = null;
  try {
    env = createNeonEnvironment(ctx.renderer);
  } catch {
    env = null;
  }
  const restoreAtmosphere = applyAtmosphere(ctx.scene, env?.texture ?? null);
  if (tier.detail) {
    // Detailed tiers: real night street behind the neon panels, for wet-ground reflections.
    loadEnvironment()
      .then((hdri) => {
        if (disposed) return;
        const next = createNeonEnvironment(ctx.renderer, hdri);
        ctx.scene.environment = next.texture;
        env?.dispose();
        env = next;
      })
      .catch(() => {});
  }

  const key = new KeyLight(group, ctx.quality.shadowMapSize);
  const pool = new LightPool(level, ctx.quality.pointLights, group);
  const levels = new Float32Array(level.lights.length).fill(1);

  // Fixtures and fake light (no textures needed).
  const fixtureMat = createFixtureMaterial(uniforms);
  const poleMat = new THREE.MeshStandardNodeMaterial({ color: 0x1c1f23, roughness: 0.55, metalness: 0.6 });
  poleMat.name = 'fixture-poles';
  const fixtures = createFixtures(level, fixtureMat, poleMat);
  const glow = createGlowDecals(level, mask, uniforms, tier.reflectionStreaks);

  // Weather and air.
  const weather: WeatherPart[] = [];
  if (ctx.quality.rainStreaks > 0) weather.push(createRain(ctx.quality.rainStreaks, uniforms, level.seed));
  if (tier.splashes > 0) weather.push(createSplashes(tier.splashes, level, mask, uniforms, level.seed));
  const air: AirPart[] = [];
  if (tier.shafts) air.push(createShafts(level, uniforms));
  air.push(createMotes(level, tier.motes, uniforms));
  if (tier.mist) air.push(createHalos(level, uniforms));
  air.push(createSteam(level, tier.steamVents, uniforms));
  air.push(createSparks(level, uniforms));
  air.push(createLitter(level, tier.litter, uniforms));
  if (tier.haze) air.push(createHaze(uniforms));
  if (tier.gobos) air.push(createGobos(level, mask, uniforms));

  for (const m of fixtures.meshes) group.add(m);
  for (const m of glow.meshes) group.add(m);
  for (const w of weather) group.add(w.mesh);
  for (const a of air) if (a.mesh) group.add(a.mesh);

  // Textured parts arrive asynchronously.
  let floor: FloorPart | null = null;
  let walls: WallPart | null = null;
  let props: PropsPart | null = null;
  let stations: StationsPart | null = null;
  let dressing: THREE.Mesh | null = null;
  let kitMat: THREE.Material | null = null;
  let disposed = false;
  const pendingBreaks: string[] = [];

  const build = async () => {
    const ids = neededSets(level, tier.detail);
    const loaded = await Promise.all(ids.map((id) => loadSurface(id, { height: tier.detail })));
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
    floor = createFloor(level, maps, paint, uniforms, tier.detail, { decals, field, atlas });
    walls = createWalls(level, get('concrete_wall'), get('plywood'), atlas, uniforms, tier.detail);
    kitMat = createKitMaterial(
      'props',
      { rust: get('rust'), plywood: get('plywood'), plastic: get('plastic_dark') },
      uniforms,
    );
    props = createProps(level, kitMat, group, tier.propRadius, tier.modelRadius);
    if (tier.propModels) await dressProps(level, props, tier.clutter);
    if (disposed) return;
    stations = createStations(level, kitMat);
    for (const m of floor.meshes) group.add(m);
    if (walls.mesh) group.add(walls.mesh);
    const dressGeo = buildWallDressing(level, walls.runs, tier.detail);
    if (dressGeo) {
      dressing = new THREE.Mesh(dressGeo, kitMat);
      dressing.name = 'wall-dressing';
      dressing.castShadow = true;
      dressing.receiveShadow = true;
      group.add(dressing);
    }
    if (stations.mesh) group.add(stations.mesh);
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
      case 'paintStripped':
        paint.clear();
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
    stats: () => ({ lights: pool.lights.length + 2, props: props?.count ?? 0 }),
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
      key.fill.intensity = ATMOSPHERE.hemiIntensity * (1 + uniforms.lightning.value * LIGHTNING.fillGain);
      props?.cull(frame.focus.x, frame.focus.z);
    },
    dispose() {
      disposed = true;
      group.removeFromParent();
      restoreAtmosphere();
      env?.dispose();
      key.dispose();
      pool.dispose();
      fixtures.dispose();
      fixtureMat.dispose();
      poleMat.dispose();
      glow.dispose();
      for (const w of weather) w.dispose();
      for (const a of air) a.dispose();
      floor?.dispose();
      walls?.dispose();
      dressing?.geometry.dispose();
      props?.dispose();
      stations?.dispose();
      kitMat?.dispose();
      mask.dispose();
      decals.texture.dispose();
      field.dispose();
      abyss.dispose();
      paint.dispose();
    },
  };
}
