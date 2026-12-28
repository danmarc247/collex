/** Pooled floor shockwave rings for the phase shift of a zone boss. */

import * as THREE from 'three/webgpu';
import { TELEGRAPH } from '../../fx-tuning';
import { type AnimatedMeshLine, createAnimatedMeshLine } from '../../meshLines';
import { writeRingPositions } from '../linePositions';
import { finiteOr } from '../numbers';
import { resolvePhaseShiftProgress, resolvePhaseShiftStyle } from './describe';
import {
  PHASE_SHIFT_RING_POOL_SIZE,
  PHASE_SHIFT_RING_SEGMENTS,
  SECTOR1_PHASE_SHIFT_RING_STYLES,
} from './styles.data';
import type {
  PhaseShiftRingInput,
  PhaseShiftShockwaveRenderer,
  PhaseShiftShockwaveRendererOptions,
} from './types';

const MIN_FILL_SCALE = 0.001;

interface PhaseShiftSlot {
  readonly root: THREE.Group;
  readonly boundaryLine: AnimatedMeshLine;
  readonly shockwaveLine: AnimatedMeshLine;
  readonly rimMesh: THREE.Mesh;
  readonly fillMesh: THREE.Mesh;
  readonly rimMat: THREE.MeshBasicNodeMaterial;
  readonly fillMat: THREE.MeshBasicNodeMaterial;
  lastZoneId: string | null;
  lastAccentHex: number;
}

/**
 * Creates a pooled WebGPU-native floor shockwave ring renderer for all 3 Sector 1 Zone Bosses
 * (`corroded_noir`, `subdeck_media`, `cyanotype_vault`) during their `48`-tick (`0.8 s`)
 * invulnerable phase-shift pulse. Zero GLSL, zero per-frame allocations.
 */
