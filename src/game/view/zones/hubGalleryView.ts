/**
 * Outpost III (`hub_gallery` — Optic Sanctuary) WebGPU/TSL view.
 *
 * Strictly read-only view sync over `HubGalleryState`:
 *  - Optic sanctuary landmark arches & elevated gallery plinths
 *  - 7 safe-zone re-arming & lore telemetry terminal consoles (`HUB_GALLERY_TERMINALS`)
 *  - 3 bi-directional portal frames (`bloom_gallery`, `triptych_monolith`, `polarized_prism`)
 *
 * Uses `three/webgpu` and `three/tsl` exclusively (WebGPU + WebGL 2 fallback safe).
 * Pre-allocates all geometries and materials once and disposes cleanly with zero GPU leaks.
 */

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
import { hexToWorld } from '../../../sim/hex';
import {
  HUB_GALLERY_PORTAL_ANCHORS,
  HUB_GALLERY_TERMINALS,
  HUB_GALLERY_ZONE_PARAMS,
  type HubGalleryPortalAnchorId,
  type HubGalleryState,
} from '../../../sim/zones/hubGallery';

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
  readonly group: THREE.Group;
  readonly landmarkGroup: THREE.Group;
  readonly terminalCount: number;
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
  });
  mat.name = name;

  const centered = uv().sub(0.5).mul(2.0);
  const radial = centered.length();
  const ripple = sin(radial.mul(10.0).sub(uTime.mul(3.6)))
    .mul(0.22)
    .add(0.78);
  const edgeFade = smoothstep(1.05, 0.35, radial);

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

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  // Shared PBR Node Materials for hub architecture
  const sanctuaryStoneMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0x1b1929,
      roughness: 0.48,
      metalness: 0.55,
    }),
  );
  sanctuaryStoneMat.name = 'hub_gallery_stone_mat';

  const plinthMetalMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0x262138,
      roughness: 0.28,
      metalness: 0.82,
    }),
  );
  plinthMetalMat.name = 'hub_gallery_plinth_mat';

  const archEmissiveMat = trackMat(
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

  // 1. Optic Sanctuary Arches along the central gallery promenade
  const archPillarGeo = trackGeo(new THREE.BoxGeometry(0.65, 4.4, 0.65));
  const archLintelGeo = trackGeo(new THREE.BoxGeometry(6.8, 0.55, 0.72));
  const archTrimGeo = trackGeo(new THREE.BoxGeometry(6.2, 0.14, 0.78));

  // The hub's definitions count map cells; the level places cell (col, row) on the hex grid.
  const spawnX = HUB_GALLERY_ZONE_PARAMS.spawnCell[0];
  const world = (col: number, row: number) => hexToWorld(col, row);
  const archZOffsets = [9, 15, 21];
  for (let i = 0; i < archZOffsets.length; i++) {
    const z = archZOffsets[i] ?? 15;
    const archRoot = new THREE.Group();
    archRoot.name = `hub_gallery_optic_arch_${i + 1}`;
    const at = world(spawnX, z);
    archRoot.position.set(at.x, 0, at.z);

    const leftPillar = new THREE.Mesh(archPillarGeo, sanctuaryStoneMat);
    leftPillar.position.set(-3.1, 2.2, 0);
    const rightPillar = new THREE.Mesh(archPillarGeo, sanctuaryStoneMat);
    rightPillar.position.set(3.1, 2.2, 0);
    const lintel = new THREE.Mesh(archLintelGeo, sanctuaryStoneMat);
    lintel.position.set(0, 4.45, 0);
    const trim = new THREE.Mesh(archTrimGeo, archEmissiveMat);
    trim.position.set(0, 4.18, 0);

    archRoot.add(leftPillar, rightPillar, lintel, trim);
    landmarkGroup.add(archRoot);
  }

  // 2. Gallery Display Plinths flanking the sanctuary
  const plinthBaseGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.35, 0.55, 8));
  const plinthPrismGeo = trackGeo(new THREE.OctahedronGeometry(0.45, 0));
  const plinthCoords: readonly (readonly [number, number])[] = [
    [spawnX - 6, 12],
    [spawnX + 6, 12],
    [spawnX - 6, 19],
    [spawnX + 6, 19],
  ];
  const plinthCrystals: THREE.Mesh[] = [];

  for (let i = 0; i < plinthCoords.length; i++) {
    const coords = plinthCoords[i];
    if (!coords) continue;
    const plinthRoot = new THREE.Group();
    plinthRoot.name = `hub_gallery_plinth_${i + 1}`;
    const at = world(coords[0], coords[1]);
    plinthRoot.position.set(at.x, 0, at.z);

    const base = new THREE.Mesh(plinthBaseGeo, plinthMetalMat);
    base.position.y = 0.275;
    const crystal = new THREE.Mesh(plinthPrismGeo, archEmissiveMat);
    crystal.position.y = 1.25;

    plinthRoot.add(base, crystal);
    landmarkGroup.add(plinthRoot);
    plinthCrystals.push(crystal);
  }

  // 3. 7 Safe-Zone Terminal Consoles (driven by HUB_GALLERY_TERMINALS)
  const consoleBaseGeo = trackGeo(new THREE.BoxGeometry(1.2, 1.15, 0.72));
  const consoleScreenGeo = trackGeo(new THREE.PlaneGeometry(0.96, 0.56));
  const consoleBeaconGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12));

  const terminalRigs: TerminalRig[] = [];
  for (const def of HUB_GALLERY_TERMINALS) {
    const root = new THREE.Group();
    root.name = `hub_terminal_${def.id}`;
    const at = world(def.cell[0], def.cell[1]);
    root.position.set(at.x, 0, at.z);

    const uPulse = uniform(1.0);
    const uReady = uniform(1.0);
    const accent = TERMINAL_ACCENTS[def.kind] ?? 0x36f2ff;
    const screenMat = trackMat(
      createTerminalScreenMaterial(accent, uTime, uPulse, uReady, `hub_terminal_screen_${def.id}`),
    );

    const baseMesh = new THREE.Mesh(consoleBaseGeo, plinthMetalMat);
    baseMesh.position.y = 0.575;

    const screenMesh = new THREE.Mesh(consoleScreenGeo, screenMat);
    screenMesh.position.set(0, 1.02, 0.38);
    screenMesh.rotation.x = -0.22;

    const beaconMesh = new THREE.Mesh(consoleBeaconGeo, screenMat);
    beaconMesh.position.set(0, 1.24, 0);

    root.add(baseMesh, screenMesh, beaconMesh);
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

  // 4. 3 Bi-Directional Portal Frames (bloom_gallery, triptych_monolith, polarized_prism)
  const portalPillarGeo = trackGeo(new THREE.BoxGeometry(0.45, 3.4, 0.55));
  const portalHeaderGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.42, 0.6));
  const portalApertureGeo = trackGeo(new THREE.PlaneGeometry(2.3, 2.95));

  const portalRigs: PortalRig[] = [];
  for (const anchor of HUB_GALLERY_PORTAL_ANCHORS) {
    const root = new THREE.Group();
    root.name = `hub_portal_${anchor.id}`;
    const at = world(anchor.hubCell[0], anchor.hubCell[1]);
    root.position.set(at.x, 0, at.z);

    const uUnlocked = uniform(0.0);
    const accent = PORTAL_ACCENTS[anchor.id];
    const veilMat = trackMat(
      createPortalVeilMaterial(accent, uTime, uUnlocked, `hub_portal_veil_${anchor.id}`),
    );

    const leftPillar = new THREE.Mesh(portalPillarGeo, sanctuaryStoneMat);
    leftPillar.position.set(-1.35, 1.7, 0);
    const rightPillar = new THREE.Mesh(portalPillarGeo, sanctuaryStoneMat);
    rightPillar.position.set(1.35, 1.7, 0);
    const header = new THREE.Mesh(portalHeaderGeo, plinthMetalMat);
    header.position.set(0, 3.5, 0);

    const apertureMesh = new THREE.Mesh(portalApertureGeo, veilMat);
    apertureMesh.position.set(0, 1.65, 0);
    apertureMesh.renderOrder = 3;

    root.add(leftPillar, rightPillar, header, apertureMesh);
    group.add(root);

    portalRigs.push({
      id: anchor.id,
      root,
      apertureMesh,
      uUnlocked,
    });
  }

  let disposed = false;

  const update = (state: HubGalleryState, timeSec: number): void => {
    if (disposed) return;
    const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
    uTime.value = safeTime;

    for (let i = 0; i < plinthCrystals.length; i++) {
      const crystal = plinthCrystals[i];
      if (!crystal) continue;
      crystal.rotation.y = safeTime * 0.8 + i * 0.7;
      crystal.position.y = 1.25 + Math.sin(safeTime * 2.2 + i) * 0.08;
    }

    for (const rig of terminalRigs) {
      const runtime = state.terminals.find((t) => t.id === rig.id);
      const isActive = runtime?.active ?? false;
      const onCooldown = (runtime?.cooldownTicks ?? 0) > 0;
      rig.uReady.value = isActive && !onCooldown ? 1.0 : 0.25;
      rig.uPulse.value = isActive ? (onCooldown ? 0.55 : 1.05) : 0.15;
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
    group,
    landmarkGroup,
    terminalCount: terminalRigs.length,
    portalCount: portalRigs.length,
    update,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      for (const geo of geometries) {
        geo.dispose();
      }
      for (const mat of materials) {
        mat.dispose();
      }
    },
  };
}
