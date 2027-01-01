/**
 * Level view built from `sim.level` on each `level` event:
 *  - floor (one mesh per surface kind, wet layer, paint layer)       floor/
 *  - walls (merged, solid; nothing fades them)                       walls/
 *  - props (one InstancedMesh per kind) and station landmarks         props/, stations/, kit/
 *  - light fixtures, real light pool, glow pools, reflection streaks  lights/
 *  - key light, hemisphere fill, fog, neon environment                lights/keyLight, atmosphere/
 */
import * as THREE from 'three/webgpu';
import { activateLevelAssets } from '../../../engine/assets/loader';
import type { AssetScope } from '../../../engine/assets/memoryBudget';
import { findSectorForTileset } from '../../../engine/sectors/manifests';
import { hexWorldBounds } from '../../../sim/core';
import type { Sim } from '../../../sim/world/sim';
import { setInkTier } from '../ink/look';
import { createRecording } from '../recording';
import type { ViewContext } from '../types';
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
import { createGroundHazards } from './groundHazards';
import { zoneLights } from './harmony/zoneLights';
import { ZONE_PALETTES } from './harmony/zonePalettes';
import { createFoundryHubLandmarksRig, type FoundryHubLandmarksRig } from './hubLandmarks';
import { createFixtureMaterial } from './lights/fixtureMaterial';
import { createFixtures, createPoleMaterial } from './lights/fixturesView';
import { createGlowDecals } from './lights/glowDecals';
import { KeyLight, keyShadowReach } from './lights/keyLight';
import { LightPool } from './lights/lightPool';
import { createLocalLight } from './lights/localLight';
import { createStrewn } from './litter/strewn';
import { createLiveScreens } from './liveScreens';
import { createOutpostHubMount } from './outpostHubMount';
import { PaintLayer } from './paint/paintLayer';
import { createNeonPictures } from './pictures';
import { createPointOfInterestView } from './pointOfInterestView';
import { createPrologueMarkers, isPrologueCorridorLevel } from './prologueMarkers';
import { serviceSites } from './serviceDrops';
import { createPortalVortex } from './stations/portalVortex';
import { trackGate } from './stations/trackGate';
import { resolveTileset } from './tilesets';
import { createMonoliths } from './towers';
import { TIER } from './tuning';
import { createLevelUniforms } from './uniforms';
import { createLevelWeather } from './weather/zoneWeather';

export function levelResources(ctx: ViewContext, sim: Sim) {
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
    everyFrame: ctx.quality.tier === 'ultra',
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

  return {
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
  };
}
