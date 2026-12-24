/**
 * Live 3D Foundry Hazard & Landmark Rig (`src/game/view/level/foundryHazardView.ts`).
 *
 * Reads `sim.act2Hazards` (strictly read-only) to render:
 *  - Active Foundry pools (`molten_sodium`, `ferrofluid`, `amber_dew`) using pure-TSL shaders
 *  - Slag furnace vent telegraph & eruption rings (`telegraph` fill + `erupting` core flare)
 *  - Protective landmark pylons & containment shield rings (`heat_sink_pylon`, `amber_condenser`, `magnetic_baffle`)
 *
 * Pre-allocates fixed slot pools once at creation (zero per-frame allocations) and disposes cleanly.
 */
import * as THREE from 'three/webgpu';
import {
  createAmberDewOverlayMaterial,
  createFerrofluidWaveMaterial,
  createSodiumMoltenMaterial,
  createTerminalHologramMaterial,
} from '../../../engine/materials';
import type { Act2FoundryHazardState, FoundryPoolKind } from '../../../sim/systems';
import type { SimEvent } from '../../../sim/world/events';
import type { Sim } from '../../../sim/world/sim';
import type { FrameInfo } from '../types';

const MAX_POOLS = 16;
const MAX_VENTS = 12;
const MAX_LANDMARKS = 8;

interface PoolSlot {
  readonly mesh: THREE.Mesh;
  lastKind: FoundryPoolKind | null;
}

interface VentSlot {
  readonly root: THREE.Group;
  readonly ringMesh: THREE.Mesh;
  readonly fillMesh: THREE.Mesh;
  readonly blastMesh: THREE.Mesh;
}

interface LandmarkSlot {
  readonly root: THREE.Group;
  readonly pylonMesh: THREE.Mesh;
  readonly holoMesh: THREE.Mesh;
  readonly shieldRingMesh: THREE.Mesh;
}

export interface FoundryHazardViewPart {
  readonly group: THREE.Group;
  update(sim: Sim, events: readonly SimEvent[], frame: FrameInfo, calm?: boolean): void;
  dispose(): void;
}

