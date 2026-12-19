/**
 * Stations view: renders the level's station landmarks.
 *
 * Non-Hub-I levels merge all stations into ONE static mesh (kit material) with shader-driven
 * effects. Outpost-04 Hub I (`projection_sanctuary`) keeps that merged procedural mesh as an
 * immediate fallback while asynchronously loading the forged gritty brutalist station GLBs and
 * pairing them with animated Outpost-04 operator GLBs.
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import type { Level, Station } from '../../../../sim/level/schema';
import { PartKit } from '../kit/partKit';
import { resolveTileset } from '../tilesets';
import {
  HUB_I_STATION_ASSETS,
  type HubOperatorGlbId,
  type HubStationGlbId,
  instantiateOperatorRig,
  instantiateStationGroup,
  loadHubOperatorTemplate,
  loadHubStationTemplate,
  type MergedStationTemplate,
  type OperatorAnimHandle,
  type OperatorTemplate,
  STATION_BUILDERS,
} from './stationBuilders';

export interface StationsPart {
  readonly mesh: THREE.Mesh | null;
  readonly ready: Promise<void>;
  update(time: number): void;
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
  const isHubI = resolveTileset(level).id === 'projection_sanctuary';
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
  const operators: OperatorAnimHandle[] = [];

  const stationIds = new Set<HubStationGlbId>();
  const operatorIds = new Set<HubOperatorGlbId>();
  for (const s of level.stations) {
    const spec = HUB_I_STATION_ASSETS[s.kind];
    if (!spec) continue;
    stationIds.add(spec.stationGlb);
    if (spec.operatorGlb) operatorIds.add(spec.operatorGlb);
  }

  const stationList = [...stationIds];
  const operatorList = [...operatorIds];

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
          const phase = (i * 1.37) % (Math.PI * 2);
          const op = instantiateOperatorRig(opTpl, spec.operatorGlb, phase);
          const offset = spec.operatorOffset ?? [-1.35, 0, 0.35];
          op.root.position.set(offset[0], offset[1], offset[2]);
          op.root.rotation.y = spec.operatorRotY ?? 0.38;
          stationGroup.add(op.root);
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
    ready,
    update(time: number) {
      for (let i = 0; i < operators.length; i++) {
        const op = operators[i];
        if (!op) continue;
        const t = time + op.phase;
        const breath = Math.sin(t * 1.9) * 0.011;
        op.root.scale.set(1 - breath * 0.35, 1 + breath, 1 - breath * 0.35);
        op.headPivot.rotation.y = Math.sin(t * 0.72) * 0.22 + Math.sin(t * 0.31) * 0.08;
        op.headPivot.rotation.x = Math.sin(t * 1.05 + 0.6) * 0.045;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of glbGroups) g.removeFromParent();
      glbGroups.length = 0;
      operators.length = 0;
      activeFallbackGeo?.dispose();
    },
  };
}
