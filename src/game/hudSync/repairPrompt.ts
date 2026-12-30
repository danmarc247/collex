/** The interact prompt at a broken outpost detail. Nothing is said before a repair can be earned. */
import type { ObservedRepair } from '../../sim/systems';
import type { HudState } from '../contracts/hudState';
import { repairText } from '../contracts/repairText';

export function repairPrompt(repair: ObservedRepair | null): HudState['prompt'] {
  if (!repair?.near || repair.repaired) return null;
  if (repair.ready) return { text: repairText.repair(repair.site) };
  return repair.earnable ? { text: repairText.earnFirst(repair.site) } : null;
}
