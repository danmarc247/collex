/**
 * Stations view: renders the level's station landmarks.
 *
 * Non-Hub-I levels merge all stations into ONE static mesh (kit material) with shader-driven
 * effects. Outpost-04 Hub I (`projection_sanctuary`) keeps that merged procedural mesh as an
 * immediate fallback while asynchronously loading the forged gritty brutalist station GLBs and
 * the operators who work there (operatorFigure.ts). The staff of the other outposts are actors
 * (view/actors/cast.ts).
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import {
  createTerminalHologramMaterial,
  type TerminalHologramMaterial,
} from '../../../../engine/materials/terminalHologram';
import type { Level, Station, StationKind } from '../../../../sim/level';
import type { HubOperatorAnchor } from '../../types';
import { PartKit } from '../kit/partKit';
import { resolveTileset } from '../tilesets';
import { OperatorFigure, type OperatorScene } from './operatorFigure';
import { loadHubOperatorTemplate, type OperatorTemplate } from './operatorModel';
import { operatorPhase } from './operatorMotion';
import {
  HUB_I_STATION_ASSETS,
  type HubOperatorGlbId,
  type HubStationGlbId,
  instantiateStationGroup,
  loadHubStationTemplate,
  type MergedStationTemplate,
  STATION_BUILDERS,
} from './stationBuilders';

export interface StationsPart {
  readonly operatorAnchors?: readonly HubOperatorAnchor[];
  readonly mesh: THREE.Mesh | null;
  readonly ready: Promise<void>;
  /** Without a scene the operators keep their pose. */
  update(time: number, scene?: OperatorScene): void;
  dispose(): void;
}

function emptyKitGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(2), 2));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3), 3));
  geo.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(4), 4));
  geo.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(1), 1));
  geo.setDrawRange(0, 0);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
  return geo;
}

function buildFallbackGeometry(
  stations: readonly Station[],
  skipIndices?: ReadonlySet<number>,
): THREE.BufferGeometry | null {
  const geos: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  for (let i = 0; i < stations.length; i++) {
    if (skipIndices?.has(i)) continue;
    const s = stations[i];
    if (!s) continue;
    const k = new PartKit();
    STATION_BUILDERS[s.kind](k);
    const g = k.build();
    m.makeRotationY((s.rot * Math.PI) / 2).setPosition(s.x, 0, s.z);
    g.applyMatrix4(m);
    geos.push(g);
  }
  if (geos.length === 0) return emptyKitGeometry();
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!merged) return null;
  merged.computeBoundingSphere();
  return merged;
}

/** The station and operator GLBs a level draws. Only Hub I uses them. */
function stationAssetIds(level: Level): { stations: HubStationGlbId[]; operators: HubOperatorGlbId[] } {
  const stations = new Set<HubStationGlbId>();
  const operators = new Set<HubOperatorGlbId>();
  if (resolveTileset(level).id === 'projection_sanctuary') {
    for (const s of level.stations) {
      const spec = HUB_I_STATION_ASSETS[s.kind];
      if (!spec) continue;
      stations.add(spec.stationGlb);
      if (spec.operatorGlb) operators.add(spec.operatorGlb);
    }
  }
  return { stations: [...stations], operators: [...operators] };
}

/** Starts the station downloads early; createStations then reads them from the cache. */
export function prefetchStationAssets(level: Level): void {
  const ids = stationAssetIds(level);
  for (const id of ids.stations) void loadHubStationTemplate(id);
  for (const id of ids.operators) void loadHubOperatorTemplate(id);
}

