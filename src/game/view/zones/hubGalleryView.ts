import { castModel } from '../actors/foundry';
import { screenPlate } from '../atmosphere';
/**
 * Outpost III (`hub_gallery` — Optic Sanctuary) WebGPU/TSL view.
 *
 * Strictly read-only view sync over `HubGalleryState`:
 *  - Optic sanctuary landmark arches & elevated gallery plinths
 *  - the console at the gate; the other stations are models (`view/level/stations`)
 *  - 3 bi-directional portal frames (`bloom_gallery`, `triptych_monolith`, `polarized_prism`)
 *
 * Uses `three/webgpu` and `three/tsl` exclusively (WebGPU + WebGL 2 fallback safe).
 * Pre-allocates all geometries and materials once and disposes cleanly with zero GPU leaks.
 */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  abs,
  clamp,
  color,
  dot,
  float,
  max,
  mix,
  normalView,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { createDisposalBag } from '../../../engine/disposalBag';
import { freezeStaticSubtree } from '../../../engine/freezeStatic';
import { hexToWorld } from '../../../sim/core';
import {
  HUB_GALLERY_PORTAL_ANCHORS,
  HUB_GALLERY_TERMINALS,
  HUB_GALLERY_ZONE_PARAMS,
  type HubGalleryPortalAnchorId,
  type HubGalleryState,
} from '../../../sim/systems';
import { type DeviceName, mountDevices, waitingDevice } from '../level/devices/deviceModels';
import { HUB_STATION_ASSETS } from '../level/stations/stationModels';

const MAX_HUB_EMISSIVE = 2.4;

const TERMINAL_ACCENTS: Readonly<Record<string, number>> = Object.freeze({
  rearm_supply: 0x36f2ff,
  optics_calibration: 0xff38b8,
  bounty_manifest: 0xffc857,
  stash_vault: 0x7a3cff,
  modding_workbench: 0x3ef4d8,
  lore_telemetry: 0xb56bff,
  transit_gate: 0xff5fa2,
});

const PORTAL_ACCENTS: Readonly<Record<HubGalleryPortalAnchorId, number>> = Object.freeze({
  portal_bloom_gallery: 0xff48c4,
  portal_triptych_monolith: 0xffc857,
  portal_polarized_prism: 0x05d9e8,
});

interface TerminalRig {
  readonly id: string;
  readonly root: THREE.Group;
  readonly screenMesh: THREE.Mesh;
  readonly beaconMesh: THREE.Mesh;
  readonly uPulse: THREE.UniformNode<'float', number>;
  readonly uReady: THREE.UniformNode<'float', number>;
}

interface PortalRig {
  readonly id: HubGalleryPortalAnchorId;
  readonly root: THREE.Group;
  readonly apertureMesh: THREE.Mesh;
  readonly uUnlocked: THREE.UniformNode<'float', number>;
}

export interface HubGalleryView {
  /** Pillars, beams, plinths and console are read. */
  readonly ready: Promise<void>;
  readonly group: THREE.Group;
  readonly landmarkGroup: THREE.Group;
  readonly portalCount: number;
  update(state: HubGalleryState, timeSec: number): void;
  dispose(): void;
}

function createTerminalScreenMaterial(
  accentHex: number,
  uTime: THREE.UniformNode<'float', number>,
  uPulse: THREE.UniformNode<'float', number>,
  uReady: THREE.UniformNode<'float', number>,
  name: string,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.24,
    metalness: 0.35,
  });
  mat.name = name;

  const uvCoord = uv();
  const scanline = sin(uvCoord.y.mul(42.0).sub(uTime.mul(4.5)))
    .mul(0.15)
    .add(0.85);
  const borderMask = smoothstep(0.02, 0.12, uvCoord.x)
    .mul(smoothstep(0.02, 0.12, float(1).sub(uvCoord.x)))
    .mul(smoothstep(0.02, 0.12, uvCoord.y))
    .mul(smoothstep(0.02, 0.12, float(1).sub(uvCoord.y)));

  const idleColor = color(0x161c2c);
  const accentColor = color(accentHex);
  const cooldownColor = color(0xffa94d);

  const activeHue = mix(cooldownColor, accentColor, clamp(uReady, 0, 1));
  const baseCol = mix(idleColor, activeHue, borderMask.mul(0.55).add(0.25));
  const emissiveRaw = activeHue
    .mul(scanline)
    .mul(clamp(uPulse, 0.15, 1.5))
    .mul(float(0.55).add(borderMask.mul(0.65)));

  mat.colorNode = vec4(baseCol, float(1));
  mat.emissiveNode = emissiveRaw.min(vec3(MAX_HUB_EMISSIVE, MAX_HUB_EMISSIVE, MAX_HUB_EMISSIVE));
  return mat;
}

