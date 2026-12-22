/** Fixed pool of floor telegraphs: slams, cones and molten hazards. */

import * as THREE from 'three/webgpu';
import { TELEGRAPH } from '../../fx-tuning';
import { clamp01, finiteOr, TAU } from '../numbers';
import {
  buildUnitConeArcGeometry,
  buildUnitConeFillGeometry,
  writeConeArcPositions,
  writeConeFillPositions,
} from './coneGeometry';
import { resolveTelegraphKind, resolveTelegraphProgress } from './describe';
import {
  type BossTelegraphPool,
  FLOOR_TELEGRAPH_PALETTE,
  FLOOR_TELEGRAPH_SEGMENTS,
  type FloorHazardInput,
  type FloorTelegraphInput,
  type FloorTelegraphKind,
  POOL_SIZE,
} from './types';

interface FloorTelegraphSlot {
  readonly root: THREE.Group;
  readonly slamGroup: THREE.Group;
  readonly slamOuterMesh: THREE.Mesh;
  readonly slamFillMesh: THREE.Mesh;
  readonly coneGroup: THREE.Group;
  readonly coneArcMesh: THREE.Mesh;
  readonly coneFillMesh: THREE.Mesh;
  readonly coneLeftEdgeMesh: THREE.Mesh;
  readonly coneRightEdgeMesh: THREE.Mesh;
  readonly coneArcPosAttr: THREE.BufferAttribute;
  readonly coneFillPosAttr: THREE.BufferAttribute;
  readonly hazardGroup: THREE.Group;
  readonly hazardOuterMesh: THREE.Mesh;
  readonly hazardInnerMesh: THREE.Mesh;
  lastConeArcRad: number;
  activeKind: FloorTelegraphKind | null;
}

const MIN_CONE_ARC_RAD = 0.05;
export const MIN_FILL_SCALE = 0.001;

function hideFloorSlot(slot: FloorTelegraphSlot): void {
  slot.root.visible = false;
  slot.slamGroup.visible = false;
  slot.coneGroup.visible = false;
  slot.hazardGroup.visible = false;
  slot.activeKind = null;
}

/**
 * Pre-allocates a fixed pool (`POOL_SIZE = 16`) of reusable WebGPU-native floor telegraphs
 * for circular slams, sweeping cones, and molten hazard zones with zero per-frame allocations.
 */
