import type * as THREE from 'three/webgpu';
import {
  createProvingBay,
  type ProvingBaySnapshot,
  type ProvingMode,
  resolveProvingBayCenter,
  snapshotProvingBay,
} from '../../../sim/systems';
import type { Sim } from '../../../sim/world/sim';
import {
  createProvingDummiesRig,
  disposeSharedProvingDummyCache,
  type ProvingDummiesRig,
  type ProvingFocusLike,
} from './provingDummies';
import { createTrialMarks } from './provingTrialMarks';

/** Squared horizontal movement (0.5 m) before re-running shadow-culling sync on an unchanged bay. */
const FOCUS_MOVE_SQ = 0.25;

interface CachedProvingTarget {
  id: string;
  mode: ProvingMode | null;
  elite: boolean;
  x: number;
  z: number;
  radius: number;
  hp: number;
  shield: number;
  hitFlashSteps: number;
  lastHitTick: number;
  defeated: boolean;
}

function makeCachedTarget(): CachedProvingTarget {
  return {
    id: '',
    mode: null,
    elite: false,
    x: Number.NaN,
    z: Number.NaN,
    radius: Number.NaN,
    hp: Number.NaN,
    shield: Number.NaN,
    hitFlashSteps: -1,
    lastHitTick: -1,
    defeated: false,
  };
}

export function createProvingDisplay(group: THREE.Group) {
  let provingDummies: ProvingDummiesRig | null = null;
  const trialMarks = createTrialMarks(group);
  let provingSnapshot: ProvingBaySnapshot | null = null;
  let provingLevel: Sim['level'] | null = null;
  let provingBayRef: Sim['provingBay'] | null = null;
  let cachedMode: ProvingMode | null = null;
  let cachedTargetCount = -1;
  const cachedTargets: CachedProvingTarget[] = [];
  let lastHasFocus = false;
  let lastFocusX = Number.NaN;
  let lastFocusZ = Number.NaN;
  let lastGroupParent: THREE.Object3D | null = null;

  function resetCache(): void {
    provingSnapshot = null;
    provingLevel = null;
    provingBayRef = null;
    cachedMode = null;
    cachedTargetCount = -1;
    cachedTargets.length = 0;
    lastHasFocus = false;
    lastFocusX = Number.NaN;
    lastFocusZ = Number.NaN;
    lastGroupParent = null;
  }

  /** `calm`: reduced motion or reduced flashing. */
  function sync(s: Sim, focus?: ProvingFocusLike | null, calm = false): void {
    trialMarks.sync(s, calm);
    syncProvingDummies(s, focus);
  }

  function syncProvingDummies(s: Sim, focus?: ProvingFocusLike | null): void {
    if (s.level.theme !== 'hub') {
      if (provingDummies) {
        provingDummies.dispose();
        provingDummies = null;
      }
      resetCache();
      return;
    }

    let rigNeedsSync = false;
    if (!provingDummies) {
      provingDummies = createProvingDummiesRig(group);
      rigNeedsSync = true;
    } else if (provingDummies.group.parent !== group) {
      group.add(provingDummies.group);
      rigNeedsSync = true;
    }
    if (group.parent !== lastGroupParent) {
      rigNeedsSync = true;
    }
    provingDummies.group.visible = true;

    const bay = s.provingBay;
    if (bay) {
      const targets = bay.targets;
      const count = targets.length;
      let bayDirty =
        !provingSnapshot ||
        provingLevel !== s.level ||
        provingBayRef !== bay ||
        cachedMode !== bay.mode ||
        cachedTargetCount !== count;

      for (let i = 0; i < count; i++) {
        const t = targets[i];
        if (!t) continue;
        let c = cachedTargets[i];
        if (!c) {
          c = makeCachedTarget();
          cachedTargets[i] = c;
          bayDirty = true;
        }
        if (
          c.id !== t.id ||
          c.mode !== t.mode ||
          c.elite !== t.elite ||
          c.x !== t.x ||
          c.z !== t.z ||
          c.radius !== t.radius ||
          c.hp !== t.hp ||
          c.shield !== t.shield ||
          c.hitFlashSteps !== t.hitFlashSteps ||
          c.lastHitTick !== t.lastHitTick ||
          c.defeated !== t.defeated
        ) {
          c.id = t.id;
          c.mode = t.mode;
          c.elite = t.elite;
          c.x = t.x;
          c.z = t.z;
          c.radius = t.radius;
          c.hp = t.hp;
          c.shield = t.shield;
          c.hitFlashSteps = t.hitFlashSteps;
          c.lastHitTick = t.lastHitTick;
          c.defeated = t.defeated;
          bayDirty = true;
        }
      }

      if (bayDirty) {
        provingBayRef = bay;
        cachedMode = bay.mode;
        cachedTargetCount = count;
        provingSnapshot = snapshotProvingBay(bay);
        provingLevel = s.level;
        rigNeedsSync = true;
      }
    } else if (provingLevel !== s.level || !provingSnapshot || provingBayRef !== null) {
      const center = resolveProvingBayCenter(s.level);
      const fallbackBay = createProvingBay({
        seed: s.level.seed,
        initialMode: 'single_standin',
        center,
      });
      provingBayRef = null;
      cachedMode = null;
      cachedTargetCount = -1;
      provingSnapshot = snapshotProvingBay(fallbackBay);
      provingLevel = s.level;
      rigNeedsSync = true;
    }

    const hasFocus = Boolean(focus && Number.isFinite(focus.x) && Number.isFinite(focus.z));
    const fx = hasFocus ? (focus as ProvingFocusLike).x : 0;
    const fz = hasFocus ? (focus as ProvingFocusLike).z : 0;
    let focusMoved = hasFocus !== lastHasFocus;
    if (!focusMoved && hasFocus) {
      const dx = fx - lastFocusX;
      const dz = fz - lastFocusZ;
      if (dx * dx + dz * dz > FOCUS_MOVE_SQ) focusMoved = true;
    }

    if (rigNeedsSync || focusMoved) {
      lastHasFocus = hasFocus;
      lastFocusX = fx;
      lastFocusZ = fz;
      lastGroupParent = group.parent;
      provingDummies.sync(provingSnapshot, focus);
    }
  }

  return {
    sync,
    visibleCount: () => provingDummies?.visibleCount() ?? 0,
    dispose() {
      trialMarks.dispose();
      provingDummies?.dispose();
      provingDummies = null;
      resetCache();
      disposeSharedProvingDummyCache();
    },
  };
}
