/** Pure headless 4-stage progressive onboarding selector (`src/sim/systems/onboardingStage.ts`). */

import type { Sim } from '../world/sim';
import { Run } from '../world/traits';

/**
 * Progressive UI onboarding stages:
 * - `0`: Prologue corridor (minimal combat essentials)
 * - `1`: First Outpost-04 arrival before clearing Map 1 (guided Kroll -> Pell -> Gate flow; no salvaging/builds)
 * - `2`: After clearing Map 1 (`sectorsCleared >= 1`; unlocks salvaging, skill loadout, socketing, stash compactor)
 * - `3`: After clearing Map 2 (`sectorsCleared >= 2`), Outpost II+ (`depth >= 1`), or `?test=1` (full builds/presets/radar)
 */
export type OnboardingStage = 0 | 1 | 2 | 3;

export interface OnboardingStageOptions {
  /** When true (e.g. `?test=1`), bypasses progressive hiding and returns Stage 3. */
  readonly testMode?: boolean;
}

export function getOnboardingStage(sim: Sim, opts?: OnboardingStageOptions): OnboardingStage {
  if (opts?.testMode) return 3;
  const inPrologue = sim.level.zoneId === 'zone0_prologue';
  if (inPrologue && sim.prologue && !sim.prologue.prologueCompleted) return 0;
  const runState = sim.world.get(Run);
  const sectorsCleared = runState?.sectorsCleared ?? 0;
  const depth = Math.max(runState?.depth ?? 0, sim.level.depth);
  const isHigherSector =
    sim.level.theme === 'hub' ? depth >= 1 : sim.level.theme !== 'tenement' || depth >= 2;
  if (sectorsCleared >= 2 || isHigherSector) return 3;
  if (sectorsCleared >= 1) return 2;
  return 1;
}
