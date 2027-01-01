/**
 * The stations of a level. Gate and exit are kit pieces in one mesh. The other stations of an outpost are
 * models, merged into a second mesh in the colours of the Sector, with the people who work there
 * (operatorFigure.ts). They load behind the loading screen (`ready`).
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { createDisposalBag } from '../../../../engine/disposalBag';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import type { Level, Station } from '../../../../sim/level';
import { createPersonMaterial } from '../../actors/people/personSurface';
import type { FigureSkin } from '../../actors/skin/maps';
import { addContour } from '../../ink/contour';
import { withContour } from '../../ink/edges';
import { inked } from '../../ink/hatch';
import { contoursOn } from '../../ink/look';
import type { HubOperatorAnchor } from '../../types';
import { recolour } from '../harmony/finishes';
import { ZONE_PALETTES } from '../harmony/zonePalettes';
import { resolveTileset } from '../tilesets';
import { createFoundrySigns } from './foundrySigns';
import { frustumOf } from './frustumOf';
import { OperatorFigure, type OperatorScene } from './operatorFigure';
import { loadHubOperatorTemplate } from './operatorModel';
import { operatorPhase } from './operatorMotion';
import { STATION_BUILDERS, standIn } from './stationBuilders';
import {
  HUB_STATION_ASSETS,
  type HubOperatorGlbId,
  type HubStationGlbId,
  loadHubStationTemplate,
  operatorAt,
  type StationTemplate,
} from './stationModels';
import { createStationMaterial, STATION_PALETTES } from './stationPalette';

export interface StationsPart {
  /** Where the people of the stations stand, for the pointer. Filled once `ready`. */
  readonly operatorAnchors?: readonly HubOperatorAnchor[];
  readonly mesh: THREE.Object3D | null;
  readonly ready: Promise<void>;
  /** Without a scene the operators keep their pose. */
  update(time: number, scene?: OperatorScene, sharedFrustum?: THREE.Frustum): void;
  dispose(): void;
}

/** Radius round a station that holds its model and the shadow of it. */
const MODEL_RADIUS = 2;

const placeOf = (s: Station): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationY((s.rot * Math.PI) / 2).setPosition(s.x, 0, s.z);