function createPortalVeilMaterial(
  accentHex: number,
  uTime: THREE.UniformNode<'float', number>,
  uUnlocked: THREE.UniformNode<'float', number>,
  name: string,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    roughness: 0.15,
    metalness: 0.25,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  mat.name = name;

  const centered = uv().sub(0.5).mul(2.0);
  const radial = centered.length();
  const ripple = sin(radial.mul(10.0).sub(uTime.mul(3.6)))
    .mul(0.22)
    .add(0.78);
  const edgeFade = smoothstep(0.35, 1.05, radial).oneMinus();

  const ndotv = clamp(abs(dot(normalView, positionViewDirection)), 0, 1);
  const fresnel = pow(max(float(0.0001), float(1).sub(ndotv)), 2.2);

  const lockedCol = color(0x1b1628);
  const openCol = color(accentHex);
  const activeCol = mix(lockedCol, openCol, clamp(uUnlocked, 0, 1));

  const emissiveRaw = activeCol
    .mul(ripple.mul(0.65).add(fresnel.mul(0.75)))
    .mul(float(0.18).add(clamp(uUnlocked, 0, 1).mul(1.25)));
  const alpha = clamp(edgeFade.mul(float(0.22).add(clamp(uUnlocked, 0, 1).mul(0.58))), 0.08, 0.88);

  mat.colorNode = vec4(activeCol, alpha);
  mat.emissiveNode = emissiveRaw.min(vec3(MAX_HUB_EMISSIVE, MAX_HUB_EMISSIVE, MAX_HUB_EMISSIVE));
  mat.opacityNode = alpha;
  return mat;
}

function bakeTranslatedPart(
  source: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  const clone = source.clone();
  clone.translate(x, y, z);
  return clone;
}