export function createBossTelegraphPool(parent?: THREE.Object3D): BossTelegraphPool {
  const group = new THREE.Group();
  group.name = 'boss-floor-telegraph-pool';
  if (parent) {
    parent.add(group);
  }

  const floorY = TELEGRAPH.lift;

  // Shared geometries (`>= 30` segments) created once for the entire pool.
  const slamOuterGeo = new THREE.RingGeometry(0.88, 1.0, FLOOR_TELEGRAPH_SEGMENTS);
  slamOuterGeo.rotateX(-Math.PI / 2);

  const slamFillGeo = new THREE.CircleGeometry(1.0, FLOOR_TELEGRAPH_SEGMENTS);
  slamFillGeo.rotateX(-Math.PI / 2);

  const coneEdgeGeo = new THREE.PlaneGeometry(0.08, 1.0);
  coneEdgeGeo.rotateX(-Math.PI / 2);
  coneEdgeGeo.translate(0, 0, 0.5);

  const hazardOuterGeo = new THREE.RingGeometry(0.84, 1.0, FLOOR_TELEGRAPH_SEGMENTS);
  hazardOuterGeo.rotateX(-Math.PI / 2);

  const hazardInnerGeo = new THREE.CircleGeometry(0.92, FLOOR_TELEGRAPH_SEGMENTS);
  hazardInnerGeo.rotateX(-Math.PI / 2);

  // Shared WebGPU/WebGL2-safe NodeMaterials (zero GLSL).
  const slamOuterMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.crimsonBright,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const slamFillMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.amber,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const coneOuterMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.crimson,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const coneFillMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.amber,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const hazardOuterMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.moltenRim,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const hazardInnerMat = new THREE.MeshBasicNodeMaterial({
    color: FLOOR_TELEGRAPH_PALETTE.moltenCore,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const geometries: THREE.BufferGeometry[] = [
    slamOuterGeo,
    slamFillGeo,
    coneEdgeGeo,
    hazardOuterGeo,
    hazardInnerGeo,
  ];

  const materials: THREE.Material[] = [
    slamOuterMat,
    slamFillMat,
    coneOuterMat,
    coneFillMat,
    hazardOuterMat,
    hazardInnerMat,
  ];

  const slots: FloorTelegraphSlot[] = [];

  for (let i = 0; i < POOL_SIZE; i++) {
    const root = new THREE.Group();
    root.name = `boss-floor-telegraph-slot-${i}`;
    root.visible = false;

    const slamGroup = new THREE.Group();
    slamGroup.name = 'telegraph-slam';
    slamGroup.visible = false;

    const slamOuterMesh = new THREE.Mesh(slamOuterGeo, slamOuterMat);
    slamOuterMesh.name = 'slam-outer-ring';
    slamOuterMesh.position.y = floorY;
    slamOuterMesh.frustumCulled = false;

    const slamFillMesh = new THREE.Mesh(slamFillGeo, slamFillMat);
    slamFillMesh.name = 'slam-windup-fill';
    slamFillMesh.position.y = floorY + 0.004;
    slamFillMesh.frustumCulled = false;

    slamGroup.add(slamOuterMesh, slamFillMesh);

    const coneGroup = new THREE.Group();
    coneGroup.name = 'telegraph-cone';
    coneGroup.visible = false;

    const coneArcBuilt = buildUnitConeArcGeometry(FLOOR_TELEGRAPH_SEGMENTS);
    const coneFillBuilt = buildUnitConeFillGeometry(FLOOR_TELEGRAPH_SEGMENTS);
    geometries.push(coneArcBuilt.geometry, coneFillBuilt.geometry);

    const coneArcMesh = new THREE.Mesh(coneArcBuilt.geometry, coneOuterMat);
    coneArcMesh.name = 'cone-outer-arc';
    coneArcMesh.position.y = floorY;
    coneArcMesh.frustumCulled = false;

    const coneFillMesh = new THREE.Mesh(coneFillBuilt.geometry, coneFillMat);
    coneFillMesh.name = 'cone-windup-fill';
    coneFillMesh.position.y = floorY + 0.004;
    coneFillMesh.frustumCulled = false;

    const coneLeftEdgeMesh = new THREE.Mesh(coneEdgeGeo, coneOuterMat);
    coneLeftEdgeMesh.name = 'cone-edge-left';
    coneLeftEdgeMesh.position.y = floorY + 0.002;
    coneLeftEdgeMesh.frustumCulled = false;

    const coneRightEdgeMesh = new THREE.Mesh(coneEdgeGeo, coneOuterMat);
    coneRightEdgeMesh.name = 'cone-edge-right';
    coneRightEdgeMesh.position.y = floorY + 0.002;
    coneRightEdgeMesh.frustumCulled = false;

    coneGroup.add(coneArcMesh, coneFillMesh, coneLeftEdgeMesh, coneRightEdgeMesh);

    const hazardGroup = new THREE.Group();
    hazardGroup.name = 'telegraph-hazard';
    hazardGroup.visible = false;

    const hazardOuterMesh = new THREE.Mesh(hazardOuterGeo, hazardOuterMat);
    hazardOuterMesh.name = 'hazard-outer-ring';
    hazardOuterMesh.position.y = floorY - 0.004;
    hazardOuterMesh.frustumCulled = false;

    const hazardInnerMesh = new THREE.Mesh(hazardInnerGeo, hazardInnerMat);
    hazardInnerMesh.name = 'hazard-molten-core';
    hazardInnerMesh.position.y = floorY - 0.001;
    hazardInnerMesh.frustumCulled = false;

    hazardGroup.add(hazardOuterMesh, hazardInnerMesh);

    root.add(slamGroup, coneGroup, hazardGroup);
    group.add(root);

    slots.push({
      root,
      slamGroup,
      slamOuterMesh,
      slamFillMesh,
      coneGroup,
      coneArcMesh,
      coneFillMesh,
      coneLeftEdgeMesh,
      coneRightEdgeMesh,
      coneArcPosAttr: coneArcBuilt.posAttr,
      coneFillPosAttr: coneFillBuilt.posAttr,
      hazardGroup,
      hazardOuterMesh,
      hazardInnerMesh,
      lastConeArcRad: Math.PI * 0.5,
      activeKind: null,
    });
  }

  let activeSlots = 0;
  let isDisposed = false;

  function assignTelegraph(slot: FloorTelegraphSlot, entry: FloorTelegraphInput): void {
    const x = finiteOr(entry.x ?? entry.originX, 0);
    const z = finiteOr(entry.z ?? entry.originZ, 0);
    const radius = Math.max(
      0.25,
      finiteOr(entry.radiusMeters ?? entry.rangeMeters ?? entry.radius ?? entry.range, 1),
    );
    const angle = finiteOr(entry.angle, 0);
    const rawArc = finiteOr(entry.arcRad ?? entry.arc, TAU);
    const arcRad = Math.max(MIN_CONE_ARC_RAD, Math.min(TAU, rawArc));
    const kind = resolveTelegraphKind(entry, arcRad);
    const progress = resolveTelegraphProgress(entry);
    const fillScale = Math.max(MIN_FILL_SCALE, progress) * radius;

    slot.root.position.set(x, 0, z);
    slot.root.rotation.set(0, kind === 'cone' ? angle : 0, 0);
    slot.root.visible = true;
    slot.activeKind = kind;

    if (kind === 'slam') {
      slot.slamGroup.visible = true;
      slot.coneGroup.visible = false;
      slot.hazardGroup.visible = false;
      slot.slamOuterMesh.scale.set(radius, 1, radius);
      slot.slamFillMesh.scale.set(fillScale, 1, fillScale);
    } else if (kind === 'cone') {
      slot.slamGroup.visible = false;
      slot.coneGroup.visible = true;
      slot.hazardGroup.visible = false;

      if (Math.abs(arcRad - slot.lastConeArcRad) > 1e-4) {
        writeConeArcPositions(
          slot.coneArcPosAttr.array as Float32Array,
          FLOOR_TELEGRAPH_SEGMENTS,
          arcRad,
          0.88,
          1.0,
        );
        slot.coneArcPosAttr.needsUpdate = true;

        writeConeFillPositions(slot.coneFillPosAttr.array as Float32Array, FLOOR_TELEGRAPH_SEGMENTS, arcRad);
        slot.coneFillPosAttr.needsUpdate = true;
        slot.lastConeArcRad = arcRad;
      }

      const halfArc = arcRad * 0.5;
      slot.coneArcMesh.scale.set(radius, 1, radius);
      slot.coneFillMesh.scale.set(fillScale, 1, fillScale);
      slot.coneLeftEdgeMesh.rotation.y = -halfArc;
      slot.coneLeftEdgeMesh.scale.set(1, 1, radius);
      slot.coneRightEdgeMesh.rotation.y = halfArc;
      slot.coneRightEdgeMesh.scale.set(1, 1, radius);
    } else {
      slot.slamGroup.visible = false;
      slot.coneGroup.visible = false;
      slot.hazardGroup.visible = true;
      slot.hazardOuterMesh.scale.set(radius, 1, radius);
      slot.hazardInnerMesh.scale.set(fillScale, 1, fillScale);
    }
  }

  function assignHazard(slot: FloorTelegraphSlot, hazard: FloorHazardInput): void {
    const x = finiteOr(hazard.x, 0);
    const z = finiteOr(hazard.z, 0);
    const radius = Math.max(0.25, finiteOr(hazard.radiusMeters ?? hazard.radius, 1));
    const maxSteps = Math.max(1, finiteOr(hazard.maxSteps, 240));
    const lifeRatio =
      typeof hazard.remainingSteps === 'number' && Number.isFinite(hazard.remainingSteps)
        ? clamp01(hazard.remainingSteps / maxSteps)
        : 1;
    const innerScale = radius * (0.78 + 0.18 * lifeRatio);

    slot.root.position.set(x, 0, z);
    slot.root.rotation.set(0, 0, 0);
    slot.root.visible = true;
    slot.activeKind = 'hazard';

    slot.slamGroup.visible = false;
    slot.coneGroup.visible = false;
    slot.hazardGroup.visible = true;
    slot.hazardOuterMesh.scale.set(radius, 1, radius);
    slot.hazardInnerMesh.scale.set(innerScale, 1, innerScale);
  }

  return {
    group,
    capacity: POOL_SIZE,
    get disposed() {
      return isDisposed;
    },
    sync(activeTelegraphs, hazards) {
      if (isDisposed) return;

      let nextSlot = 0;

      if (activeTelegraphs) {
        if (Array.isArray(activeTelegraphs)) {
          for (let i = 0; i < activeTelegraphs.length && nextSlot < POOL_SIZE; i++) {
            const entry = activeTelegraphs[i];
            if (!entry || entry.active === false) continue;
            const slot = slots[nextSlot];
            if (!slot) break;
            assignTelegraph(slot, entry);
            nextSlot++;
          }
        } else {
          const single = activeTelegraphs as FloorTelegraphInput;
          if (single.active !== false && nextSlot < POOL_SIZE) {
            const slot = slots[nextSlot];
            if (slot) {
              assignTelegraph(slot, single);
              nextSlot++;
            }
          }
        }
      }

      if (hazards) {
        for (let i = 0; i < hazards.length && nextSlot < POOL_SIZE; i++) {
          const hazard = hazards[i];
          if (!hazard || hazard.active === false) continue;
          if (typeof hazard.remainingSteps === 'number' && hazard.remainingSteps <= 0) continue;
          const slot = slots[nextSlot];
          if (!slot) break;
          assignHazard(slot, hazard);
          nextSlot++;
        }
      }

      for (let i = nextSlot; i < POOL_SIZE; i++) {
        const slot = slots[i];
        if (slot) hideFloorSlot(slot);
      }

      activeSlots = nextSlot;
    },
    activeCount() {
      return activeSlots;
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      activeSlots = 0;
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (slot) hideFloorSlot(slot);
      }
      for (let i = 0; i < geometries.length; i++) {
        geometries[i]?.dispose();
      }
      for (let i = 0; i < materials.length; i++) {
        materials[i]?.dispose();
      }
      group.removeFromParent();
    },
  };
}