/** One mesh from geometries that belong to it. */
function mergedMesh(name: string, parts: THREE.BufferGeometry[], material: THREE.Material): THREE.Mesh {
  const geometry = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function kitGeometry(s: Station, build: typeof standIn): THREE.BufferGeometry {
  return build().applyMatrix4(placeOf(s));
}

/** The files behind the stations of an outpost. */
function assetsOf(level: Level): { stations: HubStationGlbId[]; operators: HubOperatorGlbId[] } {
  const specs = level.stations.flatMap((s) => HUB_STATION_ASSETS[s.kind] ?? []);
  const outpost = resolveTileset(level).id;
  return {
    stations: [...new Set(specs.map((spec) => spec.stationGlb))],
    operators: [...new Set(specs.flatMap((spec) => operatorAt(spec, outpost) ?? []))],
  };
}

/** Starts the station downloads early; createStations then reads them from the cache. */
export function prefetchStationAssets(level: Level, detail = true): void {
  const { stations, operators } = assetsOf(level);
  for (const id of stations) void loadHubStationTemplate(id);
  for (const id of operators) void loadHubOperatorTemplate(id, detail);
}

/** Without `detail` the operators have their simple version. */
export function createStations(level: Level, material: THREE.Material, detail = true): StationsPart {
  if (level.stations.length === 0) {
    return { mesh: null, ready: Promise.resolve(), update() {}, dispose() {} };
  }
  const tileset = resolveTileset(level).id;
  const palette = STATION_PALETTES[tileset];
  const root = new THREE.Group();
  root.name = 'stations';
  const bag = createDisposalBag();
  const operators: OperatorFigure[] = [];
  const operatorAnchors: HubOperatorAnchor[] = [];
  const signs = tileset === 'hub_foundry' ? bag.track(createFoundrySigns(level.stations)) : null;
  if (signs) root.add(signs.group);
  let modelsGroup: THREE.Group | null = null;
  const models: { mesh: THREE.Mesh; spheres: THREE.Sphere[] }[] = [];
  const modelSpheres: THREE.Sphere[] = [];
  let disposed = false;

  const addMesh = (mesh: THREE.Mesh): void => {
    bag.geometry(mesh.geometry);
    root.add(mesh);
    freezeStaticSubtree(mesh);
  };

  const built = level.stations.flatMap((s) => {
    const build = STATION_BUILDERS[s.kind];
    if (!build) return [];
    const piece = kitGeometry(s, () => build(tileset));
    recolour(piece, ZONE_PALETTES[tileset]);
    return [piece];
  });
  if (built.length > 0) {
    const kit = mergedMesh('stations-kit', built, material);
    addContour(kit);
    addMesh(kit);
  }

  const addModels = (loaded: ReadonlyMap<HubStationGlbId, StationTemplate | null>): void => {
    // Each station GLB holds its own full-sheet texture atlas, so merge instances per station type.
    const groups = new Map<
      HubStationGlbId,
      { source: THREE.MeshStandardNodeMaterial; parts: THREE.BufferGeometry[]; spheres: THREE.Sphere[] }
    >();
    const missing: THREE.BufferGeometry[] = [];
    for (const s of level.stations) {
      const spec = HUB_STATION_ASSETS[s.kind];
      if (!spec) continue;
      const template = loaded.get(spec.stationGlb);
      if (template) {
        let entry = groups.get(spec.stationGlb);
        if (!entry) {
          entry = { source: template.material, parts: [], spheres: [] };
          groups.set(spec.stationGlb, entry);
        }
        const sphere = new THREE.Sphere(new THREE.Vector3(s.x, 1, s.z), MODEL_RADIUS);
        entry.parts.push(template.geometry.clone().applyMatrix4(placeOf(s)));
        entry.spheres.push(sphere);
        modelSpheres.push(sphere);
      } else missing.push(kitGeometry(s, standIn));
    }
    if (groups.size > 0) {
      modelsGroup = new THREE.Group();
      modelsGroup.name = 'stations-models';
      for (const [id, { source, parts, spheres }] of groups) {
        const look = bag.material(createStationMaterial(source, palette));
        const mesh = mergedMesh(`stations-models-${id}`, parts, look);
        if (contoursOn()) withContour(mesh.geometry);
        inked(look);
        bag.geometry(mesh.geometry);
        modelsGroup.add(mesh);
        models.push({ mesh, spheres });
      }
      root.add(modelsGroup);
      freezeStaticSubtree(modelsGroup);
    }
    if (missing.length > 0) addMesh(mergedMesh('stations-stand-ins', missing, material));
  };

  const addOperators = async (): Promise<void> => {
    const staffed = level.stations.flatMap((s) => {
      const spec = HUB_STATION_ASSETS[s.kind];
      const glb = spec && operatorAt(spec, tileset);
      return glb && spec.operator ? [{ s, glb, operator: spec.operator }] : [];
    });
    const templates = await Promise.all(staffed.map(({ glb }) => loadHubOperatorTemplate(glb, detail)));
    if (disposed) return;
    const looks = new Map<FigureSkin | null, THREE.MeshStandardNodeMaterial>();
    staffed.forEach(({ s, glb, operator }, i) => {
      const template = templates[i];
      if (!template) return;
      const skin = template.skin ?? null;
      let look = looks.get(skin);
      if (!look) {
        look = bag.material(createPersonMaterial(palette, 'apart', skin));
        looks.set(skin, look);
      }
      const place = new THREE.Group();
      place.name = `hub-station-${s.kind}`;
      place.applyMatrix4(placeOf(s));
      const figure = bag.track(
        new OperatorFigure(template, operatorPhase(level.seed, i), operator.yaw, look),
      );
      figure.root.name = `operator-${glb}`;
      figure.root.userData.dynamicMatrix = true;
      figure.root.position.set(operator.x, 0, operator.z);
      place.add(figure.root);
      root.add(place);
      freezeStaticSubtree(place);
      const { x, z } = figure.root.getWorldPosition(new THREE.Vector3());
      operatorAnchors.push({ kind: s.kind, x, z });
      operators.push(figure);
    });
  };

  const load = async (): Promise<void> => {
    const { stations } = assetsOf(level);
    const people = addOperators();
    const templates = await Promise.all(stations.map((id) => loadHubStationTemplate(id)));
    if (!disposed) addModels(new Map(stations.map((id, i) => [id, templates[i] ?? null])));
    await people;
  };

  return {
    mesh: root,
    operatorAnchors,
    ready: load(),
    update(time, scene, sharedFrustum) {
      if (disposed) return;
      signs?.update(Number.isFinite(time) ? time : 0, scene?.calm);
      if (!scene) return;
      // The meshes span the whole outpost, so their own bounds would never leave the picture.
      const seen = sharedFrustum ?? frustumOf(scene.camera);
      if (modelsGroup) {
        let anyVisible = false;
        for (const entry of models) {
          const visible = entry.spheres.some((sphere) => seen.intersectsSphere(sphere));
          entry.mesh.visible = visible;
          if (visible) anyVisible = true;
        }
        modelsGroup.visible = anyVisible;
      }
      for (const operator of operators) operator.update(time, scene, seen);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      bag.dispose();
      operators.length = 0;
      root.clear();
    },
  };
}