export function createStations(level: Level, material: THREE.Material): StationsPart {
  if (level.stations.length === 0) {
    return { mesh: null, ready: Promise.resolve(), update() {}, dispose() {} };
  }

  let activeFallbackGeo = buildFallbackGeometry(level.stations);
  if (!activeFallbackGeo) {
    return { mesh: null, ready: Promise.resolve(), update() {}, dispose() {} };
  }

  const mesh = new THREE.Mesh(activeFallbackGeo, material);
  mesh.name = 'stations';
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  let disposed = false;
  const tilesetId = resolveTileset(level).id;
  const isHubI = tilesetId === 'projection_sanctuary';
  const isHubII = tilesetId === 'hub_foundry';

  if (isHubII) {
    const FOUNDRY_HOLO_COLORS: Readonly<Record<StationKind, { accent: number; secondary: number }>> = {
      merchant: { accent: 0xffb347, secondary: 0x18e0d0 },
      gaffer: { accent: 0xff6a1f, secondary: 0xffb347 },
      supervisor: { accent: 0x18e0d0, secondary: 0x7a3cff },
      vending: { accent: 0x18e0d0, secondary: 0xffb347 },
      proptable: { accent: 0xc8922a, secondary: 0x18e0d0 },
      dubbing: { accent: 0xd1123f, secondary: 0x18e0d0 },
      gate: { accent: 0x18e0d0, secondary: 0xffb347 },
      exit: { accent: 0x18e0d0, secondary: 0xffb347 },
    };

    const signGeo = new THREE.PlaneGeometry(1.75, 0.72);
    const projectorGeo = new THREE.CylinderGeometry(0.42, 0.54, 0.46, 12, 1, true);
    const holoMaterials: TerminalHologramMaterial[] = [];
    const holoGroups: THREE.Group[] = [];
    const holoSignMeshes: THREE.Mesh[] = [];

    const uniqueKinds = new Set<StationKind>();
    for (const s of level.stations) uniqueKinds.add(s.kind);
    const matByKind = new Map<StationKind, TerminalHologramMaterial>();
    for (const kind of uniqueKinds) {
      const pal = FOUNDRY_HOLO_COLORS[kind];
      const holoMat = createTerminalHologramMaterial({
        accentHex: pal.accent,
        secondaryHex: pal.secondary,
        baseOpacity: 0.84,
        name: `hub2_terminal_holo_${kind}`,
      });
      matByKind.set(kind, holoMat);
      holoMaterials.push(holoMat);
    }

    for (let i = 0; i < level.stations.length; i++) {
      const s = level.stations[i];
      if (!s) continue;
      const holoMat = matByKind.get(s.kind);
      if (!holoMat) continue;

      const stationHoloGroup = new THREE.Group();
      stationHoloGroup.name = `hub2-station-holo-${s.kind}-${i}`;
      stationHoloGroup.position.set(s.x, 0, s.z);
      stationHoloGroup.rotation.y = (s.rot * Math.PI) / 2;

      const signMesh = new THREE.Mesh(signGeo, holoMat.material);
      signMesh.name = `hub2-holo-sign-${s.kind}`;
      signMesh.position.set(0, 2.38, s.kind === 'gate' ? 0.35 : -0.35);
      signMesh.renderOrder = 4;

      const projectorMesh = new THREE.Mesh(projectorGeo, holoMat.material);
      projectorMesh.name = `hub2-holo-projector-${s.kind}`;
      projectorMesh.position.set(0, 1.48, 0.15);
      projectorMesh.renderOrder = 3;

      stationHoloGroup.add(signMesh, projectorMesh);
      mesh.add(stationHoloGroup);
      holoGroups.push(stationHoloGroup);
      holoSignMeshes.push(signMesh);
    }

    return {
      mesh,
      ready: Promise.resolve(),
      update(time: number) {
        if (disposed) return;
        const safeTime = Number.isFinite(time) ? time : 0;
        for (let i = 0; i < holoMaterials.length; i++) {
          holoMaterials[i]?.update(safeTime, 1.0);
        }
        for (let i = 0; i < holoSignMeshes.length; i++) {
          const signMesh = holoSignMeshes[i];
          if (!signMesh) continue;
          signMesh.position.y = 2.38 + Math.sin(safeTime * 2.1 + i * 0.9) * 0.035;
        }
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        for (const g of holoGroups) g.removeFromParent();
        holoGroups.length = 0;
        holoSignMeshes.length = 0;
        for (const hm of holoMaterials) hm.dispose();
        holoMaterials.length = 0;
        signGeo.dispose();
        projectorGeo.dispose();
        activeFallbackGeo?.dispose();
      },
    };
  }

  if (!isHubI) {
    return {
      mesh,
      ready: Promise.resolve(),
      update() {},
      dispose() {
        if (disposed) return;
        disposed = true;
        activeFallbackGeo?.dispose();
      },
    };
  }

  const glbGroups: THREE.Group[] = [];
  const operators: OperatorFigure[] = [];
  const operatorAnchors: HubOperatorAnchor[] = [];

  const { stations: stationList, operators: operatorList } = stationAssetIds(level);

  const ready = Promise.all([
    Promise.all(stationList.map((id) => loadHubStationTemplate(id))),
    Promise.all(operatorList.map((id) => loadHubOperatorTemplate(id))),
  ]).then(([loadedStations, loadedOperators]) => {
    if (disposed) return;

    const stationTemplates = new Map<HubStationGlbId, MergedStationTemplate | null>();
    stationList.forEach((id, idx) => {
      stationTemplates.set(id, loadedStations[idx] ?? null);
    });
    const operatorTemplates = new Map<HubOperatorGlbId, OperatorTemplate | null>();
    operatorList.forEach((id, idx) => {
      operatorTemplates.set(id, loadedOperators[idx] ?? null);
    });

    const replaced = new Set<number>();
    for (let i = 0; i < level.stations.length; i++) {
      const s = level.stations[i];
      if (!s) continue;
      const spec = HUB_I_STATION_ASSETS[s.kind];
      if (!spec) continue;
      const stationTpl = stationTemplates.get(spec.stationGlb) ?? null;
      if (!stationTpl) continue;

      const stationGroup = new THREE.Group();
      stationGroup.name = `hub-station-${s.kind}`;
      stationGroup.position.set(s.x, 0, s.z);
      stationGroup.rotation.y = (s.rot * Math.PI) / 2;
      stationGroup.add(instantiateStationGroup(stationTpl, s.kind));

      if (spec.operatorGlb) {
        const opTpl = operatorTemplates.get(spec.operatorGlb) ?? null;
        if (opTpl) {
          const phase = operatorPhase(level.seed, operators.length);
          const op = new OperatorFigure(opTpl, phase, spec.operatorRotY ?? 0.38);
          op.root.name = `operator-${spec.operatorGlb}`;
          const offset = spec.operatorOffset ?? [-1.35, 0, 0.35];
          op.root.position.set(offset[0], offset[1], offset[2]);
          stationGroup.add(op.root);
          const { x, z } = op.root.getWorldPosition(new THREE.Vector3());
          operatorAnchors.push({ kind: s.kind, x, z });
          operators.push(op);
        }
      }

      mesh.add(stationGroup);
      glbGroups.push(stationGroup);
      replaced.add(i);
    }

    if (replaced.size > 0) {
      const nextGeo = buildFallbackGeometry(level.stations, replaced);
      if (nextGeo) {
        mesh.geometry = nextGeo;
        activeFallbackGeo?.dispose();
        activeFallbackGeo = nextGeo;
      }
    }
  });

  return {
    mesh,
    operatorAnchors,
    ready,
    update(time: number, scene?: OperatorScene) {
      if (!scene) return;
      for (const operator of operators) operator.update(time, scene);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of glbGroups) g.removeFromParent();
      glbGroups.length = 0;
      for (const operator of operators) operator.dispose();
      operators.length = 0;
      activeFallbackGeo?.dispose();
    },
  };
}