function mergeStaticBatch(parts: readonly THREE.BufferGeometry[], name: string): THREE.BufferGeometry {
  const merged = mergeGeometries(parts as THREE.BufferGeometry[], false);
  if (!merged) {
    throw new Error(`hubGalleryView: mergeGeometries failed for ${name}`);
  }
  merged.name = name;
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds the Outpost III (`hub_gallery`) WebGPU/TSL landmark, terminal, and portal view.
 */
export function createHubGalleryView(initialState: HubGalleryState): HubGalleryView {
  const group = new THREE.Group();
  group.name = 'hub_gallery_view';

  const landmarkGroup = new THREE.Group();
  landmarkGroup.name = 'hub_gallery_landmarks';
  group.add(landmarkGroup);

  const uTime = uniform(0);
  const bag = createDisposalBag();

  const archEmissiveMat = bag.material(
    new THREE.MeshStandardNodeMaterial({
      color: 0x2a1a46,
      roughness: 0.22,
      metalness: 0.4,
    }),
  );
  archEmissiveMat.name = 'hub_gallery_arch_trim_mat';
  const archPulse = sin(uTime.mul(1.8)).mul(0.2).add(0.8);
  archEmissiveMat.emissiveNode = mix(
    color(HUB_GALLERY_ZONE_PARAMS.colorGrading.primaryTint),
    color(HUB_GALLERY_ZONE_PARAMS.colorGrading.accentTint),
    sin(uTime.mul(0.7)).mul(0.5).add(0.5),
  )
    .mul(archPulse)
    .mul(0.9)
    .min(vec3(MAX_HUB_EMISSIVE, MAX_HUB_EMISSIVE, MAX_HUB_EMISSIVE));

  // Crystals: dark facets that light up only where they turn away from the eye, so their shape stays readable.
  const crystalMat = bag.material(
    new THREE.MeshStandardNodeMaterial({
      color: 0x3a2a5c,
      roughness: 0.18,
      metalness: 0.55,
      flatShading: true,
    }),
  );
  crystalMat.name = 'hub_gallery_crystal_mat';
  const crystalRim = normalView.dot(positionViewDirection).abs().oneMinus().pow(3);
  crystalMat.emissiveNode = color(HUB_GALLERY_ZONE_PARAMS.colorGrading.primaryTint)
    .mul(crystalRim.mul(0.85).add(0.03))
    .mul(archPulse);

  // The hub's definitions count map cells; the level places cell (col, row) on the hex grid.
  const spawnX = HUB_GALLERY_ZONE_PARAMS.spawnCell[0];
  const world = (col: number, row: number) => hexToWorld(col, row);

  // Pillars, beams and plinths come from one file and fill two batches once it is read.
  const waiting = waitingDevice(bag);
  const batch = (name: string) => {
    const mesh = new THREE.Mesh(waiting.geometry, waiting.material);
    mesh.name = name;
    mesh.visible = false;
    landmarkGroup.add(mesh);
    return mesh;
  };
  const stoneMesh = batch('hub_gallery_static_stone');
  const metalMesh = batch('hub_gallery_static_metal');
  type Placed = readonly [name: DeviceName, x: number, y: number, z: number];
  const stone: Placed[] = [];
  const metal: Placed[] = [];

  const plinthCoords: readonly (readonly [number, number])[] = [
    [spawnX - 6, 12],
    [spawnX + 6, 12],
    [spawnX - 6, 19],
    [spawnX + 6, 19],
  ];
  const plinthPositions: { readonly x: number; readonly z: number }[] = [];

  const activeTerminals = HUB_GALLERY_TERMINALS.filter((def) => !HUB_STATION_ASSETS[def.stationKind]);

  // 1. Optic Sanctuary arches along the central gallery promenade
  const trimGeo = castModel('d0_archTrim');
  const trimParts: THREE.BufferGeometry[] = [];
  for (const row of [9, 15, 21]) {
    const at = world(spawnX, row);
    stone.push(
      ['archPillar', at.x - 3.1, 0, at.z],
      ['archPillar', at.x + 3.1, 0, at.z],
      ['archBeam', at.x, 4.194, at.z],
    );
    trimParts.push(bakeTranslatedPart(trimGeo, at.x, 4.18, at.z));
  }
  const staticTrimMesh = new THREE.Mesh(
    bag.geometry(mergeStaticBatch(trimParts, 'hub_gallery_static_trim_geo')),
    archEmissiveMat,
  );
  staticTrimMesh.name = 'hub_gallery_static_trim';
  landmarkGroup.add(staticTrimMesh);
  for (const g of [trimGeo, ...trimParts]) g.dispose();

  // 2. Display plinths flanking the sanctuary
  for (const [col, row] of plinthCoords) {
    const at = world(col, row);
    plinthPositions.push({ x: at.x, z: at.z });
    metal.push(['plinth', at.x, 0, at.z]);
  }

  // 3. The console at the gate
  for (const def of activeTerminals) {
    const at = world(def.cell[0], def.cell[1]);
    metal.push(['console', at.x, 0, at.z]);
  }

  // 4. Zone portals
  for (const anchor of HUB_GALLERY_PORTAL_ANCHORS) {
    const at = world(anchor.hubCell[0], anchor.hubCell[1]);
    stone.push(['portalPillar', at.x - 1.35, 0, at.z], ['portalPillar', at.x + 1.35, 0, at.z]);
    metal.push(['portalHead', at.x, 3.303, at.z]);
  }

  // Animated plinth crystals collapsed into 1 InstancedMesh
  const plinthPrismGeo = bag.geometry(castModel('d0_plinthPrism'));
  const plinthCrystalsMesh = bag.instanced(
    new THREE.InstancedMesh(plinthPrismGeo, crystalMat, plinthPositions.length),
  );
  plinthCrystalsMesh.name = 'hub_gallery_plinth_crystals';
  plinthCrystalsMesh.frustumCulled = false;
  landmarkGroup.add(plinthCrystalsMesh);

  // 3. Console screens & beacons at the gate. The other terminals are station models at the same places.
  const terminalRigs: TerminalRig[] = [];
  if (activeTerminals.length > 0) {
    const consoleScreenGeo = bag.geometry(screenPlate(0.96, 0.56));
    const consoleBeaconGeo = bag.geometry(castModel('d0_consoleBeacon'));

    for (const def of activeTerminals) {
      const root = new THREE.Group();
      root.name = `hub_terminal_${def.id}`;
      const at = world(def.cell[0], def.cell[1]);
      root.position.set(at.x, 0, at.z);

      const uPulse = uniform(1.0);
      const uReady = uniform(1.0);
      const accent = TERMINAL_ACCENTS[def.kind] ?? 0x36f2ff;
      const screenMat = bag.material(
        createTerminalScreenMaterial(accent, uTime, uPulse, uReady, `hub_terminal_screen_${def.id}`),
      );

      const screenMesh = new THREE.Mesh(consoleScreenGeo, screenMat);
      screenMesh.position.set(0, 1.02, 0.38);
      screenMesh.rotation.x = -0.22;

      const beaconMesh = new THREE.Mesh(consoleBeaconGeo, screenMat);
      beaconMesh.position.set(0, 1.24, 0);
      beaconMesh.userData.dynamicMatrix = true;

      root.add(screenMesh, beaconMesh);
      group.add(root);

      terminalRigs.push({
        id: def.id,
        root,
        screenMesh,
        beaconMesh,
        uPulse,
        uReady,
      });
    }
  }

  // 4. 3 Bi-Directional Portal Veils (bloom_gallery, triptych_monolith, polarized_prism)
  const portalApertureGeo = bag.geometry(screenPlate(2.3, 2.95));

  const portalRigs: PortalRig[] = [];
  for (const anchor of HUB_GALLERY_PORTAL_ANCHORS) {
    const root = new THREE.Group();
    root.name = `hub_portal_${anchor.id}`;
    const at = world(anchor.hubCell[0], anchor.hubCell[1]);
    root.position.set(at.x, 0, at.z);

    const uUnlocked = uniform(0.0);
    const accent = PORTAL_ACCENTS[anchor.id];
    const veilMat = bag.material(
      createPortalVeilMaterial(accent, uTime, uUnlocked, `hub_portal_veil_${anchor.id}`),
    );

    const apertureMesh = new THREE.Mesh(portalApertureGeo, veilMat);
    apertureMesh.position.set(0, 1.65, 0);
    apertureMesh.renderOrder = 3;

    root.add(apertureMesh);
    group.add(root);

    portalRigs.push({
      id: anchor.id,
      root,
      apertureMesh,
      uUnlocked,
    });
  }

  freezeStaticSubtree(group);

  // Scratch math objects for zero per-frame allocations
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const tmpMatrix = new THREE.Matrix4();
  let lastCrystalTime = Number.NaN;
  let disposed = false;

  const ready = mountDevices(
    'gallery',
    'hub_gallery',
    () => disposed,
    (devices) => {
      const material = bag.material(devices.material);
      for (const [mesh, placed] of [
        [stoneMesh, stone],
        [metalMesh, metal],
      ] as const) {
        const parts = placed.map(([name, x, y, z]) => devices.model(name).translate(x, y, z));
        mesh.geometry = bag.geometry(mergeStaticBatch(parts, `${mesh.name}_geo`));
        for (const part of parts) part.dispose();
        mesh.material = material;
        mesh.visible = true;
      }
    },
  );

  const update = (state: HubGalleryState, timeSec: number): void => {
    if (disposed) return;
    const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
    uTime.value = safeTime;

    if (safeTime !== lastCrystalTime) {
      lastCrystalTime = safeTime;
      for (let i = 0; i < plinthPositions.length; i++) {
        const p = plinthPositions[i];
        if (!p) continue;
        tmpPos.set(p.x, 1.25 + Math.sin(safeTime * 2.2 + i) * 0.08, p.z);
        tmpQuat.setFromAxisAngle(tmpUp, safeTime * 0.8 + i * 0.7);
        tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
        plinthCrystalsMesh.setMatrixAt(i, tmpMatrix);
      }
      plinthCrystalsMesh.instanceMatrix.needsUpdate = true;
    }

    for (const rig of terminalRigs) {
      const runtime = state.terminals.find((t) => t.id === rig.id);
      const isActive = runtime?.active ?? false;
      rig.uReady.value = isActive ? 1.0 : 0.25;
      rig.uPulse.value = isActive ? 1.05 : 0.15;
      rig.beaconMesh.rotation.y = safeTime * 1.4;
    }

    for (const rig of portalRigs) {
      const runtime = state.portals.find((p) => p.id === rig.id);
      const unlocked = Boolean(runtime?.unlocked && runtime?.active);
      rig.uUnlocked.value = unlocked ? 1.0 : 0.0;
    }
  };

  // Sync immediately with initial state
  update(initialState, 0);

  return {
    ready,
    group,
    landmarkGroup,
    portalCount: portalRigs.length,
    update,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      bag.dispose();
    },
  };
}