export function createPhaseShiftShockwaveRenderer(
  options: PhaseShiftShockwaveRendererOptions = {},
): PhaseShiftShockwaveRenderer {
  const groundY = finiteOr(options.groundY, TELEGRAPH.lift + 0.006);
  const group = new THREE.Group();
  group.name = 'boss-phase-shift-shockwave-rings';
  if (options.parent) {
    options.parent.add(group);
  }

  const unitRingBuf = new Float32Array((PHASE_SHIFT_RING_SEGMENTS + 1) * 3);
  writeRingPositions(unitRingBuf, PHASE_SHIFT_RING_SEGMENTS, 1.0, groundY);

  const rimGeo = new THREE.RingGeometry(0.9, 1.0, PHASE_SHIFT_RING_SEGMENTS);
  rimGeo.rotateX(-Math.PI / 2);

  const fillGeo = new THREE.CircleGeometry(1.0, PHASE_SHIFT_RING_SEGMENTS);
  fillGeo.rotateX(-Math.PI / 2);

  const slots: PhaseShiftSlot[] = [];
  const allLines: AnimatedMeshLine[] = [];
  const slotMaterials: THREE.Material[] = [];

  for (let i = 0; i < PHASE_SHIFT_RING_POOL_SIZE; i++) {
    const root = new THREE.Group();
    root.name = `phase-shift-ring-slot-${i}`;
    root.visible = false;

    const defaultStyle = SECTOR1_PHASE_SHIFT_RING_STYLES.corroded_noir;

    const boundaryLine = createAnimatedMeshLine(unitRingBuf, {
      name: `phase-shift-boundary-${i}`,
      color: defaultStyle.outerColor,
      linewidth: 0.22,
      worldUnits: true,
      dashed: true,
      dashSize: 0.45,
      gapSize: 0.16,
      dashSpeed: defaultStyle.dashSpeed,
      pulseAmplitude: 0.28,
      pulseSpeed: defaultStyle.pulseSpeed,
      opacity: 0.94,
      transparent: true,
      depthWrite: false,
      resolution: options.resolution,
    });
    boundaryLine.line.frustumCulled = false;

    const shockwaveLine = createAnimatedMeshLine(unitRingBuf, {
      name: `phase-shift-shockwave-${i}`,
      color: defaultStyle.pulseColor,
      linewidth: 0.3,
      worldUnits: true,
      dashed: false,
      dashSpeed: 0,
      pulseAmplitude: 0.36,
      pulseSpeed: defaultStyle.pulseSpeed * 1.2,
      opacity: 0.96,
      transparent: true,
      depthWrite: false,
      resolution: options.resolution,
    });
    shockwaveLine.line.frustumCulled = false;

    const rimMat = new THREE.MeshBasicNodeMaterial({
      color: defaultStyle.outerColor,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });

    const fillMat = new THREE.MeshBasicNodeMaterial({
      color: defaultStyle.fillColor,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });

    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.name = 'phase-shift-rim-mesh';
    rimMesh.position.y = groundY;
    rimMesh.frustumCulled = false;

    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.name = 'phase-shift-fill-mesh';
    fillMesh.position.y = groundY - 0.002;
    fillMesh.frustumCulled = false;

    root.add(fillMesh, rimMesh, boundaryLine.line, shockwaveLine.line);
    group.add(root);

    allLines.push(boundaryLine, shockwaveLine);
    slotMaterials.push(rimMat, fillMat);
    slots.push({
      root,
      boundaryLine,
      shockwaveLine,
      rimMesh,
      fillMesh,
      rimMat,
      fillMat,
      lastZoneId: null,
      lastAccentHex: -1,
    });
  }

  let activeSlots = 0;
  let isDisposed = false;

  function assignSlot(slot: PhaseShiftSlot, entry: PhaseShiftRingInput): void {
    const { key, style, outerColor } = resolvePhaseShiftStyle(entry);
    const x = finiteOr(entry.originX ?? entry.x, 0);
    const z = finiteOr(entry.originZ ?? entry.z, 0);
    const radius = Math.max(0.5, finiteOr(entry.radiusMeters, style.defaultRadiusMeters));
    const progress = resolvePhaseShiftProgress(entry);
    const pulseScale = Math.max(0.15, 0.22 + progress * 0.78) * radius;
    const fillScale = Math.max(MIN_FILL_SCALE, progress) * radius;

    if (slot.lastZoneId !== key || slot.lastAccentHex !== outerColor) {
      slot.boundaryLine.setColor(outerColor);
      slot.shockwaveLine.setColor(style.pulseColor);
      slot.rimMat.color.setHex(outerColor);
      slot.fillMat.color.setHex(style.fillColor);
      slot.lastZoneId = key;
      slot.lastAccentHex = outerColor;
    }

    slot.root.position.set(x, 0, z);
    slot.root.visible = true;

    slot.boundaryLine.line.scale.set(radius, 1, radius);
    slot.boundaryLine.setProgress(1);

    slot.shockwaveLine.line.scale.set(pulseScale, 1, pulseScale);
    slot.shockwaveLine.setProgress(1);

    slot.rimMesh.scale.set(radius, 1, radius);
    slot.fillMesh.scale.set(fillScale, 1, fillScale);
    slot.fillMat.opacity = 0.28 * (1 - progress * 0.45);
  }

  return {
    group,
    capacity: PHASE_SHIFT_RING_POOL_SIZE,
    get disposed() {
      return isDisposed;
    },
    sync(rings) {
      if (isDisposed) return;

      let nextSlot = 0;
      if (rings) {
        if (Array.isArray(rings)) {
          for (let i = 0; i < rings.length && nextSlot < PHASE_SHIFT_RING_POOL_SIZE; i++) {
            const entry = rings[i];
            if (!entry || entry.active === false) continue;
            const slot = slots[nextSlot];
            if (!slot) break;
            assignSlot(slot, entry);
            nextSlot++;
          }
        } else {
          const single = rings as PhaseShiftRingInput;
          if (single.active !== false) {
            const slot = slots[0];
            if (slot) {
              assignSlot(slot, single);
              nextSlot = 1;
            }
          }
        }
      }

      for (let i = nextSlot; i < PHASE_SHIFT_RING_POOL_SIZE; i++) {
        const slot = slots[i];
        if (slot) slot.root.visible = false;
      }
      activeSlots = nextSlot;
    },
    update(time: number) {
      if (isDisposed) return;
      const safeTime = Number.isFinite(time) ? time : 0;
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (!slot?.root.visible) continue;
        slot.boundaryLine.update(safeTime);
        slot.shockwaveLine.update(safeTime);
      }
    },
    resize(width: number, height: number) {
      if (isDisposed) return;
      for (let i = 0; i < allLines.length; i++) {
        allLines[i]?.resize(width, height);
      }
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
        if (slot) slot.root.visible = false;
      }
      for (let i = 0; i < allLines.length; i++) {
        allLines[i]?.dispose();
      }
      rimGeo.dispose();
      fillGeo.dispose();
      for (let i = 0; i < slotMaterials.length; i++) {
        slotMaterials[i]?.dispose();
      }
      group.removeFromParent();
    },
  };
}
