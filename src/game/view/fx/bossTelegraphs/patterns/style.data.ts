/** Colours, widths and default sizes of the four End Boss patterns. */

import type { BossPatternId } from '../../../../../sim/ai/bossChoreography';
import { PAL } from '../../fx-tuning';
import { DEG } from '../numbers';

export const BOSS_TELEGRAPH_PATTERNS: readonly BossPatternId[] = [
  'cleave_sweep',
  'halo_charge',
  'piercing_lance',
  'ground_fissure',
] as const;

export const BOSS_TELEGRAPH_STYLE = {
  cleave: {
    color: PAL.crimson,
    edgeColor: 0xff2442,
    linewidth: 0.25,
    dashSize: 0.72,
    gapSize: 0.16,
    dashSpeed: 2.6,
    pulseAmplitude: 0.24,
    pulseSpeed: 5.5,
    opacity: 0.92,
    defaultArcRad: 210 * DEG,
    defaultRange: 5.2,
    defaultSubCount: 3,
  },
  halo: {
    innerColor: PAL.cyan,
    outerColor: PAL.crimson,
    linewidth: 0.14,
    dashSize: 0.48,
    gapSize: 0.14,
    dashSpeed: 1.85,
    pulseAmplitude: 0.32,
    pulseSpeed: 7.2,
    opacity: 0.9,
    defaultInnerRadius: 1.6,
    defaultOuterRadius: 6.4,
    defaultSubCount: 2,
    coreY: 2.05,
  },
  lance: {
    coreColor: PAL.white,
    railColor: PAL.crimson,
    coreWidth: 0.08,
    railWidth: 0.2,
    dashSize: 0.9,
    gapSize: 0.32,
    dashSpeed: 4.8,
    pulseAmplitude: 0.35,
    pulseSpeed: 10.0,
    coreOpacity: 0.98,
    railOpacity: 0.78,
    defaultRange: 18.0,
    defaultSubCount: 1,
    spreadStepRad: 14 * DEG,
    lanceY: 1.25,
  },
  fissure: {
    primaryColor: PAL.cyan,
    forkColor: PAL.blue,
    primaryWidth: 0.14,
    forkWidth: 0.095,
    dashSize: 0.52,
    gapSize: 0.14,
    dashSpeed: 3.4,
    pulseAmplitude: 0.38,
    pulseSpeed: 8.8,
    opacity: 0.94,
    defaultArcRad: 135 * DEG,
    defaultInnerRadius: 0.8,
    defaultRange: 12.5,
    defaultSubCount: 3,
  },
} as const;