export function createFoundryHazardView(parent: THREE.Object3D): FoundryHazardViewPart {
  const group = new THREE.Group();
  group.name = 'foundry_hazards_view';
  parent.add(group);

  // Shared geometries
  const poolGeo = new THREE.CircleGeometry(1.0, 32);
  poolGeo.rotateX(-Math.PI / 2);

  const ventRingGeo = new THREE.RingGeometry(0.86, 1.0, 36);
  ventRingGeo.rotateX(-Math.PI / 2);

  const ventFillGeo = new THREE.CircleGeometry(1.0, 36);
  ventFillGeo.rotateX(-Math.PI / 2);

  const ventBlastGeo = new THREE.CylinderGeometry(0.45, 0.72, 2.2, 14, 1, true);

  const pylonGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.1, 8);
  const holoGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.78, 14, 1, true);
  const shieldRingGeo = new THREE.RingGeometry(0.93, 1.0, 40);
  shieldRingGeo.rotateX(-Math.PI / 2);

  // Shared TSL & WebGPU-safe materials
  const sodiumMat = createSodiumMoltenMaterial({ transparent: true, name: 'hazard_pool_sodium' });
  const ferroMat = createFerrofluidWaveMaterial({ transparent: true, name: 'hazard_pool_ferrofluid' });
  const amberMat = createAmberDewOverlayMaterial({ transparent: true, name: 'hazard_pool_amber' });

  const ventTelegraphRingMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  ventTelegraphRingMat.name = 'foundry_vent_telegraph_ring_mat';

  const ventTelegraphFillMat = new THREE.MeshBasicNodeMaterial({
    color: 0xff5a1f,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  ventTelegraphFillMat.name = 'foundry_vent_telegraph_fill_mat';

  const ventEruptMat = new THREE.MeshBasicNodeMaterial({
    color: 0xff2442,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  ventEruptMat.name = 'foundry_vent_erupt_mat';

  const pylonMat = new THREE.MeshStandardNodeMaterial({
    color: 0x1d232b,
    roughness: 0.45,
    metalness: 0.72,
  });
  pylonMat.name = 'foundry_landmark_pylon_mat';

  const landmarkHolo = createTerminalHologramMaterial({
    accentHex: 0x18e0d0,
    secondaryHex: 0xffb347,
    baseOpacity: 0.82,
    name: 'foundry_landmark_holo_mat',
  });

  const shieldRingMat = new THREE.MeshBasicNodeMaterial({
    color: 0x18e0d0,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  shieldRingMat.name = 'foundry_landmark_shield_ring_mat';

  // Pre-allocated Pool Slots
  const poolSlots: PoolSlot[] = [];
  for (let i = 0; i < MAX_POOLS; i++) {
    const mesh = new THREE.Mesh(poolGeo, sodiumMat.material);
    mesh.name = `foundry_pool_${i}`;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    group.add(mesh);
    poolSlots.push({ mesh, lastKind: null });
  }

  // Pre-allocated Slag Vent Slots
  const ventSlots: VentSlot[] = [];
  for (let i = 0; i < MAX_VENTS; i++) {
    const root = new THREE.Group();
    root.name = `foundry_vent_${i}`;
    root.visible = false;

    const ringMesh = new THREE.Mesh(ventRingGeo, ventTelegraphRingMat);
    ringMesh.position.y = 0.036;
    ringMesh.frustumCulled = false;
    ringMesh.renderOrder = 3;

    const fillMesh = new THREE.Mesh(ventFillGeo, ventTelegraphFillMat);
    fillMesh.position.y = 0.038;
    fillMesh.frustumCulled = false;
    fillMesh.renderOrder = 3;

    const blastMesh = new THREE.Mesh(ventBlastGeo, ventEruptMat);
    blastMesh.position.y = 1.1;
    blastMesh.visible = false;
    blastMesh.frustumCulled = false;
    blastMesh.renderOrder = 4;

    root.add(ringMesh, fillMesh, blastMesh);
    group.add(root);
    ventSlots.push({ root, ringMesh, fillMesh, blastMesh });
  }

  // Pre-allocated Landmark Slots
  const landmarkSlots: LandmarkSlot[] = [];
  for (let i = 0; i < MAX_LANDMARKS; i++) {
    const root = new THREE.Group();
    root.name = `foundry_landmark_${i}`;
    root.visible = false;

    const pylonMesh = new THREE.Mesh(pylonGeo, pylonMat);
    pylonMesh.position.y = 1.05;
    pylonMesh.castShadow = false;
    pylonMesh.receiveShadow = true;

    const holoMesh = new THREE.Mesh(holoGeo, landmarkHolo.material);
    holoMesh.position.y = 1.55;
    holoMesh.renderOrder = 4;

    const shieldRingMesh = new THREE.Mesh(shieldRingGeo, shieldRingMat);
    shieldRingMesh.position.y = 0.04;
    shieldRingMesh.renderOrder = 3;

    root.add(pylonMesh, holoMesh, shieldRingMesh);
    group.add(root);
    landmarkSlots.push({ root, pylonMesh, holoMesh, shieldRingMesh });
  }

  let disposed = false;

  const matForPoolKind = (kind: FoundryPoolKind): THREE.MeshStandardNodeMaterial => {
    switch (kind) {
      case 'molten_sodium':
        return sodiumMat.material;
      case 'ferrofluid':
        return ferroMat.material;
      case 'amber_dew':
        return amberMat.material;
    }
  };

  return {
    group,
    update(sim: Sim, _events: readonly SimEvent[], frame: FrameInfo, calm = false) {
      if (disposed) return;
      const hazards = (sim as Sim & { act2Hazards?: Act2FoundryHazardState }).act2Hazards;
      if (!hazards) {
        group.visible = false;
        return;
      }
      group.visible = true;

      const t = Number.isFinite(frame.time) ? frame.time : 0;
      const surgeLevel = hazards.surge?.surgeLevel ?? 0.25;
      const surgeScale = hazards.surge?.activeRadiusScale ?? 1.0;
      const resonance = hazards.resonanceIntensity ?? 0.2;

      const glowTime = calm ? 0 : t;
      sodiumMat.update(glowTime, hazards.overheated ? 1.35 : 1.0);
      ferroMat.update(glowTime, surgeLevel);
      amberMat.update(glowTime, resonance);
      landmarkHolo.update(glowTime, hazards.inLandmarkShield ? 1.25 : 0.9);

      // 1. Pools
      const pools = hazards.pools;
      let poolCount = 0;
      for (let i = 0; i < pools.length && poolCount < MAX_POOLS; i++) {
        const p = pools[i];
        const slot = poolSlots[poolCount];
        if (!p || !slot) continue;
        const r = Math.max(0.25, p.baseRadius * (p.kind === 'ferrofluid' ? surgeScale : 1));
        if (slot.lastKind !== p.kind) {
          slot.mesh.material = matForPoolKind(p.kind);
          slot.lastKind = p.kind;
        }
        slot.mesh.position.set(p.x, 0.025, p.z);
        slot.mesh.scale.set(r, 1, r);
        slot.mesh.visible = true;
        poolCount++;
      }
      for (let i = poolCount; i < MAX_POOLS; i++) {
        const slot = poolSlots[i];
        if (slot) slot.mesh.visible = false;
      }

      // 2. Slag Vents
      const vents = hazards.vents;
      let ventCount = 0;
      for (let i = 0; i < vents.length && ventCount < MAX_VENTS; i++) {
        const v = vents[i];
        if (!v) continue;
        const active = v.phase === 'telegraph' || v.phase === 'erupting';
        if (!active) continue;
        const slot = ventSlots[ventCount];
        if (!slot) break;
        const radius = Math.max(0.4, v.spec.radius);
        slot.root.position.set(v.spec.x, 0, v.spec.z);
        slot.root.visible = true;
        slot.ringMesh.scale.set(radius, 1, radius);

        if (v.phase === 'telegraph') {
          const fillRadius = Math.max(0.02, v.telegraphProgress) * radius;
          slot.ringMesh.material = ventTelegraphRingMat;
          slot.fillMesh.material = ventTelegraphFillMat;
          slot.fillMesh.scale.set(fillRadius, 1, fillRadius);
          slot.blastMesh.visible = false;
        } else {
          const pulse = calm ? 1 : 0.85 + 0.15 * Math.sin(t * 15);
          slot.ringMesh.material = ventEruptMat;
          slot.fillMesh.material = ventEruptMat;
          slot.fillMesh.scale.set(radius * pulse, 1, radius * pulse);
          slot.blastMesh.visible = true;
          slot.blastMesh.scale.set(
            radius * 0.42 * pulse,
            1.0 + v.eruptingProgress * 0.4,
            radius * 0.42 * pulse,
          );
        }
        ventCount++;
      }
      for (let i = ventCount; i < ventSlots.length; i++) {
        const slot = ventSlots[i];
        if (slot) slot.root.visible = false;
      }

      // 3. Protective Landmarks
      const landmarks = hazards.landmarks;
      let lmCount = 0;
      for (let i = 0; i < landmarks.length && lmCount < MAX_LANDMARKS; i++) {
        const lm = landmarks[i];
        const slot = landmarkSlots[lmCount];
        if (!lm || !slot) continue;
        slot.root.position.set(lm.x, 0, lm.z);
        slot.root.visible = true;
        const r = Math.max(0.5, lm.shieldRadius);
        slot.shieldRingMesh.scale.set(r, 1, r);
        slot.holoMesh.rotation.y = t * 0.6 + i * 1.1;
        lmCount++;
      }
      for (let i = lmCount; i < MAX_LANDMARKS; i++) {
        const slot = landmarkSlots[i];
        if (slot) slot.root.visible = false;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      poolGeo.dispose();
      ventRingGeo.dispose();
      ventFillGeo.dispose();
      ventBlastGeo.dispose();
      pylonGeo.dispose();
      holoGeo.dispose();
      shieldRingGeo.dispose();
      sodiumMat.dispose();
      ferroMat.dispose();
      amberMat.dispose();
      ventTelegraphRingMat.dispose();
      ventTelegraphFillMat.dispose();
      ventEruptMat.dispose();
      pylonMat.dispose();
      landmarkHolo.dispose();
      shieldRingMat.dispose();
    },
  };
}
