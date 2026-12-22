/** Shows one of the four End Boss patterns at a time. */

import * as THREE from 'three/webgpu';
import type { BossAttackInstance, BossPatternId } from '../../../../../sim/ai/bossChoreography';
import { TELEGRAPH } from '../../fx-tuning';
import type { AnimatedMeshLine } from '../../meshLines';
import { clamp01, finiteOr } from '../numbers';
import { createCleavePool } from './cleave';
import { createFissurePool } from './fissure';
import { createHaloPool } from './halo';
import { createLancePool } from './lance';
import type { PatternPool } from './pool';
import { BOSS_TELEGRAPH_STYLE } from './style.data';
import type {
  BossTelegraphActivateOptions,
  BossTelegraphRenderer,
  BossTelegraphRendererOptions,
} from './types';

function patternGroup(pattern: BossPatternId): THREE.Group {
  const group = new THREE.Group();
  group.name = `boss-telegraph-${pattern}`;
  group.visible = false;
  return group;
}

/**
 * Builds the pooled WebGPU-native 3D telegraph renderer for the 4 End Boss choreography patterns
 * (`cleave_sweep`, `halo_charge`, `piercing_lance`, `ground_fissure`).
 */
export function createBossTelegraphRenderer(
  options: BossTelegraphRendererOptions = {},
): BossTelegraphRenderer {
  const groundY = finiteOr(options.groundY, TELEGRAPH.lift);
  const coreY = finiteOr(options.coreY, BOSS_TELEGRAPH_STYLE.halo.coreY);
  const lanceY = finiteOr(options.lanceY, BOSS_TELEGRAPH_STYLE.lance.lanceY);
  const resolution = options.resolution;

  const group = new THREE.Group();
  group.name = 'boss-telegraphs';

  const patternGroups: Record<BossPatternId, THREE.Group> = {
    cleave_sweep: patternGroup('cleave_sweep'),
    halo_charge: patternGroup('halo_charge'),
    piercing_lance: patternGroup('piercing_lance'),
    ground_fissure: patternGroup('ground_fissure'),
  };
  group.add(
    patternGroups.cleave_sweep,
    patternGroups.halo_charge,
    patternGroups.piercing_lance,
    patternGroups.ground_fissure,
  );

  // Lines at the same depth are drawn in the order they were created here.
  const pools: Record<BossPatternId, PatternPool> = {
    cleave_sweep: createCleavePool({ group: patternGroups.cleave_sweep, y: groundY, resolution }),
    halo_charge: createHaloPool({ group: patternGroups.halo_charge, y: coreY, resolution }),
    piercing_lance: createLancePool({ group: patternGroups.piercing_lance, y: lanceY, resolution }),
    ground_fissure: createFissurePool({ group: patternGroups.ground_fissure, y: groundY, resolution }),
  };
  const allPools: readonly PatternPool[] = Object.values(pools);
  const allLines: readonly AnimatedMeshLine[] = allPools.flatMap((pool) => pool.lines);

  let currentPattern: BossPatternId | null = null;
  let currentProgress = 1;
  let isDisposed = false;
  let lastSyncedAttackIndex = -1;
  let lastSyncedPattern: BossPatternId | null = null;
  let lastSyncedOriginX = Number.NaN;
  let lastSyncedOriginZ = Number.NaN;
  let lastSyncedAngle = Number.NaN;

  function applyProgressToActiveLines(progressValue: number): void {
    currentProgress = clamp01(progressValue);
    if (currentPattern === null) return;
    const { lines } = pools[currentPattern];
    for (let i = 0; i < lines.length; i++) {
      const ml = lines[i];
      if (!ml?.line.visible) continue;
      ml.setProgress(currentProgress);
    }
  }

  function hideAll(): void {
    for (let i = 0; i < allPools.length; i++) {
      const pool = allPools[i];
      if (pool) pool.group.visible = false;
    }
    for (let i = 0; i < allLines.length; i++) {
      const ml = allLines[i];
      if (ml) ml.line.visible = false;
    }

    currentPattern = null;
    lastSyncedAttackIndex = -1;
    lastSyncedPattern = null;
  }

  return {
    group,
    patternGroups,
    lines: allLines,
    get activePattern() {
      return currentPattern;
    },
    get isActive() {
      return currentPattern !== null;
    },
    get disposed() {
      return isDisposed;
    },
    get progress() {
      return currentProgress;
    },
    activate(pattern: BossPatternId, opts: BossTelegraphActivateOptions = {}) {
      if (isDisposed) return;
      hideAll();
      currentPattern = pattern;
      lastSyncedAttackIndex = -1;
      lastSyncedPattern = pattern;
      pools[pattern].configure(opts);
      applyProgressToActiveLines(opts.progress ?? 1);
    },
    syncAttack(attack: BossAttackInstance | null, progress = 1) {
      if (isDisposed) return;
      if (!attack) {
        if (currentPattern !== null) hideAll();
        return;
      }

      const sameAttack =
        lastSyncedAttackIndex === attack.attackIndex &&
        lastSyncedPattern === attack.pattern &&
        lastSyncedOriginX === attack.originX &&
        lastSyncedOriginZ === attack.originZ &&
        lastSyncedAngle === attack.angle;

      if (sameAttack) {
        applyProgressToActiveLines(progress);
        return;
      }

      this.activate(attack.pattern, {
        originX: attack.originX,
        originZ: attack.originZ,
        angle: attack.angle,
        rangeMeters: attack.rangeMeters,
        innerRadiusMeters: attack.innerRadiusMeters,
        arcRad: attack.arcRad,
        subCount: attack.subCount,
        seed: attack.attackIndex + 1,
        progress,
        segments: attack.segments,
      });

      lastSyncedAttackIndex = attack.attackIndex;
      lastSyncedPattern = attack.pattern;
      lastSyncedOriginX = attack.originX;
      lastSyncedOriginZ = attack.originZ;
      lastSyncedAngle = attack.angle;
    },
    setProgress(progress: number) {
      if (isDisposed) return;
      applyProgressToActiveLines(progress);
    },
    setPatternVisible(pattern: BossPatternId, visible: boolean) {
      if (isDisposed) return;
      const pool = pools[pattern];
      pool.group.visible = visible;
      for (let i = 0; i < pool.lines.length; i++) {
        const ml = pool.lines[i];
        if (ml) ml.line.visible = visible;
      }
      if (!visible && currentPattern === pattern) currentPattern = null;
    },
    getPatternLines(pattern: BossPatternId) {
      return pools[pattern].lines;
    },
    clear() {
      if (isDisposed) return;
      hideAll();
      currentProgress = 0;
    },
    update(time: number) {
      if (isDisposed) return;
      const safeTime = Number.isFinite(time) ? time : 0;
      for (let p = 0; p < allPools.length; p++) {
        const pool = allPools[p];
        if (!pool?.group.visible) continue;
        for (let i = 0; i < pool.lines.length; i++) {
          const ml = pool.lines[i];
          if (!ml?.line.visible) continue;
          ml.update(safeTime);
          pool.animate?.(ml, i, safeTime);
        }
      }
    },
    resize(width: number, height: number) {
      if (isDisposed) return;
      for (let i = 0; i < allLines.length; i++) {
        allLines[i]?.resize(width, height);
      }
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      hideAll();
      for (let i = 0; i < allLines.length; i++) {
        allLines[i]?.dispose();
      }
      for (const pool of allPools) pool.group.removeFromParent();
      group.removeFromParent();
    },
  };
}
