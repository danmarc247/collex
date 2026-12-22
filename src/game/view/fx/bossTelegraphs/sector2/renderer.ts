/** Shows one of the six Sector II capstone patterns at a time. */

import * as THREE from 'three/webgpu';
import { TELEGRAPH } from '../../fx-tuning';
import type { AnimatedMeshLine } from '../../meshLines';
import { clamp01, finiteOr } from '../numbers';
import { addArcSweep } from './arcSweep';
import { addFerroEruption } from './ferroEruption';
import { addMagneticVortex } from './magneticVortex';
import type { PatternBuilder } from './patternBuilder';
import {
  resolveSector2CapstonePattern,
  SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS,
  type Sector2CapstoneTelegraphPatternId,
} from './patterns';
import { addRailBarrage } from './railBarrage';
import { addSlagFissure } from './slagFissure';
import { addSodiumBeam } from './sodiumBeam';
import type {
  Sector2BossTelegraphRenderer,
  Sector2BossTelegraphRendererOptions,
  Sector2CapstoneTelegraphActivateOptions,
} from './types';

const BUILDERS: Readonly<Record<Sector2CapstoneTelegraphPatternId, PatternBuilder>> = {
  cobalt_arc_sweep: addArcSweep,
  ferrofluid_eruption: addFerroEruption,
  sodium_crucible_beam: addSodiumBeam,
  magnetic_vortex: addMagneticVortex,
  slag_fissure: addSlagFissure,
  rail_barrage: addRailBarrage,
};

export function createSector2BossTelegraphRenderer(
  options: Sector2BossTelegraphRendererOptions = {},
): Sector2BossTelegraphRenderer {
  const group = new THREE.Group();
  group.name = 'sector2-boss-telegraphs';
  if (options.parent) options.parent.add(group);

  const groundY = options.groundY ?? TELEGRAPH.lift;
  const resolution = options.resolution;
  const lines: AnimatedMeshLine[] = [];
  const patternGroups = {} as Record<Sector2CapstoneTelegraphPatternId, THREE.Group>;
  const patternLines = {} as Record<Sector2CapstoneTelegraphPatternId, readonly AnimatedMeshLine[]>;
  for (const id of SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS) {
    const patternGroup = new THREE.Group();
    patternGroup.name = `sector2-telegraph-${id}`;
    patternGroup.visible = false;
    patternGroups[id] = patternGroup;
    group.add(patternGroup);
  }
  // Lines at the same depth are drawn in the order they were created here.
  for (const id of SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS) {
    patternLines[id] = BUILDERS[id](patternGroups[id], groundY, resolution);
    lines.push(...patternLines[id]);
  }

  let currentPattern: Sector2CapstoneTelegraphPatternId | null = null;
  let isDisposed = false;

  function applyVisibility(pattern: Sector2CapstoneTelegraphPatternId | null): void {
    for (let i = 0; i < SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS.length; i++) {
      const id = SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS[i];
      if (!id) continue;
      patternGroups[id].visible = id === pattern;
    }
    currentPattern = pattern;
  }

  function activate(
    pattern: Sector2CapstoneTelegraphPatternId,
    opts: Sector2CapstoneTelegraphActivateOptions = {},
  ): void {
    if (isDisposed) return;
    applyVisibility(pattern);
    const targetGroup = patternGroups[pattern];
    const x = finiteOr(opts.x, 0);
    const z = finiteOr(opts.z, 0);
    const angle = finiteOr(opts.angle, 0);
    const range = Math.max(2, finiteOr(opts.range, 6.5));
    const progress = clamp01(finiteOr(opts.progress, 0.5));
    const arcScale =
      typeof opts.arcRad === 'number' && Number.isFinite(opts.arcRad)
        ? Math.max(0.55, Math.min(1.65, opts.arcRad / (Math.PI * 0.85)))
        : 1;

    targetGroup.position.set(x, 0, z);
    targetGroup.rotation.set(0, angle, 0);
    if (pattern === 'cobalt_arc_sweep' || pattern === 'slag_fissure') {
      targetGroup.scale.set(range * arcScale, 1, range);
    } else {
      targetGroup.scale.set(range, 1, range);
    }

    const activeLines = patternLines[pattern];
    for (let i = 0; i < activeLines.length; i++) {
      activeLines[i]?.setProgress(Math.max(0.15, progress));
    }
  }

  return {
    group,
    patternGroups,
    lines,
    get disposed() {
      return isDisposed;
    },
    activate,
    syncLiveTelegraph(telegraph) {
      if (isDisposed) return;
      if (!telegraph?.active) {
        applyVisibility(null);
        return;
      }
      const pattern = resolveSector2CapstonePattern(telegraph.capstonePattern, telegraph.attack.pattern);
      activate(pattern, {
        x: telegraph.attack.originX,
        z: telegraph.attack.originZ,
        angle: telegraph.attack.angle,
        range: telegraph.attack.rangeMeters,
        arcRad: telegraph.attack.arcRad,
        progress: telegraph.progress,
      });
    },
    syncAttack(attack, patternHint, progress) {
      if (isDisposed) return;
      if (!attack) {
        applyVisibility(null);
        return;
      }
      const pattern = resolveSector2CapstonePattern(patternHint, attack.pattern);
      activate(pattern, {
        x: attack.originX,
        z: attack.originZ,
        angle: attack.angle,
        range: attack.rangeMeters,
        arcRad: attack.arcRad,
        progress: progress ?? 0.5,
      });
    },
    activePattern() {
      return currentPattern;
    },
    clear() {
      if (isDisposed) return;
      applyVisibility(null);
    },
    update(time: number) {
      if (isDisposed || !currentPattern) return;
      const safeTime = Number.isFinite(time) ? time : 0;
      const activeLines = patternLines[currentPattern];
      for (let i = 0; i < activeLines.length; i++) {
        activeLines[i]?.update(safeTime);
      }
    },
    resize(width: number, height: number) {
      if (isDisposed) return;
      for (let i = 0; i < lines.length; i++) {
        lines[i]?.resize(width, height);
      }
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      applyVisibility(null);
      for (let i = 0; i < lines.length; i++) {
        lines[i]?.dispose();
      }
      group.removeFromParent();
    },
  };
}
