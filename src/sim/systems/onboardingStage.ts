/** Pure headless 4-stage progressive onboarding selector (`src/sim/systems/onboardingStage.ts`). */

import type { Sim } from '../world/sim';
import { Run } from '../world/traits';

/**
 * Progressive UI onboarding stages:
 * - `0`: Prologue corridor (minimal combat essentials)
 * - `1`: First Outpost-04 arrival before Zone 1 clear (guided Kroll -> Pell -> Gate flow)
 * - `2`: Post-Zone 1 clear / level 3+ (full Outpost-04 panels & crafting)
 * - `3`: Full systems (2+ sectors cleared, level 5+, Outpost II+, or `?test=1`)
 */
export type OnboardingStage = 0 | 1 | 2 | 3;

export interface OnboardingStageOptions {
  /** When true (e.g. `?test=1`), bypasses progressive hiding and returns Stage 3. */
  readonly testMode?: boolean;
}

export function getOnboardingStage(sim: Sim, opts?: OnboardingStageOptions): OnboardingStage {
  if (opts?.testMode) return 3;
  if (sim.prologue && !sim.prologue.prologueCompleted) return 0;
  const runState = sim.world.get(Run);
  const level = runState?.level ?? 1;
  const sectorsCleared = runState?.sectorsCleared ?? 0;
  const depth = runState?.depth ?? 0;
  if (sectorsCleared >= 2 || level >= 5 || (sim.level.theme === 'hub' && depth >= 1)) return 3;
  if (sectorsCleared >= 1 || level >= 3) return 2;
  return 1;
}
